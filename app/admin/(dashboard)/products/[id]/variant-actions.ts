"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdmin } from "@/lib/admin/auth";
import { catalogWriteError, refreshCatalogProduct, setCatalogPublication } from "@/lib/admin/productWorkflow";
import { NonNegativeMoney, parseBoolean } from "@/lib/admin/validation";
import { suggestPricingProfile, surfaceAppliesToModel } from "@/lib/admin/variantSetup";
import { fromFeet, isDimensionUnit, toFeet, type DimensionUnit } from "@/lib/dimensions";
import { createServerClient } from "@/lib/supabase/server";
import { writeAudit } from "@/lib/admin/audit";
import { recordProductSnapshot } from "@/lib/admin/productRevisions";
import type { SupabaseClient } from "@supabase/supabase-js";

export interface VariantAdminActionState {
  ok?: boolean;
  error?: string;
  message?: string;
}

const uuid = z.string().uuid();
const availability = z.enum(["IN_STOCK", "MADE_TO_ORDER", "QUOTE_ONLY", "UNAVAILABLE"]);
const leadTime = z.coerce.number().int().min(0).max(365);
const money = z.coerce.number().pipe(NonNegativeMoney.max(10_000_000));
const size = z.string().trim().toUpperCase().regex(/^(STANDARD|CUSTOM|\d{1,3}(?:\.\d{1,2})?X\d{1,3}(?:\.\d{1,2})?)$/);
const GenerateVariantsSchema = z.object({
  product_id: uuid,
  materials: z.array(z.enum(["SS", "MS"])).min(1).max(2),
  levels: z.array(z.enum(["ECONOMY", "STANDARD", "HEAVY_DUTY"])).min(1).max(3),
  surface_ids: z.array(uuid).max(15),
  sizes: z.array(size).min(1).max(15),
});

function textOrNull(value: FormDataEntryValue | null) {
  return typeof value === "string" ? value.trim() || null : null;
}

function variantSize(
  code: string,
  product: { base_length_ft: number | null; base_width_ft: number | null },
  unit: DimensionUnit = "ft"
) {
  if (code === "CUSTOM") return { size_code: code, size_label: "Custom", length_ft: null, width_ft: null };
  if (code === "STANDARD") {
    const lengthFt = product.base_length_ft != null ? Number(product.base_length_ft) : null;
    const widthFt = product.base_width_ft != null ? Number(product.base_width_ft) : null;
    if (lengthFt == null || widthFt == null || lengthFt <= 0 || widthFt <= 0) {
      return { size_code: "STANDARD", size_label: "Standard", length_ft: lengthFt, width_ft: widthFt };
    }
    const lDisplay = fromFeet(lengthFt, unit);
    const wDisplay = fromFeet(widthFt, unit);
    return {
      size_code: "STANDARD",
      size_label: `${lDisplay} × ${wDisplay} ${unit}`,
      length_ft: lengthFt,
      width_ft: widthFt,
    };
  }
  const [rawLength, rawWidth] = code.split("X").map(Number);
  const lengthFt = toFeet(rawLength, unit);
  const widthFt = toFeet(rawWidth, unit);
  return {
    size_code: unit === "ft" ? `${rawLength}x${rawWidth}` : `${rawLength}x${rawWidth}${unit}`,
    size_label: `${rawLength} × ${rawWidth} ${unit}`,
    length_ft: lengthFt,
    width_ft: widthFt,
  };
}

export async function generateProductVariantsAction(
  _prev: VariantAdminActionState,
  formData: FormData,
): Promise<VariantAdminActionState> {
  const session = await requireAdmin();
  const parsed = GenerateVariantsSchema.safeParse({
    product_id: formData.get("product_id"),
    materials: [...new Set(formData.getAll("materials"))],
    levels: [...new Set(formData.getAll("levels"))],
    surface_ids: [...new Set(formData.getAll("surface_ids"))],
    sizes: [...new Set([...formData.getAll("sizes"), ...String(formData.get("additional_sizes") ?? "").split(",")].filter((value) => String(value).trim()))],
  });
  if (!parsed.success) return { ok: false, error: "Select a material, build category and size. Enter extra sizes as length × width, for example 3.5x2." };
  const d = parsed.data;

  try {
    const db = createServerClient();
    const [product, cats, surfaces, profiles] = await Promise.all([
      db.from("products").select("sku, category, product_type, base_length_ft, base_width_ft, allowed_top_categories, available_frame_materials")
        .eq("id", d.product_id).maybeSingle(),
      db.from("build_categories").select("id, frame_material, level").eq("is_active", true).order("sort_order"),
      db.from("surface_options").select("id, code, kind, material_family, applicable_product_types").eq("is_active", true),
      db.from("pricing_profiles").select("id, code, name, channel, default_margin_pct, is_active").eq("is_active", true),
    ]);
    if (product.error || cats.error || surfaces.error || profiles.error) {
      return { ok: false, error: "Unable to load the model or variant settings." };
    }
    const model = product.data;
    if (!model) return { ok: false, error: "Product not found." };

    const allowedMaterials = Array.isArray(model.available_frame_materials) && model.available_frame_materials.length > 0
      ? model.available_frame_materials
      : null;
    if (allowedMaterials && d.materials.some((m) => !allowedMaterials.includes(m))) {
      return { ok: false, error: "Selected frame materials must match the product's enabled frame materials." };
    }

    const rawSizeUnit = String(formData.get("size_unit") ?? "ft").trim().toLowerCase();
    const sizeUnit: DimensionUnit = isDimensionUnit(rawSizeUnit) ? rawSizeUnit : "ft";

    const surfaceById = new Map(surfaces.data.map((surface) => [surface.id, surface]));
    const selectedSurfaces = d.surface_ids.map((id) => surfaceById.get(id));
    if (selectedSurfaces.some((surface) => !surface ||
        !surfaceAppliesToModel(surface, model.product_type, model.allowed_top_categories ?? [], model.category))) {
      return { ok: false, error: "Choose surfaces that are available for this model." };
    }

    const sizes = [...new Map(d.sizes.map((code) => {
      const dims = variantSize(code, model, sizeUnit);
      return [dims.size_code, dims];
    })).values()];
    if (sizes.some(({ length_ft, width_ft }) => length_ft != null && width_ft != null &&
        (length_ft <= 0 || width_ft <= 0 || length_ft > 200 || width_ft > 200))) {
      return { ok: false, error: "Enter size dimensions between 0.01 and 200 ft." };
    }

    const modelHasApplicableSurfaces = surfaces.data.some((surface) =>
      surfaceAppliesToModel(surface, model.product_type, model.allowed_top_categories ?? [], model.category)
    );
    if (modelHasApplicableSurfaces && selectedSurfaces.length === 0) {
      return {
        ok: false,
        error: "Select at least one seat or tabletop material (avoid generating generic Default surface variants).",
      };
    }

    const surfacesToGenerate = selectedSurfaces.length ? selectedSurfaces : [null];
    if (d.materials.length * d.levels.length * sizes.length * surfacesToGenerate.length > 300) {
      return { ok: false, error: "Generate up to 300 combinations at a time." };
    }

    const rows = [];
    for (const material of d.materials) {
      const profile = suggestPricingProfile(profiles.data, material, model.product_type);
      for (const level of d.levels) {
        const category = cats.data.find((row) => row.frame_material === material && row.level === level);
        if (!category) return { ok: false, error: `The ${material} ${level.toLowerCase().replace("_", " ")} build category is unavailable.` };

        const levelCode = { HEAVY_DUTY: "HD", ECONOMY: "EC", STANDARD: "ST" }[level];
        for (const surface of surfacesToGenerate) {
          for (const dimensions of sizes) {
            rows.push({
              variant_code: `${model.sku}-${material}-${levelCode}-${surface?.code ?? "STD"}-${dimensions.size_code.toUpperCase()}`,
              frame_material: material,
              build_category_id: category.id,
              surface_option_id: surface?.id ?? null,
              pricing_profile_id: profile,
              ...dimensions,
            });
          }
        }
      }
    }

    const { data, error } = await db.rpc("admin_generate_catalog_variants", {
      p_id: d.product_id,
      p_rows: rows,
      p_replace: parseBoolean(formData.get("replace_variants")),
      p_actor: session.email,
    });

    if (error || !data) {
      return { ok: false, error: catalogWriteError(error, "Unable to generate variants. No changes were saved.") };
    }

    refreshCatalogProduct(d.product_id);
    return { ok: true, message: `${data.created} added, ${data.reactivated} reactivated, ${data.disabled} disabled.` };
  } catch {
    return { ok: false, error: "Unable to generate variants." };
  }
}

const RowCostSchema = z.object({
  variant_id: uuid,
  product_id: uuid,
  pricing_mode: z.enum(["MANUAL", "AUTO"]).optional(),
  manufacturing_cost: money.nullable(),
  pricing_profile_id: uuid.nullable(),
  price_override_ex_gst: money.nullable(),
  min_selling_price: money.nullable(),
  lead_time_days: leadTime.nullable(),
  availability,
  status: z.enum(["DRAFT", "PUBLISHED"]),
  variant_revision: z.iso.datetime({ offset: true }),
  pricing_revision: z.iso.datetime({ offset: true }).nullable(),
});

export async function saveVariantCostingRowAction(
  _prev: VariantAdminActionState,
  formData: FormData,
): Promise<VariantAdminActionState> {
  const session = await requireAdmin();
  const parsed = RowCostSchema.safeParse({
    variant_id: formData.get("variant_id"),
    product_id: formData.get("product_id"),
    pricing_mode: textOrNull(formData.get("pricing_mode")) ?? undefined,
    manufacturing_cost: textOrNull(formData.get("manufacturing_cost")),
    pricing_profile_id: textOrNull(formData.get("pricing_profile_id")),
    price_override_ex_gst: textOrNull(formData.get("price_override_ex_gst")),
    min_selling_price: textOrNull(formData.get("min_selling_price")),
    lead_time_days: textOrNull(formData.get("lead_time_days")),
    availability: formData.get("availability"),
    status: formData.get("status"),
    variant_revision: formData.get("variant_revision"),
    pricing_revision: textOrNull(formData.get("pricing_revision")),
  });
  if (!parsed.success) return { ok: false, error: "Check price, cost, and availability values." };
  const d = parsed.data;
  const effectiveOverride = d.pricing_mode === "AUTO" ? null : d.price_override_ex_gst;

  try {
    const db = createServerClient();
    const { data, error } = await db.rpc("admin_save_catalog_variant_costs", {
      p_id: d.product_id,
      p_ids: [d.variant_id],
      p_details: { lead_time_days: d.lead_time_days, availability: d.availability, status: d.status },
      p_pricing: {
        manufacturing_cost: d.manufacturing_cost,
        pricing_profile_id: d.pricing_profile_id,
        price_override_ex_gst: effectiveOverride,
        min_selling_price: d.min_selling_price,
      },
      p_expected: { variant: d.variant_revision, pricing: d.pricing_revision },
      p_actor: session.email,
    });
    if (error || data !== 1) {
      return { ok: false, error: catalogWriteError(error, "Unable to save variant costing.") };
    }
    await syncProductMaterialMetadata(db, d.product_id);
    refreshCatalogProduct(d.product_id);
    return { ok: true, message: "Configuration saved." };
  } catch {
    return { ok: false, error: "Unable to save variant costing." };
  }
}

const BulkSchema = z.object({
  product_id: uuid,
  variant_ids: z.array(uuid).min(1).max(300),
  pricing_profile_id: uuid.nullable(),
  lead_time_days: leadTime.nullable(),
  availability: availability.nullable(),
});

export async function bulkUpdateVariantsAction(
  _prev: VariantAdminActionState,
  formData: FormData,
): Promise<VariantAdminActionState> {
  const session = await requireAdmin();
  const parsed = BulkSchema.safeParse({
    product_id: formData.get("product_id"),
    variant_ids: [...new Set(formData.getAll("variant_ids"))],
    pricing_profile_id: textOrNull(formData.get("pricing_profile_id")),
    lead_time_days: textOrNull(formData.get("lead_time_days")),
    availability: textOrNull(formData.get("availability")),
  });
  if (!parsed.success) return { ok: false, error: "Select variants and check the bulk update values." };
  const d = parsed.data;
  if (!d.pricing_profile_id && d.lead_time_days == null && !d.availability) {
    return { ok: false, error: "Choose a field to update." };
  }

  try {
    const db = createServerClient();
    const { data, error } = await db.rpc("admin_save_catalog_variant_costs", {
      p_id: d.product_id,
      p_ids: d.variant_ids,
      p_details: {
        lead_time_days: d.lead_time_days ?? undefined,
        availability: d.availability ?? undefined,
      },
      p_pricing: d.pricing_profile_id ? { pricing_profile_id: d.pricing_profile_id } : {},
      p_expected: null,
      p_actor: session.email,
    });

    if (error || data !== d.variant_ids.length) {
      return { ok: false, error: catalogWriteError(error, "Unable to apply the bulk update.") };
    }
    refreshCatalogProduct(d.product_id);
    return { ok: true, message: `Updated ${data} variants.` };
  } catch {
    return { ok: false, error: "Unable to apply the bulk update." };
  }
}

const SeoSchema = z.object({
  product_id: uuid,
  seo_title: z.string().max(120).nullable(),
  meta_description: z.string().max(260).nullable(),
  product_h1: z.string().max(140).nullable(),
  image_alt_text: z.string().max(180).nullable(),
  og_image_url: z.string().max(500).nullable(),
});

export async function saveProductSeoAction(
  _prev: VariantAdminActionState,
  formData: FormData,
): Promise<VariantAdminActionState> {
  const session = await requireAdmin();
  const parsed = SeoSchema.safeParse({
    product_id: formData.get("product_id"),
    seo_title: textOrNull(formData.get("seo_title")),
    meta_description: textOrNull(formData.get("meta_description")),
    product_h1: textOrNull(formData.get("product_h1")),
    image_alt_text: textOrNull(formData.get("image_alt_text")),
    og_image_url: textOrNull(formData.get("og_image_url")),
  });
  if (!parsed.success) return { ok: false, error: "Check SEO field lengths." };

  try {
    const db = createServerClient();
    const { error } = await db.rpc("admin_save_catalog_seo", { p_seo: parsed.data, p_actor: session.email });
    if (error) return { ok: false, error: "Unable to save SEO fields." };

    refreshCatalogProduct(parsed.data.product_id);
    revalidatePath("/admin/seo");
    return { ok: true, message: "SEO metadata saved." };
  } catch {
    return { ok: false, error: "Unable to save SEO fields." };
  }
}

export async function toggleProductPublishAction(
  _prev: VariantAdminActionState,
  formData: FormData,
): Promise<VariantAdminActionState> {
  const session = await requireAdmin();
  const id = uuid.safeParse(formData.get("id"));
  const active = z.enum(["true", "false"]).safeParse(formData.get("next_active"));
  if (!id.success || !active.success) return { ok: false, error: "Invalid publication request." };
  return setCatalogPublication(id.data, active.data === "true", session.email);
}

const BatchPriceItemSchema = z.object({
  variant_id: uuid,
  pricing_mode: z.enum(["MANUAL", "AUTO"]).optional(),
  manufacturing_cost: money.nullable(),
  pricing_profile_id: uuid.nullable(),
  price_override_ex_gst: money.nullable(),
  status: z.enum(["DRAFT", "PUBLISHED"]),
  availability,
  variant_revision: z.iso.datetime({ offset: true }),
  pricing_revision: z.iso.datetime({ offset: true }).nullable(),
});

async function syncProductMaterialMetadata(
  db: SupabaseClient,
  productId: string,
  options?: { addedMaterial?: "MS" | "SS" }
): Promise<void> {
  const [prodRes, variantsRes, surfacesRes] = await Promise.all([
    db
      .from("products")
      .select("frame_material, available_frame_materials, material_tags, allowed_top_categories, product_type")
      .eq("id", productId)
      .maybeSingle(),
    db
      .from("product_variants")
      .select("frame_material, surface_option_id")
      .eq("product_id", productId)
      .eq("is_active", true),
    db.from("surface_options").select("id, material_family, code"),
  ]);

  if (prodRes.error || !prodRes.data || variantsRes.error || !variantsRes.data?.length) {
    return;
  }

  const activeMats = [
    ...new Set(
      variantsRes.data
        .map((v) => v.frame_material as string)
        .filter((m): m is "MS" | "SS" => m === "MS" || m === "SS")
    ),
  ];
  if (activeMats.length === 0) return;

  const explicitMats = Array.isArray(prodRes.data.available_frame_materials)
    ? (prodRes.data.available_frame_materials as string[]).filter(
        (m): m is "MS" | "SS" => m === "MS" || m === "SS"
      )
    : [];
  const nextFrameMaterials: Array<"MS" | "SS"> =
    explicitMats.length > 0
      ? options?.addedMaterial
        ? [...new Set([...explicitMats, options.addedMaterial])]
        : explicitMats
      : activeMats;

  const surfById = new Map((surfacesRes.data ?? []).map((s) => [s.id as string, s]));
  const derivedFamilies = new Set<string>();
  for (const v of variantsRes.data) {
    if (!v.surface_option_id) continue;
    const surf = surfById.get(v.surface_option_id as string);
    if (!surf) continue;
    if (surf.material_family === "WOOD") derivedFamilies.add("WOOD");
    if (surf.material_family === "STONE") derivedFamilies.add("GRANITE");
    if (surf.code === "PLYWOOD") derivedFamilies.add("PLYWOOD");
  }

  const nextFrameMaterial = nextFrameMaterials.includes(prodRes.data.frame_material)
    ? prodRes.data.frame_material
    : nextFrameMaterials[0];
  const nextTags = [...new Set([...nextFrameMaterials, ...derivedFamilies])];

  const isTableLike =
    prodRes.data.product_type === "TABLE" ||
    prodRes.data.product_type === "CHAIR_TABLE_SET" ||
    prodRes.data.product_type === "BENCH_DESK";
  const nextTopCategories = isTableLike
    ? [
        ...(derivedFamilies.has("WOOD") || derivedFamilies.has("PLYWOOD") ? ["WOOD"] : []),
        ...(derivedFamilies.has("GRANITE") ? ["STONE"] : []),
      ]
    : prodRes.data.allowed_top_categories;

  await db
    .from("products")
    .update({
      available_frame_materials: nextFrameMaterials,
      frame_material: nextFrameMaterial,
      material_tags: nextTags,
      ...(isTableLike && nextTopCategories.length > 0
        ? { allowed_top_categories: nextTopCategories }
        : {}),
    })
    .eq("id", productId);
}

export async function saveBatchVariantPricesAction(
  productId: string,
  items: Array<z.infer<typeof BatchPriceItemSchema>>
): Promise<VariantAdminActionState> {
  const session = await requireAdmin();
  if (!uuid.safeParse(productId).success) {
    return { ok: false, error: "Invalid product id." };
  }
  const parsedItems = z.array(BatchPriceItemSchema).min(1).max(300).safeParse(items);
  if (!parsedItems.success) {
    return { ok: false, error: "Invalid price matrix values." };
  }

  try {
    const db = createServerClient();
    let savedCount = 0;
    for (const item of parsedItems.data) {
      const overridePrice =
        item.pricing_mode === "AUTO" ? null : item.price_override_ex_gst;
      const { data, error } = await db.rpc("admin_save_catalog_variant_costs", {
        p_id: productId,
        p_ids: [item.variant_id],
        p_details: { availability: item.availability, status: item.status },
        p_pricing: {
          manufacturing_cost: item.manufacturing_cost,
          pricing_profile_id: item.pricing_profile_id,
          price_override_ex_gst: overridePrice,
        },
        p_expected: { variant: item.variant_revision, pricing: item.pricing_revision },
        p_actor: session.email,
      });
      if (error || data !== 1) {
        return {
          ok: false,
          error: catalogWriteError(error, `Saved ${savedCount} rows before an error occurred.`),
        };
      }
      savedCount += 1;
    }
    await syncProductMaterialMetadata(db, productId);
    await recordProductSnapshot(
      db,
      productId,
      session.email,
      `Saved ${savedCount} variant price configuration(s)`
    );
    refreshCatalogProduct(productId);
    return { ok: true, message: `Saved all ${savedCount} configurations.` };
  } catch {
    return { ok: false, error: "Unable to save batch variant prices." };
  }
}

const AddSingleConfigSchema = z.object({
  product_id: uuid,
  frame_material: z.enum(["MS", "SS"]),
  build_level: z.enum(["ECONOMY", "STANDARD", "HEAVY_DUTY"]),
  surface_option_id: uuid.nullable(),
  size_code: size,
  size_unit: z.enum(["ft", "in", "cm", "mm"]).default("ft"),
  pricing_mode: z.enum(["MANUAL", "AUTO"]).default("MANUAL"),
  manufacturing_cost: money.nullable(),
  pricing_profile_id: uuid.nullable(),
  manual_selling_price: money.nullable(),
  availability: availability.default("MADE_TO_ORDER"),
  status: z.enum(["DRAFT", "PUBLISHED"]).default("PUBLISHED"),
});

export async function addSingleConfigurationAction(
  input: z.infer<typeof AddSingleConfigSchema>
): Promise<VariantAdminActionState> {
  const session = await requireAdmin();
  const parsed = AddSingleConfigSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Check configuration fields." };
  }
  const d = parsed.data;

  if (d.pricing_mode === "MANUAL" && (d.manual_selling_price == null || d.manual_selling_price <= 0)) {
    return { ok: false, error: "Enter a final selling price greater than 0." };
  }
  if (d.pricing_mode === "AUTO" && (d.manufacturing_cost == null || d.manufacturing_cost <= 0)) {
    return { ok: false, error: "Enter a manufacturing cost greater than 0 for automatic pricing." };
  }

  try {
    const db = createServerClient();
    const [prodRes, catsRes, surfacesRes, profilesRes, existingRes] = await Promise.all([
      db
        .from("products")
        .select("id, sku, category, product_type, base_length_ft, base_width_ft, allowed_top_categories")
        .eq("id", d.product_id)
        .maybeSingle(),
      db
        .from("build_categories")
        .select("id, frame_material, level")
        .eq("is_active", true),
      db
        .from("surface_options")
        .select("id, code, kind, material_family, applicable_product_types")
        .eq("is_active", true),
      db
        .from("pricing_profiles")
        .select("id, code, name, channel, default_margin_pct, is_active")
        .eq("is_active", true),
      db
        .from("product_variants")
        .select("id, frame_material, build_category_id, surface_option_id, size_code")
        .eq("product_id", d.product_id)
        .eq("is_active", true),
    ]);

    if (prodRes.error || !prodRes.data) {
      return { ok: false, error: "Product not found." };
    }
    const model = prodRes.data;
    const cat = (catsRes.data ?? []).find(
      (c) => c.frame_material === d.frame_material && c.level === d.build_level
    );
    if (!cat) {
      return { ok: false, error: `Build category ${d.frame_material} ${d.build_level} is unavailable.` };
    }

    const selectedSurface = d.surface_option_id
      ? (surfacesRes.data ?? []).find((s) => s.id === d.surface_option_id)
      : null;
    if (d.surface_option_id && !selectedSurface) {
      return { ok: false, error: "Selected seat or tabletop material is invalid." };
    }

    const applicableSurfaces = (surfacesRes.data ?? []).filter((s) =>
      surfaceAppliesToModel(s, model.product_type, model.allowed_top_categories ?? [], model.category)
    );
    if (applicableSurfaces.length > 0 && !selectedSurface) {
      return { ok: false, error: "Select a seat or tabletop material." };
    }

    const dims = variantSize(d.size_code, model, d.size_unit);
    const duplicate = (existingRes.data ?? []).find(
      (v) =>
        v.frame_material === d.frame_material &&
        v.build_category_id === cat.id &&
        (v.surface_option_id ?? null) === (selectedSurface?.id ?? null) &&
        v.size_code.toUpperCase() === dims.size_code.toUpperCase()
    );
    if (duplicate) {
      return {
        ok: false,
        error: "This exact configuration already exists. Edit its price directly in the table.",
      };
    }

    const levelCode = { HEAVY_DUTY: "HD", ECONOMY: "EC", STANDARD: "ST" }[d.build_level];
    const profileId =
      d.pricing_profile_id ||
      suggestPricingProfile(profilesRes.data ?? [], d.frame_material, model.product_type);

    const variantCode = `${model.sku}-${d.frame_material}-${levelCode}-${selectedSurface?.code ?? "STD"}-${dims.size_code.toUpperCase()}`;

    const { error: genError } = await db.rpc("admin_generate_catalog_variants", {
      p_id: d.product_id,
      p_rows: [
        {
          variant_code: variantCode,
          frame_material: d.frame_material,
          build_category_id: cat.id,
          surface_option_id: selectedSurface?.id ?? null,
          pricing_profile_id: profileId,
          ...dims,
        },
      ],
      p_replace: false,
      p_actor: session.email,
    });

    if (genError) {
      return { ok: false, error: catalogWriteError(genError, "Unable to add configuration.") };
    }

    const { data: createdVar } = await db
      .from("product_variants")
      .select("id, updated_at")
      .eq("product_id", d.product_id)
      .eq("variant_code", variantCode)
      .maybeSingle();

    if (!createdVar) {
      return { ok: false, error: "Configuration created, but could not load variant row for pricing." };
    }

    const { error: costError } = await db.rpc("admin_save_catalog_variant_costs", {
      p_id: d.product_id,
      p_ids: [createdVar.id],
      p_details: {
        availability: d.availability,
        status: d.status,
      },
      p_pricing: {
        manufacturing_cost: d.manufacturing_cost,
        pricing_profile_id: profileId,
        price_override_ex_gst:
          d.pricing_mode === "MANUAL" ? d.manual_selling_price : null,
      },
      p_expected: { variant: createdVar.updated_at, pricing: null },
      p_actor: session.email,
    });

    if (costError) {
      return { ok: false, error: catalogWriteError(costError, "Configuration added, but pricing failed.") };
    }

    await syncProductMaterialMetadata(db, d.product_id, { addedMaterial: d.frame_material });
    refreshCatalogProduct(d.product_id);
    return { ok: true, message: `Added configuration ${variantCode}.` };
  } catch {
    return { ok: false, error: "Unable to add configuration." };
  }
}

export async function toggleConfigurationEnabledAction(
  productId: string,
  variantId: string,
  enabled: boolean
): Promise<VariantAdminActionState> {
  const session = await requireAdmin();
  if (!uuid.safeParse(productId).success || !uuid.safeParse(variantId).success) {
    return { ok: false, error: "Invalid configuration identifier." };
  }

  try {
    const db = createServerClient();
    const [prodRes, activeVarsRes] = await Promise.all([
      db.from("products").select("is_active").eq("id", productId).maybeSingle(),
      db
        .from("product_variants")
        .select("id, status")
        .eq("product_id", productId)
        .eq("is_active", true),
    ]);

    if (!enabled && prodRes.data?.is_active) {
      const remainingPublished = (activeVarsRes.data ?? []).filter(
        (v) => v.id !== variantId && v.status === "PUBLISHED"
      );
      if (remainingPublished.length === 0) {
        return {
          ok: false,
          error: "Keep at least one published configuration on a live product, or unpublish the product first.",
        };
      }
    }

    const { error } = await db
      .from("product_variants")
      .update({ is_active: enabled, updated_at: new Date().toISOString() })
      .eq("id", variantId)
      .eq("product_id", productId);

    if (error) {
      return { ok: false, error: "Unable to update configuration status." };
    }

    await writeAudit(db, session.email, {
      action: enabled ? "ENABLE_CONFIGURATION" : "DISABLE_CONFIGURATION",
      target_table: "product_variants",
      target_id: variantId,
      summary: `${enabled ? "Enabled" : "Disabled"} configuration on product ${productId}`,
    });
    await syncProductMaterialMetadata(db, productId);
    await recordProductSnapshot(
      db,
      productId,
      session.email,
      `${enabled ? "Enabled" : "Disabled"} configuration variant`
    );
    refreshCatalogProduct(productId);
    return { ok: true, message: enabled ? "Configuration enabled." : "Configuration disabled." };
  } catch {
    return { ok: false, error: "Unable to update configuration status." };
  }
}
