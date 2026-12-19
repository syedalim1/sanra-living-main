import { canonicalizeCategoryName } from "@/lib/catalogCategories";
import type { DimensionUnitsMap } from "@/lib/dimensions";

export interface CatalogProduct {
  id: string;
  sku: string;
  name: string;
  category: string;
  product_type: string;
  model_group?: string | null;
  grouped_variants_count?: number;
  member_skus?: string[];
  member_names?: string[];
  base_length_ft: number | null;
  base_width_ft: number | null;
  base_height_ft?: number | null;
  dimension_units?: Partial<DimensionUnitsMap> | null;
  main_image_url: string | null;
  ms_main_image_url?: string | null;
  ss_main_image_url?: string | null;
  ms_gallery_images?: string[] | null;
  ss_gallery_images?: string[] | null;
  image_review_required?: boolean;
  default_frame_material?: "MS" | "SS" | null;
  hover_blueprint_img?: string | null;
  from_price: number | null;
  use_cases?: string[];
  material_tags?: string[];
  available_materials?: Array<"SS" | "MS">;
  available_builds?: string[];
  available_sizes?: string[];
  surface_codes?: string[];
  moq_qty?: number | null;
  created_at?: string | null;
}

export interface CatalogFilterState {
  q?: string;
  category?: string;
  use?: string;
  material?: string;
  size?: string;
  top?: string;
  surface?: string;
  budget?: string;
  sort?: string;
  grouped?: boolean;
}

export interface CatalogPageResult {
  products: CatalogProduct[];
  totalCount: number;
  page: number;
  pageSize: number;
  totalPages: number;
  hasMore: boolean;
  availableSizes: string[];
  revision: string;
}

const TOP_CATEGORY_PRODUCT_TYPES = new Set(["TABLE", "CHAIR_TABLE_SET"]);

export function formatSizeCodeForFilter(code: string): string {
  const cleaned = code.trim();
  if (!cleaned || cleaned.toUpperCase() === "STD" || cleaned.toUpperCase() === "STANDARD") {
    return "";
  }
  return cleaned.replace(/×/g, "x");
}

function normalizeSizeToken(value: string): string {
  return value.toLowerCase().replace(/×/g, "x").replace(/\s+/g, "").replace(/ft$/i, "");
}

/**
 * Consolidates identical designs that explicitly share a `model_group` into one
 * catalog entry while preserving individual product SKUs and existing URLs.
 */
export function groupCatalogModels(products: CatalogProduct[]): CatalogProduct[] {
  const groups = new Map<string, CatalogProduct[]>();
  const orderedKeys: string[] = [];

  for (const product of products) {
    const groupKey = product.model_group?.trim()
      ? `group:${product.model_group.trim().toLowerCase()}`
      : `solo:${product.id}`;
    if (!groups.has(groupKey)) {
      groups.set(groupKey, []);
      orderedKeys.push(groupKey);
    }
    groups.get(groupKey)!.push(product);
  }

  return orderedKeys.map((key) => {
    const members = groups.get(key)!;
    if (members.length === 1) return members[0];

    const primary = [...members].sort((a, b) => {
      if (a.from_price !== null && b.from_price !== null && a.from_price !== b.from_price) {
        return a.from_price - b.from_price;
      }
      if (a.from_price !== null && b.from_price === null) return -1;
      if (a.from_price === null && b.from_price !== null) return 1;
      return 0;
    })[0];

    const materials = new Set<"SS" | "MS">();
    const surfaces = new Set<string>();
    const sizes = new Set<string>();
    const builds = new Set<string>();
    const memberSkus = new Set<string>();
    const memberNames = new Set<string>();
    const prices: number[] = [];

    for (const item of members) {
      memberSkus.add(item.sku);
      memberNames.add(item.name);
      for (const m of item.available_materials ?? []) materials.add(m);
      for (const s of item.surface_codes ?? []) surfaces.add(s);
      for (const sz of item.available_sizes ?? []) sizes.add(sz);
      for (const b of item.available_builds ?? []) builds.add(b);
      if (item.from_price !== null && Number.isFinite(item.from_price)) {
        prices.push(item.from_price);
      }
    }

    return {
      ...primary,
      from_price: prices.length > 0 ? Math.min(...prices) : primary.from_price,
      available_materials: materials.size > 0 ? [...materials] : primary.available_materials,
      surface_codes: surfaces.size > 0 ? [...surfaces] : primary.surface_codes,
      available_sizes: sizes.size > 0 ? [...sizes] : primary.available_sizes,
      available_builds: builds.size > 0 ? [...builds] : primary.available_builds,
      grouped_variants_count: members.length,
      member_skus: [...memberSkus],
      member_names: [...memberNames],
    };
  });
}

export function extractCatalogAvailableSizes(products: CatalogProduct[]): string[] {
  const seen = new Map<string, string>();
  for (const p of products) {
    for (const sz of p.available_sizes ?? []) {
      const cleaned = sz.trim();
      if (!cleaned) continue;
      const norm = normalizeSizeToken(cleaned);
      if (norm && !seen.has(norm)) {
        seen.set(norm, cleaned);
      }
    }
    if (p.base_length_ft != null && p.base_width_ft != null && p.base_length_ft > 0 && p.base_width_ft > 0) {
      const fallback = `${p.base_length_ft}x${p.base_width_ft} ft`;
      const norm = normalizeSizeToken(fallback);
      if (!seen.has(norm)) seen.set(norm, fallback);
    }
  }
  return [...seen.values()].sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
}

/**
 * Pure, deterministic filter and sort for the public catalog.
 * Shared between SSR initial render, server-side pagination, and instant client switching.
 */
export function filterAndSortCatalog(
  products: CatalogProduct[],
  filters: CatalogFilterState
): CatalogProduct[] {
  let result = filters.grouped ? groupCatalogModels(products) : products;

  const q = filters.q?.trim();
  if (q) {
    const queryLower = q.toLowerCase();
    const queryNorm = normalizeSizeToken(q);
    result = result.filter((p) => {
      if (
        p.name.toLowerCase().includes(queryLower) ||
        p.sku.toLowerCase().includes(queryLower) ||
        p.category.toLowerCase().includes(queryLower) ||
        Boolean(p.model_group && p.model_group.toLowerCase().includes(queryLower)) ||
        Boolean(p.member_skus?.some((s) => s.toLowerCase().includes(queryLower))) ||
        Boolean(p.member_names?.some((n) => n.toLowerCase().includes(queryLower)))
      ) {
        return true;
      }
      if (
        p.available_sizes?.some(
          (s) =>
            s.toLowerCase().includes(queryLower) ||
            (queryNorm.length >= 2 && normalizeSizeToken(s).includes(queryNorm))
        )
      ) {
        return true;
      }
      if (p.base_length_ft != null && p.base_width_ft != null) {
        const dim = `${p.base_length_ft}x${p.base_width_ft}`;
        if (normalizeSizeToken(dim).includes(queryNorm)) return true;
      }
      return false;
    });
  }

  if (filters.surface) {
    const surfUpper = filters.surface.toUpperCase();
    result = result.filter((p) => p.surface_codes?.includes(surfUpper));
  }

  if (filters.category) {
    const rawLower = filters.category.trim().toLowerCase();
    const targetCanon = canonicalizeCategoryName(filters.category).toLowerCase();
    result = result.filter((p) => {
      const prodRaw = p.category.trim().toLowerCase();
      const prodCanon = canonicalizeCategoryName(p.category).toLowerCase();
      return prodRaw === rawLower || prodCanon === targetCanon || prodCanon === rawLower;
    });
  }

  if (filters.use) {
    const useUpper = filters.use.toUpperCase();
    result = result.filter((p) => p.use_cases?.includes(useUpper));
  }

  if (filters.material) {
    const matUpper = filters.material.toUpperCase();
    result = result.filter(
      (p) =>
        p.available_materials?.includes(matUpper as "SS" | "MS") ||
        p.material_tags?.includes(matUpper)
    );
  }

  if (filters.size) {
    const sizeNorm = normalizeSizeToken(filters.size);
    result = result.filter((p) => {
      if (p.available_sizes?.some((s) => normalizeSizeToken(s) === sizeNorm)) {
        return true;
      }
      if (p.base_length_ft != null && p.base_width_ft != null) {
        return normalizeSizeToken(`${p.base_length_ft}x${p.base_width_ft}`) === sizeNorm;
      }
      return false;
    });
  }

  const topUpper = filters.top?.toUpperCase();
  if (topUpper === "GRANITE" || topUpper === "STONE" || topUpper === "WOOD") {
    result = result.filter((p) => {
      if (!TOP_CATEGORY_PRODUCT_TYPES.has(p.product_type)) return false;
      const tags = p.material_tags || [];
      if (topUpper === "WOOD") {
        return tags.includes("WOOD") || tags.includes("PLYWOOD");
      }
      return tags.includes("GRANITE") || tags.includes("STONE");
    });
  }

  if (filters.budget) {
    result = result.filter((p) => {
      if (p.from_price === null) return false;
      const price = p.from_price;
      switch (filters.budget) {
        case "under-2000":
          return price < 2000;
        case "2000-4000":
          return price >= 2000 && price <= 4000;
        case "4000-8000":
          return price > 4000 && price <= 8000;
        case "above-8000":
          return price > 8000;
        default:
          return true;
      }
    });
  }

  if (filters.sort === "price-asc" || filters.sort === "price-desc") {
    const dir = filters.sort === "price-asc" ? 1 : -1;
    result = [...result].sort((a, b) => {
      if (a.from_price === null && b.from_price === null) return 0;
      if (a.from_price === null) return 1;
      if (b.from_price === null) return -1;
      return (a.from_price - b.from_price) * dir;
    });
  } else if (filters.sort === "newest") {
    result = [...result].sort((a, b) => {
      const tA = a.created_at ? Date.parse(a.created_at) : 0;
      const tB = b.created_at ? Date.parse(b.created_at) : 0;
      return (Number.isFinite(tB) ? tB : 0) - (Number.isFinite(tA) ? tA : 0);
    });
  }

  return result;
}
