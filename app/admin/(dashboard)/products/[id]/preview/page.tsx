import "server-only";

import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { ArrowLeft } from "lucide-react";
import { requireAdmin } from "@/lib/admin/auth";
import { createServerClient } from "@/lib/supabase/server";
import { publicImageUrl } from "@/lib/media/paths";
import { normalizeDimensionUnits } from "@/lib/dimensions";
import ProductConfiguratorLoader from "@/components/ProductConfiguratorLoader";
import {
  FALLBACK_OPTIONS,
  mergeConfigOptions,
  type ConfigOption,
} from "@/lib/configuratorOptions";
import {
  getTypeGroupRows,
  isProductType,
  type OptionGroupRow,
} from "@/lib/productTypeConfig";
import {
  sanitizePublicConfigOptions,
  sanitizePublicOptionGroups,
} from "@/lib/buildCategory";
import { getPublicVariantsForProduct } from "@/lib/variants/publicCatalog";
import { getFromPriceForProduct } from "@/lib/pricing/fromPrice";
import { company } from "@/lib/company";

export const metadata = {
  title: "Draft Preview | SANRA Internal",
};

export const instant = false;

export default async function AdminProductDraftPreviewPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await connection();
  await requireAdmin();
  const { id } = await params;
  const db = createServerClient();

  const { data: prodData, error } = await db
    .from("products")
    .select(
      "id, sku, name, category, product_type, base_length_ft, base_width_ft, base_height_ft, dimension_units, allowed_top_categories, frame_material, available_frame_materials, short_description, is_knockdown_available, warranty_text, main_image_url, ms_main_image_url, ss_main_image_url, image_review_required, hover_blueprint_img, is_active, top_overlay_note, top_category_images, gallery_images, ms_gallery_images, ss_gallery_images"
    )
    .eq("id", id)
    .maybeSingle();

  if (error || !prodData) {
    notFound();
  }

  const product = {
    id: prodData.id as string,
    sku: prodData.sku as string,
    name: prodData.name as string,
    category: prodData.category as string,
    product_type: prodData.product_type as string,
    base_length_ft: prodData.base_length_ft != null ? Number(prodData.base_length_ft) : null,
    base_width_ft: prodData.base_width_ft != null ? Number(prodData.base_width_ft) : null,
    base_height_ft: prodData.base_height_ft != null ? Number(prodData.base_height_ft) : null,
    dimension_units: normalizeDimensionUnits(prodData.dimension_units),
    top_category_images:
      prodData.top_category_images && typeof prodData.top_category_images === "object"
        ? Object.fromEntries(
            Object.entries(prodData.top_category_images as Record<string, string>).flatMap(
              ([key, value]) => {
                const url = publicImageUrl(value);
                return url ? [[key, url]] : [];
              }
            )
          )
        : {},
    gallery_images: Array.isArray(prodData.gallery_images)
      ? (prodData.gallery_images as string[]).flatMap((value) => publicImageUrl(value) ?? [])
      : [],
    ms_gallery_images: Array.isArray(prodData.ms_gallery_images)
      ? (prodData.ms_gallery_images as string[]).flatMap((value) => publicImageUrl(value) ?? [])
      : [],
    ss_gallery_images: Array.isArray(prodData.ss_gallery_images)
      ? (prodData.ss_gallery_images as string[]).flatMap((value) => publicImageUrl(value) ?? [])
      : [],
    main_image_url:
      publicImageUrl(prodData.main_image_url) ?? "/images/product-placeholder.svg",
    ms_main_image_url: publicImageUrl(prodData.ms_main_image_url),
    ss_main_image_url: publicImageUrl(prodData.ss_main_image_url),
    image_review_required: Boolean(prodData.image_review_required),
    hover_blueprint_img: publicImageUrl(prodData.hover_blueprint_img),
    warranty_text: prodData.warranty_text as string,
    is_knockdown_available: Boolean(prodData.is_knockdown_available),
    allowed_top_categories: Array.isArray(prodData.allowed_top_categories)
      ? (prodData.allowed_top_categories as string[]).filter((c) => c !== "FRAME_ONLY")
      : ["WOOD", "STONE"],
    frame_material: (prodData.frame_material as string | null) ?? null,
    available_frame_materials: Array.isArray(prodData.available_frame_materials)
      ? (prodData.available_frame_materials as string[]).filter((m): m is "MS" | "SS" => m === "MS" || m === "SS")
      : undefined,
    short_description: (prodData.short_description as string | null) ?? null,
    top_overlay_note: (prodData.top_overlay_note as string | null) ?? null,
  };

  const engineProductType = isProductType(product.product_type)
    ? product.product_type
    : "TABLE";

  const [vRes, oRes, groupRes, availRes, seoRes, bulkRes, publishedVariants, fromPrice] =
    await Promise.all([
      db
        .from("product_visual_variants")
        .select(
          "top_material_code, frame_color, preview_image_url, size_option, selection_key"
        )
        .eq("product_id", product.id),
      db
        .from("configurator_options")
        .select("*")
        .eq("is_active", true)
        .order("sort_order", { ascending: true }),
      engineProductType !== "TABLE"
        ? db
            .from("product_type_option_groups")
            .select("*")
            .eq("product_type", engineProductType)
            .order("sort_order")
        : Promise.resolve({ data: null }),
      db
        .from("product_option_availability")
        .select("option_code, is_enabled")
        .eq("product_id", product.id),
      db
        .from("product_seo")
        .select("product_h1, image_alt_text")
        .eq("product_id", product.id)
        .maybeSingle(),
      db
        .from("bulk_rules")
        .select("min_qty, special_quote_qty")
        .eq("product_type", engineProductType)
        .eq("is_active", true)
        .maybeSingle(),
      getPublicVariantsForProduct(product.id, { includeDraftsForAdmin: true }),
      getFromPriceForProduct(product.id).catch(() => null),
    ]);

  const visualVariants = (vRes.data ?? []).map((row) => ({
    ...row,
    preview_image_url: publicImageUrl(row.preview_image_url) ?? "",
  }));

  const configuratorOptions: ConfigOption[] =
    oRes.data && oRes.data.length > 0
      ? mergeConfigOptions(
          FALLBACK_OPTIONS,
          (oRes.data as ConfigOption[]).map((row) => ({
            ...row,
            swatch_texture_img: publicImageUrl(row.swatch_texture_img),
          }))
        )
      : FALLBACK_OPTIONS;

  const typeGroups: OptionGroupRow[] =
    groupRes.data && groupRes.data.length > 0
      ? getTypeGroupRows(engineProductType, groupRes.data)
      : getTypeGroupRows(engineProductType);

  const typeGroupSet = new Set(typeGroups.map((group) => group.option_group));
  let typeOptions = configuratorOptions.filter((option) =>
    typeGroupSet.has(option.option_group)
  );

  if (availRes.data && availRes.data.length > 0) {
    const tracked = new Set(availRes.data.map((r) => r.option_code));
    const disabled = new Set(
      availRes.data.filter((r) => !r.is_enabled).map((r) => r.option_code)
    );
    typeOptions = typeOptions.filter(
      (option) => !tracked.has(option.option_code) || !disabled.has(option.option_code)
    );
  }

  return (
    <div className="space-y-6 pb-12">
      <div className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs text-amber-950">
        <div>
          <p className="font-bold uppercase tracking-wider">
            {prodData.is_active ? "Live Product Preview" : "Draft Preview (Admin Only)"}
          </p>
          <p className="text-[11px] text-amber-800 mt-0.5">
            {prodData.is_active
              ? "Showing the live product configuration."
              : "This product is currently a draft and is not visible to public visitors."}
          </p>
        </div>
        <Link
          href={`/admin/products/${product.id}`}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-amber-900 text-white font-bold uppercase tracking-wider text-[10px]"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Back to Editor
        </Link>
      </div>

      <div className="rounded-2xl border border-neutral-200 bg-[#faf8f3] p-4 sm:p-8">
        <ProductConfiguratorLoader
          product={product}
          typeOptions={sanitizePublicConfigOptions(typeOptions)}
          groups={sanitizePublicOptionGroups(typeGroups)}
          visualVariants={visualVariants}
          fromPrice={fromPrice}
          engineProductType={engineProductType}
          topCategoryImages={product.top_category_images}
          publishedVariants={publishedVariants}
          moqQty={bulkRes.data?.min_qty != null ? Number(bulkRes.data.min_qty) : null}
          specialQuoteQty={
            bulkRes.data?.special_quote_qty != null
              ? Number(bulkRes.data.special_quote_qty)
              : null
          }
          whatsappNumber={company.whatsappNumber}
          relatedProducts={[]}
          seoH1={seoRes.data?.product_h1 ?? null}
          imageAltText={seoRes.data?.image_alt_text ?? null}
        />
      </div>
    </div>
  );
}
