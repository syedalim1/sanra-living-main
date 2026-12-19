import "server-only";

import { cache } from "react";
import { unstable_cache } from "next/cache";
import { supabaseServer } from "@/lib/supabase/server";
import { getCachedFromPrices } from "@/lib/pricing/fromPrice";
import {
  calculateBatchVariantPrices,
  calculateBatchVariantSchedules,
  type PublicVariantPriceResult,
} from "@/lib/pricing/variantPricingEngine";
import {
  SCHEDULE_TTL_MS,
  type PublicVariantPriceSchedule,
} from "@/lib/pricing/publicSchedule";
import { calculateSetPrice } from "@/lib/pricing/setPrice";
import {
  canonicalizeCategoryName,
  getCategoryMatchValues,
} from "@/lib/catalogCategories";
import { getCatalogCategories } from "@/lib/catalogCategoriesServer";
import { normalizeDimensionUnits, type DimensionUnitsMap } from "@/lib/dimensions";
import { publicImageUrl } from "@/lib/media/paths";
import { getPublicVariantsForProduct } from "@/lib/variants/publicCatalog";
import type { PublicProductVariant } from "@/lib/variants/types";
import {
  FALLBACK_OPTIONS,
  mergeConfigOptions,
  type ConfigOption,
} from "@/lib/configuratorOptions";
import {
  sanitizePublicConfigOptions,
  sanitizePublicOptionGroups,
} from "@/lib/buildCategory";
import {
  FALLBACK_GROUPS,
  PRODUCT_TYPES,
  isProductType,
  type OptionGroupRow,
  type ProductType,
} from "@/lib/productTypeConfig";
import type { B2BCadFile, B2BProduct } from "@/lib/b2b/types";
import {
  extractCatalogAvailableSizes,
  filterAndSortCatalog,
  formatSizeCodeForFilter,
  type CatalogFilterState,
  type CatalogPageResult,
  type CatalogProduct,
} from "./filterCatalog";

const HAS_SUPABASE = Boolean(
  process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
);

interface CatalogRow {
  id: string;
  sku: string;
  name: string;
  category: string;
  product_type: string;
  base_length_ft: number | string | null;
  base_width_ft: number | string | null;
  base_height_ft?: number | string | null;
  dimension_units?: Partial<DimensionUnitsMap> | null;
  frame_material?: string | null;
  available_frame_materials?: string[] | null;
  main_image_url: string | null;
  ms_main_image_url?: string | null;
  ss_main_image_url?: string | null;
  ms_gallery_images?: string[] | null;
  ss_gallery_images?: string[] | null;
  image_review_required?: boolean | null;
  hover_blueprint_img?: string | null;
  from_price?: number | null;
  use_cases?: string[] | null;
  material_tags?: string[] | null;
}

const FALLBACK_PRODUCTS: CatalogProduct[] = [
  {
    id: "fb-1",
    sku: "IMS-CF-42",
    name: "Commercial Heavy-Gauge Cafe Table (4x2 ft)",
    category: "SS & MS Tables",
    product_type: "TABLE",
    base_length_ft: 4.0,
    base_width_ft: 2.0,
    main_image_url: "/images/cat-dining-tables.svg",
    hover_blueprint_img: "/images/hero-workstation.svg",
    from_price: 3199,
    use_cases: ["CAFE", "HOME"],
    material_tags: ["MS", "WOOD", "GRANITE"],
    available_materials: ["MS"],
  },
  {
    id: "fb-2",
    sku: "IMS-WS-425",
    name: "Zero-Shake Modular Office Workstation (4x2.5 ft)",
    category: "SS & MS Tables",
    product_type: "TABLE",
    base_length_ft: 4.0,
    base_width_ft: 2.5,
    main_image_url: "/images/cat-workstations.svg",
    hover_blueprint_img: "/images/hero-workstation.svg",
    from_price: 3799,
    use_cases: ["OFFICE", "HOME"],
    material_tags: ["MS", "WOOD"],
    available_materials: ["MS"],
  },
  {
    id: "fb-3",
    sku: "IMS-DN-63",
    name: "Industrial Grade 6-Seater Dining Table (6x3 ft)",
    category: "SS & MS Tables",
    product_type: "TABLE",
    base_length_ft: 6.0,
    base_width_ft: 3.0,
    main_image_url: "/images/hero-workstation.svg",
    hover_blueprint_img: "/images/hero-workstation.svg",
    from_price: 5499,
    use_cases: ["HOME", "CAFE"],
    material_tags: ["MS", "WOOD", "GRANITE"],
    available_materials: ["MS"],
  },
];

async function fetchAllActiveCatalogRows(
  queryFn: (
    from: number,
    to: number
  ) => PromiseLike<{ data: unknown[] | null; error: { message: string } | null }>
): Promise<{ data: unknown[]; error: { message: string } | null }> {
  const pageSize = 1000;
  const all: unknown[] = [];
  for (let from = 0; ; from += pageSize) {
    const { data, error } = await queryFn(from, from + pageSize - 1);
    if (error) return { data: [], error };
    const rows = data ?? [];
    all.push(...rows);
    if (rows.length < pageSize) return { data: all, error: null };
  }
}

async function fetchOptionalModelGroups(): Promise<Map<string, string>> {
  const map = new Map<string, string>();
  try {
    const res = await fetchAllActiveCatalogRows((from, to) =>
      supabaseServer
        .from("products")
        .select("id, model_group")
        .eq("is_active", true)
        .not("model_group", "is", null)
        .order("id", { ascending: true })
        .range(from, to)
    );
    if (!res.error && Array.isArray(res.data)) {
      for (const row of res.data as Array<{ id: string; model_group?: string | null }>) {
        if (row.id && row.model_group?.trim()) {
          map.set(row.id, row.model_group.trim());
        }
      }
    }
  } catch {
    // Migration column may not be applied yet; ignore safely.
  }
  return map;
}

interface AggregatedVariantMeta {
  materials: Array<"SS" | "MS">;
  builds: string[];
  surfaces: string[];
  sizes: string[];
}

const getCachedCatalogBase = unstable_cache(
  async () => {
    const [categories, prodRes, modelGroups] = await Promise.all([
      getCatalogCategories(),
      fetchAllActiveCatalogRows((from, to) =>
        supabaseServer
          .from("products")
          .select(
            "id, sku, name, category, product_type, base_length_ft, base_width_ft, base_height_ft, dimension_units, frame_material, available_frame_materials, main_image_url, ms_main_image_url, ss_main_image_url, ms_gallery_images, ss_gallery_images, image_review_required, hover_blueprint_img, use_cases, material_tags, sort_order, created_at"
          )
          .eq("is_active", true)
          .order("sort_order", { ascending: true })
          .range(from, to)
      ),
      fetchOptionalModelGroups(),
    ]);

    const { data, error } = prodRes;

    if (error) {
      console.error("[publicCatalogService] products query failed:", error.message);
      throw new Error("Unable to load public products catalog.");
    }

    const inactiveNames = new Set(
      categories
        .filter((c) => !c.is_active)
        .flatMap((c) => [c.name, ...(c.aliases ?? [])])
        .map((s) => s.trim().toLowerCase())
    );
    const activeNames = new Set(
      categories
        .filter((c) => c.is_active)
        .flatMap((c) => [c.name, ...(c.aliases ?? [])])
        .map((s) => s.trim().toLowerCase())
    );

    const typedRows = (data ?? []) as Array<
      CatalogRow & { created_at?: string | null; model_group?: string | null }
    >;

    const products = typedRows
      .filter((product) => {
        if (typeof product.category !== "string") return false;
        const lower = product.category.trim().toLowerCase();
        if (activeNames.has(lower)) return true;
        if (inactiveNames.has(lower)) return false;
        // Allow uncategorized/custom categories that aren't explicitly deactivated.
        return Boolean(lower);
      })
      .map((product) => ({
        ...product,
        model_group: modelGroups.get(product.id) ?? null,
      }));

    if (products.length === 0) {
      return {
        revision: `rev5-${Date.now()}`,
        products: [] as Array<CatalogRow & { created_at?: string | null; model_group?: string | null }>,
        variantMetaByProduct: {} as Record<string, AggregatedVariantMeta>,
        bulkMoqByType: {} as Record<string, number>,
        categories,
      };
    }

    const activeProductIds = new Set(products.map((p) => p.id));

    const [pvRes, bcRes, surfRes, bulkRes] = await Promise.all([
      fetchAllActiveCatalogRows((from, to) =>
        supabaseServer
          .from("product_variants")
          .select("product_id, frame_material, build_category_id, surface_option_id, size_code")
          .eq("is_active", true)
          .eq("status", "PUBLISHED")
          .range(from, to)
      ),
      supabaseServer.from("build_categories").select("id, public_label"),
      supabaseServer.from("surface_options").select("id, code"),
      supabaseServer
        .from("bulk_rules")
        .select("product_type, min_qty")
        .eq("is_active", true),
    ]);

    // Aggregate per-product variant sets INSIDE unstable_cache to stay well under
    // Next.js's 2 MB cache entry limit at 1,000–10,000 product scale.
    const bcLabel = new Map(
      ((bcRes.data ?? []) as Array<{ id: string; public_label: string }>).map((b) => [
        b.id,
        b.public_label,
      ])
    );
    const surfCode = new Map(
      ((surfRes.data ?? []) as Array<{ id: string; code: string }>).map((s) => [
        s.id,
        s.code,
      ])
    );
    const bulkMoqByType: Record<string, number> = {};
    for (const b of (bulkRes.data ?? []) as Array<{ product_type: string; min_qty: number }>) {
      bulkMoqByType[b.product_type] = Number(b.min_qty);
    }

    const metaAccum = new Map<
      string,
      {
        materials: Set<"SS" | "MS">;
        builds: Set<string>;
        surfaces: Set<string>;
        sizes: Set<string>;
      }
    >();

    for (const v of (pvRes.data ?? []) as Array<{
      product_id: string;
      frame_material: string;
      build_category_id: string;
      surface_option_id: string | null;
      size_code?: string | null;
    }>) {
      if (!activeProductIds.has(v.product_id)) continue;
      let acc = metaAccum.get(v.product_id);
      if (!acc) {
        acc = {
          materials: new Set<"SS" | "MS">(),
          builds: new Set<string>(),
          surfaces: new Set<string>(),
          sizes: new Set<string>(),
        };
        metaAccum.set(v.product_id, acc);
      }
      if (v.frame_material === "SS" || v.frame_material === "MS") {
        acc.materials.add(v.frame_material);
      }
      const build = bcLabel.get(v.build_category_id);
      if (build) acc.builds.add(build);
      if (v.surface_option_id) {
        const sc = surfCode.get(v.surface_option_id);
        if (sc) acc.surfaces.add(sc);
      }
      if (v.size_code) {
        const formattedSize = formatSizeCodeForFilter(v.size_code);
        if (formattedSize) acc.sizes.add(formattedSize);
      }
    }

    const variantMetaByProduct: Record<string, AggregatedVariantMeta> = {};
    for (const [pid, acc] of metaAccum.entries()) {
      variantMetaByProduct[pid] = {
        materials: [...acc.materials],
        builds: [...acc.builds],
        surfaces: [...acc.surfaces],
        sizes: [...acc.sizes],
      };
    }

    return {
      revision: `rev5-${Date.now()}-${products.length}`,
      products,
      variantMetaByProduct,
      bulkMoqByType,
      categories,
    };
  },
  ["sanra-public-products-catalog-v5"],
  { revalidate: 60, tags: ["sanra-public-catalog", "sanra-catalog-categories"] }
);

/**
 * Returns both the public catalog list and the current cache revision tag.
 */
export const getPublicCatalogSnapshot = cache(
  async (): Promise<{ products: CatalogProduct[]; revision: string }> => {
    if (!HAS_SUPABASE) {
      return { products: FALLBACK_PRODUCTS, revision: "fallback-v1" };
    }

    try {
      const [base, priceMap] = await Promise.all([
        getCachedCatalogBase(),
        getCachedFromPrices().catch((err) => {
          console.error("[publicCatalogService] getCachedFromPrices failed:", err);
          return {} as Record<string, number | null>;
        }),
      ]);

      const products = base.products.map((p) => {
        const vMeta = base.variantMetaByProduct[p.id];
        const variantMats = vMeta?.materials ?? [];
        const productMats = Array.isArray(p.available_frame_materials)
          ? p.available_frame_materials.filter(
              (m): m is "SS" | "MS" => m === "SS" || m === "MS"
            )
          : [];
        const combinedMats: Array<"SS" | "MS"> =
          productMats.length > 0 && variantMats.length > 0
            ? (() => {
                const filtered = variantMats.filter((m) => productMats.includes(m));
                return filtered.length > 0 ? filtered : productMats;
              })()
            : variantMats.length > 0
              ? variantMats
              : productMats.length > 0
                ? productMats
                : p.frame_material === "SS"
                  ? ["SS"]
                  : ["MS"];
        const defaultMat: "MS" | "SS" =
          p.frame_material === "SS" && combinedMats.includes("SS")
            ? "SS"
            : combinedMats[0] ?? "MS";

        const msGalleryFirst = Array.isArray(p.ms_gallery_images)
          ? publicImageUrl(p.ms_gallery_images[0])
          : null;
        const ssGalleryFirst = Array.isArray(p.ss_gallery_images)
          ? publicImageUrl(p.ss_gallery_images[0])
          : null;

        const dimUnits = normalizeDimensionUnits(p.dimension_units);
        const hasNonDefaultUnits =
          dimUnits.length !== "ft" ||
          dimUnits.width !== "ft" ||
          dimUnits.height !== "ft";

        return {
          id: p.id,
          sku: p.sku,
          name: p.name,
          category: canonicalizeCategoryName(p.category, base.categories),
          product_type: p.product_type,
          ...(p.model_group ? { model_group: p.model_group } : {}),
          base_length_ft: p.base_length_ft != null ? Number(p.base_length_ft) : null,
          base_width_ft: p.base_width_ft != null ? Number(p.base_width_ft) : null,
          ...(p.base_height_ft != null
            ? { base_height_ft: Number(p.base_height_ft) }
            : {}),
          ...(hasNonDefaultUnits ? { dimension_units: dimUnits } : {}),
          default_frame_material: defaultMat,
          main_image_url: publicImageUrl(p.main_image_url),
          ms_main_image_url: publicImageUrl(p.ms_main_image_url) ?? msGalleryFirst,
          ss_main_image_url: publicImageUrl(p.ss_main_image_url) ?? ssGalleryFirst,
          ...(p.image_review_required ? { image_review_required: true } : {}),
          from_price: priceMap[p.id] ?? null,
          use_cases: p.use_cases || [],
          material_tags: p.material_tags || [],
          available_materials: combinedMats,
          available_builds: vMeta?.builds ?? [],
          available_sizes: vMeta?.sizes ?? [],
          surface_codes: vMeta?.surfaces ?? [],
          ...(p.product_type in base.bulkMoqByType
            ? { moq_qty: base.bulkMoqByType[p.product_type] ?? null }
            : {}),
          created_at: p.created_at ?? null,
        };
      });

      return { products, revision: base.revision };
    } catch {
      return { products: [], revision: "error-v1" };
    }
  }
);

/**
 * Centralized, cached public catalog loader shared across /products,
 * /collections/[slug], /industries/[slug], homepage FeaturedRange, and /api/catalog.
 */
export const getPublicCatalogProducts = cache(async (): Promise<CatalogProduct[]> => {
  const { products } = await getPublicCatalogSnapshot();
  return products;
});

/**
 * Paginated, filtered, model-grouped catalog query built for 1,000–10,000 product scale.
 */
export const queryPublicCatalogPage = cache(
  async (options: {
    page?: number;
    pageSize?: number;
    filters?: CatalogFilterState;
  } = {}): Promise<CatalogPageResult> => {
    const page = Math.max(1, Math.trunc(options.page ?? 1));
    const pageSize = Math.max(1, Math.min(120, Math.trunc(options.pageSize ?? 24)));
    const filters: CatalogFilterState = {
      grouped: true,
      ...(options.filters ?? {}),
    };

    const { products, revision } = await getPublicCatalogSnapshot();
    const availableSizes = extractCatalogAvailableSizes(products);
    const filtered = filterAndSortCatalog(products, filters);
    const totalCount = filtered.length;
    const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));
    const safePage = Math.min(page, totalPages);
    const offset = (safePage - 1) * pageSize;

    return {
      products: filtered.slice(offset, offset + pageSize),
      totalCount,
      page: safePage,
      pageSize,
      totalPages,
      hasMore: offset + pageSize < totalCount,
      availableSizes,
      revision,
    };
  }
);

/**
 * Cached published variants for a product model, deduplicated per request.
 */
export const getCachedPublicVariantsForProduct = cache(
  async (productId: string): Promise<PublicProductVariant[]> => {
    const fn = unstable_cache(
      () => getPublicVariantsForProduct(productId),
      ["sanra-public-product-variants", productId],
      { revalidate: 60, tags: ["sanra-public-catalog"] }
    );
    return fn();
  }
);

/**
 * Cached batch variant prices for a product at its default quantity (MOQ or 1).
 * Eliminates client-side /api/price waterfalls on initial load and SS/MS switches.
 */
export const getCachedDefaultVariantPrices = cache(
  async (
    productId: string,
    variantIds: string[],
    quantity: number,
    productType: string
  ): Promise<Record<string, PublicVariantPriceResult>> => {
    if (variantIds.length === 0) return {};
    const sortedKey = [...variantIds].sort().join(",");
    const fn = unstable_cache(
      () =>
        calculateBatchVariantPrices({
          variantIds,
          quantity,
          productType,
        }),
      ["sanra-variant-default-prices", productId, String(quantity), sortedKey],
      {
        revalidate: 60,
        tags: ["sanra-public-catalog", "sanra-from-prices", "sanra-variant-prices"],
      }
    );
    return fn();
  }
);

/**
 * Server-cached batch variant pricing lookup used by POST /api/price.
 * Avoids recalculating identical public selling prices on repeated DB/API calls.
 */
export async function getCachedBatchVariantPrices(
  variantIds: string[],
  quantity: number
): Promise<Record<string, PublicVariantPriceResult>> {
  const uniqueSorted = [...new Set(variantIds.filter(Boolean))].sort().slice(0, 30);
  if (uniqueSorted.length === 0) return {};
  const normalizedQty = Math.max(1, Math.min(10_000, Math.trunc(quantity || 1)));
  const fn = unstable_cache(
    () =>
      calculateBatchVariantPrices({
        variantIds: uniqueSorted,
        quantity: normalizedQty,
      }),
    ["sanra-api-batch-variant-prices", String(normalizedQty), uniqueSorted.join(",")],
    {
      revalidate: 60,
      tags: ["sanra-public-catalog", "sanra-from-prices", "sanra-variant-prices"],
    }
  );
  return fn();
}

function refreshScheduleExpiry(
  schedules: Record<string, PublicVariantPriceSchedule>
): Record<string, PublicVariantPriceSchedule> {
  const nextExpiry = Date.now() + SCHEDULE_TTL_MS;
  const out: Record<string, PublicVariantPriceSchedule> = {};
  for (const [id, s] of Object.entries(schedules)) {
    out[id] = { ...s, expires_at: nextExpiry };
  }
  return out;
}

/**
 * Cached quantity-tier pricing schedules for all published variants of a product.
 * Enables instant zero-API quantity changes (1..10,000) in VariantConfigurator.
 */
export const getCachedDefaultVariantSchedules = cache(
  async (
    productId: string,
    variantIds: string[],
    productType: string,
    revision = "v1"
  ): Promise<Record<string, PublicVariantPriceSchedule>> => {
    if (variantIds.length === 0) return {};
    const sortedKey = [...variantIds].sort().join(",");
    const fn = unstable_cache(
      () =>
        calculateBatchVariantSchedules({
          variantIds,
          productType,
          revision,
        }),
      ["sanra-variant-default-schedules", productId, sortedKey, revision],
      {
        revalidate: 60,
        tags: ["sanra-public-catalog", "sanra-from-prices", "sanra-variant-prices"],
      }
    );
    return fn();
  }
);

/**
 * Server-cached batch quantity-tier schedules used by POST /api/price.
 */
export async function getCachedBatchVariantSchedules(
  variantIds: string[],
  revision = "v1"
): Promise<Record<string, PublicVariantPriceSchedule>> {
  const uniqueSorted = [...new Set(variantIds.filter(Boolean))].sort().slice(0, 30);
  if (uniqueSorted.length === 0) return {};
  const fn = unstable_cache(
    () =>
      calculateBatchVariantSchedules({
        variantIds: uniqueSorted,
        revision,
      }),
    ["sanra-api-batch-variant-schedules", uniqueSorted.join(","), revision],
    {
      revalidate: 60,
      tags: ["sanra-public-catalog", "sanra-from-prices", "sanra-variant-prices"],
    }
  );
  return refreshScheduleExpiry(await fn());
}

/**
 * Cached product + SEO row by SKU, shared between generateMetadata and SkuPage.
 */
export const getCachedProductRecordBySku = cache(async (upperSku: string) => {
  if (!HAS_SUPABASE) return null;
  const fn = unstable_cache(
    async () => {
      const { data: prodData } = await supabaseServer
        .from("products")
        .select(
          "id, sku, name, category, product_type, base_length_ft, base_width_ft, base_height_ft, dimension_units, allowed_top_categories, frame_material, available_frame_materials, short_description, is_knockdown_available, warranty_text, main_image_url, ms_main_image_url, ss_main_image_url, image_review_required, hover_blueprint_img, is_active, use_cases, material_tags, sort_order, top_overlay_note, top_category_images, gallery_images, ms_gallery_images, ss_gallery_images"
        )
        .eq("sku", upperSku)
        .eq("is_active", true)
        .maybeSingle();

      if (!prodData) return null;

      const [seoRes, categories] = await Promise.all([
        supabaseServer
          .from("product_seo")
          .select("seo_title, meta_description, product_h1, image_alt_text, og_image_url")
          .eq("product_id", prodData.id)
          .maybeSingle(),
        getCatalogCategories(),
      ]);

      return {
        prodData: {
          ...prodData,
          category: canonicalizeCategoryName(prodData.category, categories),
        },
        seoRow: seoRes.data,
      };
    },
    ["sanra-product-by-sku", upperSku],
    { revalidate: 60, tags: ["sanra-public-catalog", "sanra-catalog-categories"] }
  );
  return fn();
});

export const getCachedProductPageExtras = cache(
  async (productId: string, category: string, engineProductType: string, rawProductType: string) => {
    if (!HAS_SUPABASE) return null;
    const fn = unstable_cache(
      async () => {
        const categories = await getCatalogCategories();
        const categoryMatches = getCategoryMatchValues(category, categories);
        const [vRes, availRes, bulkRes, relRes, setLinksRes, pricingRuleRes] = await Promise.all([
          supabaseServer
            .from("product_visual_variants")
            .select("top_material_code, frame_color, preview_image_url, size_option, selection_key")
            .eq("product_id", productId),
          supabaseServer
            .from("product_option_availability")
            .select("option_code, is_enabled")
            .eq("product_id", productId),
          supabaseServer
            .from("bulk_rules")
            .select("min_qty, special_quote_qty")
            .eq("product_type", engineProductType)
            .eq("is_active", true)
            .maybeSingle(),
          supabaseServer
            .from("products")
            .select("id, sku, name, category, main_image_url, ms_main_image_url")
            .in("category", categoryMatches.length > 0 ? categoryMatches : [category])
            .eq("is_active", true)
            .neq("id", productId)
            .limit(3),
          rawProductType === "TABLE"
            ? supabaseServer
                .from("product_set_items")
                .select("set_id")
                .eq("product_id", productId)
            : Promise.resolve({ data: null }),
          rawProductType === "CHAIR_TABLE_SET" || rawProductType === "BENCH_DESK"
            ? supabaseServer
                .from("product_pricing_rules")
                .select("combo_config")
                .eq("product_id", productId)
                .maybeSingle()
            : Promise.resolve({ data: null }),
        ]);

        const setIds = [
          ...new Set((setLinksRes.data ?? []).map((link) => link.set_id as string)),
        ];
        const setRows =
          setIds.length > 0
            ? (
                await supabaseServer
                  .from("product_sets")
                  .select("sku, name")
                  .in("id", setIds)
                  .eq("is_active", true)
                  .order("sort_order")
              ).data ?? []
            : [];

        return {
          visualVariants: vRes.data ?? [],
          availabilityRows: (availRes.data ?? []) as Array<{
            option_code: string;
            is_enabled: boolean;
          }>,
          bulkRule: bulkRes.data
            ? {
                min_qty: bulkRes.data.min_qty != null ? Number(bulkRes.data.min_qty) : null,
                special_quote_qty:
                  bulkRes.data.special_quote_qty != null
                    ? Number(bulkRes.data.special_quote_qty)
                    : null,
              }
            : null,
          relatedProducts: relRes.data ?? [],
          relatedSets: setRows as Array<{ sku: string; name: string }>,
          comboConfig:
            pricingRuleRes.data &&
            typeof (pricingRuleRes.data as { combo_config?: unknown }).combo_config === "object" &&
            (pricingRuleRes.data as { combo_config?: unknown }).combo_config !== null
              ? ((pricingRuleRes.data as { combo_config: Record<string, unknown> }).combo_config)
              : null,
        };
      },
      ["sanra-product-extras", productId, category, engineProductType],
      { revalidate: 60, tags: ["sanra-public-catalog", "sanra-public-sets"] }
    );
    return fn();
  }
);

export const getCachedConfiguratorOptions = unstable_cache(
  async (): Promise<ConfigOption[]> => {
    const { data: oData } = await supabaseServer
      .from("configurator_options")
      .select(
        "id, option_group, option_code, parent_code, label_en, swatch_color_hex, swatch_texture_img, spec_note, load_kg, warranty_text, badge_text, sort_order, is_active"
      )
      .eq("is_active", true)
      .order("sort_order", { ascending: true });

    if (oData && oData.length > 0) {
      return mergeConfigOptions(
        FALLBACK_OPTIONS,
        (oData as ConfigOption[]).map((row) => ({
          ...row,
          swatch_texture_img: publicImageUrl(row.swatch_texture_img) ?? undefined,
        }))
      );
    }
    return FALLBACK_OPTIONS;
  },
  ["sanra-configurator-options"],
  { revalidate: 300, tags: ["sanra-public-catalog"] }
);

export const getCachedTypeOptionGroups = unstable_cache(
  async (): Promise<OptionGroupRow[]> => {
    const { data } = await supabaseServer
      .from("product_type_option_groups")
      .select("*")
      .order("sort_order", { ascending: true });
    return (data as OptionGroupRow[]) ?? [];
  },
  ["sanra-type-option-groups"],
  { revalidate: 300, tags: ["sanra-public-catalog"] }
);

export interface PublicSetSummary {
  id: string;
  sku: string;
  name: string;
  short_description: string | null;
  main_image_url: string | null;
  from_price: number | null;
}

export const getCachedPublicSets = unstable_cache(
  async (): Promise<PublicSetSummary[]> => {
    if (!HAS_SUPABASE) return [];
    const { data: sets } = await supabaseServer
      .from("product_sets")
      .select("id, sku, name, short_description, main_image_url")
      .eq("is_active", true)
      .order("sort_order");

    if (!sets || sets.length === 0) return [];

    return Promise.all(
      sets.map(async (set) => {
        let fromPrice: number | null = null;
        try {
          const result = await calculateSetPrice({ sku: set.sku, quantity: 1 });
          fromPrice = result.requires_quote ? null : result.unit_price;
        } catch {
          fromPrice = null;
        }
        return {
          id: set.id as string,
          sku: set.sku as string,
          name: set.name as string,
          short_description: (set.short_description as string | null) ?? null,
          main_image_url: publicImageUrl(set.main_image_url),
          from_price: fromPrice,
        };
      })
    );
  },
  ["sanra-public-sets-list"],
  { revalidate: 120, tags: ["sanra-public-sets", "sanra-public-catalog", "sanra-from-prices"] }
);

export interface PublicProjectSummary {
  id: string;
  title: string;
  product_type: string;
  quantity: number | null;
  location: string | null;
  photo_urls: string[];
}

export const getCachedPublishedProjectsPreview = unstable_cache(
  async (limit = 3): Promise<PublicProjectSummary[]> => {
    if (!HAS_SUPABASE) return [];
    const { data } = await supabaseServer
      .from("supply_projects")
      .select("id, title, product_type, quantity, location, photo_urls")
      .eq("published", true)
      .order("created_at", { ascending: false })
      .limit(limit);

    return (data ?? []).map((row) => ({
      id: row.id as string,
      title: row.title as string,
      product_type: row.product_type as string,
      quantity: row.quantity != null ? Number(row.quantity) : null,
      location: (row.location as string | null) ?? null,
      photo_urls: Array.isArray(row.photo_urls)
        ? (row.photo_urls as string[]).flatMap((u) => publicImageUrl(u) ?? [])
        : [],
    }));
  },
  ["sanra-published-projects-preview"],
  { revalidate: 120, tags: ["sanra-public-projects"] }
);

const B2B_FALLBACK_PRODUCTS: B2BProduct[] = [
  { id: "fb-cafe", sku: "IMS-CF-42", name: "Commercial Heavy-Gauge Cafe Table (4x2 ft)", product_type: "TABLE", allowed_top_categories: ["FRAME_ONLY", "WOOD", "STONE"] },
  { id: "fb-ws", sku: "IMS-WS-425", name: "Zero-Shake Modular Office Workstation (4x2.5 ft)", product_type: "TABLE", allowed_top_categories: ["FRAME_ONLY", "WOOD", "METAL"] },
  { id: "fb-dining", sku: "IMS-DN-63", name: "Industrial Grade 6-Seater Dining Table (6x3 ft)", product_type: "TABLE", allowed_top_categories: ["FRAME_ONLY", "WOOD", "STONE"] },
  { id: "fb-chair", sku: "IMS-CH-01", name: "Cafe Chair", product_type: "CHAIR", allowed_top_categories: [] },
  { id: "fb-bar", sku: "IMS-CH-BS", name: "Bar Stool", product_type: "CHAIR", allowed_top_categories: [] },
  { id: "fb-stand", sku: "IMS-ST-12", name: "12-inch Stool", product_type: "STAND", allowed_top_categories: [] },
  { id: "fb-inverter", sku: "IMS-ST-INV", name: "Inverter Stand", product_type: "STAND", allowed_top_categories: [] },
  { id: "fb-kadai", sku: "IMS-ST-KD", name: "Kadai Stand", product_type: "STAND", allowed_top_categories: [] },
  { id: "fb-rack", sku: "IMS-RK-01", name: "Boutique Garment Rack", product_type: "RACK", allowed_top_categories: [] },
  { id: "fb-ss", sku: "IMS-SS-CT", name: "SS Canteen Table", product_type: "SS_UNIT", allowed_top_categories: [] },
];

export const getCachedB2BCatalogData = unstable_cache(
  async () => {
    if (!HAS_SUPABASE) {
      return {
        products: B2B_FALLBACK_PRODUCTS,
        bulkProducts: B2B_FALLBACK_PRODUCTS,
        groups: sanitizePublicOptionGroups(
          PRODUCT_TYPES.flatMap((type) => FALLBACK_GROUPS[type])
        ),
        options: sanitizePublicConfigOptions(FALLBACK_OPTIONS),
        cadFiles: [] as B2BCadFile[],
      };
    }

    const [productResult, groupResult, optionResult, cadResult, fromPrices] =
      await Promise.all([
        fetchAllActiveCatalogRows((from, to) =>
          supabaseServer
            .from("products")
            .select("id, sku, name, product_type, allowed_top_categories")
            .eq("is_active", true)
            .order("sort_order")
            .range(from, to)
        ),
        getCachedTypeOptionGroups(),
        getCachedConfiguratorOptions(),
        supabaseServer
          .from("cad_files")
          .select("id, title, description, file_type, product_sku")
          .eq("is_active", true)
          .order("created_at", { ascending: false }),
        getCachedFromPrices().catch(() => ({} as Record<string, number | null>)),
      ]);

    const rawB2BRows = (productResult.data ?? []) as Array<Record<string, unknown>>;
    const products: B2BProduct[] =
      rawB2BRows.length > 0
        ? rawB2BRows
            .filter((row) => isProductType(String(row.product_type ?? "")))
            .map((row) => ({
              id: row.id as string,
              sku: row.sku as string,
              name: row.name as string,
              product_type: row.product_type as ProductType,
              allowed_top_categories: Array.isArray(row.allowed_top_categories)
                ? (row.allowed_top_categories as string[])
                : [],
            }))
        : B2B_FALLBACK_PRODUCTS;

    const pricedIds = new Set(
      Object.entries(fromPrices)
        .filter(([, price]) => price != null && price > 0)
        .map(([id]) => id)
    );
    const bulkProducts =
      pricedIds.size > 0 && rawB2BRows.length > 0
        ? products.filter((p) => pricedIds.has(p.id))
        : products;

    const groups: OptionGroupRow[] = sanitizePublicOptionGroups(
      groupResult.length > 0
        ? groupResult
        : PRODUCT_TYPES.flatMap((type) => FALLBACK_GROUPS[type])
    );
    const options: ConfigOption[] = sanitizePublicConfigOptions(
      optionResult.length > 0 ? optionResult : FALLBACK_OPTIONS
    );
    const productNames = new Map(products.map((p) => [p.sku, p.name]));

    const cadFiles: B2BCadFile[] = (cadResult.data ?? []).map((file) => ({
      id: file.id as string,
      title: file.title as string,
      description: (file.description as string | null) ?? null,
      file_type: file.file_type as "SKP" | "DWG",
      product_sku: (file.product_sku as string | null) ?? null,
      product_name: file.product_sku
        ? productNames.get(file.product_sku as string) ?? (file.product_sku as string)
        : null,
    }));

    return { products, bulkProducts, groups, options, cadFiles };
  },
  ["sanra-b2b-catalog-data"],
  { revalidate: 180, tags: ["sanra-public-catalog", "sanra-from-prices"] }
);
