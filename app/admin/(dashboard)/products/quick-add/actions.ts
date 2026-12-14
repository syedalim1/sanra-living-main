"use server";

import "server-only";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireAdmin } from "@/lib/admin/auth";
import { createServerClient } from "@/lib/supabase/server";
import { writeAudit } from "@/lib/admin/audit";
import { catalogWriteError, refreshCatalogProduct, setCatalogPublication } from "@/lib/admin/productWorkflow";
import { PRODUCT_TYPES } from "@/lib/admin/validation";
import { buildAutoSeoFields, generateAutoProductDescription } from "@/lib/catalogCategories";
import { invalidatePricingCaches } from "@/lib/pricing/costImport";
import { suggestPricingProfile } from "@/lib/admin/variantSetup";
import { PRODUCT_PLACEHOLDER } from "@/lib/admin/product-types";

export interface QuickAddResult {
  ok?: boolean;
  error?: string;
}

const LEVEL_CODES: Record<"ECONOMY" | "STANDARD" | "HEAVY_DUTY", string> = {
  ECONOMY: "EC",
  STANDARD: "ST",
  HEAVY_DUTY: "HD",
};

const PricingRowSchema = z.object({
  frame_material: z.enum(["MS", "SS"]),
  build_level: z.enum(["ECONOMY", "STANDARD", "HEAVY_DUTY"]).default("STANDARD"),
  surface_id: z.string().uuid().nullable(),
  surface_code: z.string().min(1),
  size_code: z.string().min(1),
  size_label: z.string().min(1),
  pricing_mode: z.enum(["MANUAL", "AUTO"]).default("MANUAL"),
  manufacturing_cost: z.number().min(0).max(10_000_000).nullable(),
  price_override_ex_gst: z.number().min(0).max(10_000_000).nullable(),
});

const QuickAddSchema = z.object({
  name: z.string().trim().min(2, "Enter a product name.").max(140),
  category: z.string().trim().min(2, "Select a category."),
  product_type: z.enum(PRODUCT_TYPES),
  short_description: z.string().trim().max(2000).optional(),
  sku: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z0-9-]{3,40}$/, "Model number must be 3–40 uppercase letters, numbers, or hyphens."),
  frame_materials: z.array(z.enum(["MS", "SS"])).min(1, "Select at least one frame material."),
  ms_main_image_url: z.string().trim().nullable(),
  ss_main_image_url: z.string().trim().nullable(),
  additional_images: z.array(z.string().trim()).max(6),
  pricing_profile_id: z.string().uuid().nullable(),
  moq_qty: z.number().int().min(1).max(1000).nullable(),
  availability: z.enum(["IN_STOCK", "MADE_TO_ORDER"]),
  publish: z.boolean(),
  rows: z.array(PricingRowSchema).min(1, "Add at least one pricing combination.").max(60),
});

function parseSizeDimensions(sizeCode: string): {
  length_ft: number | null;
  width_ft: number | null;
} {
  const m = sizeCode.trim().match(/^(\d+(?:\.\d+)?)x(\d+(?:\.\d+)?)$/i);
  if (!m) return { length_ft: null, width_ft: null };
  const l = Number(m[1]);
  const w = Number(m[2]);
  return Number.isFinite(l) && l > 0 && Number.isFinite(w) && w > 0
    ? { length_ft: l, width_ft: w }
    : { length_ft: null, width_ft: null };
}

export async function quickCreateProductAction(
  payload: z.infer<typeof QuickAddSchema>
): Promise<QuickAddResult> {
  const session = await requireAdmin();
  const parsed = QuickAddSchema.safeParse(payload);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Check the form fields." };
  }
  const d = parsed.data;

  // Validate that published products have at least one valid price
  if (d.publish) {
    const hasPrice = d.rows.some((r) =>
      r.pricing_mode === "MANUAL"
        ? r.price_override_ex_gst != null && r.price_override_ex_gst > 0
        : r.manufacturing_cost != null && r.manufacturing_cost > 0
    );
    if (!hasPrice) {
      return {
        ok: false,
        error: "Enter a valid selling price (Manual mode) or manufacturing cost (Auto mode) for at least one configuration before publishing.",
      };
    }
  }

  let createdProductId: string | null = null;

  try {
    const db = createServerClient();

    // Check duplicate SKU
    const existingSku = await db
      .from("products")
      .select("id")
      .eq("sku", d.sku)
      .maybeSingle();
    if (existingSku.data) {
      return { ok: false, error: `Model number "${d.sku}" already exists. Use a unique model number.` };
    }

    const primaryMaterial = d.frame_materials[0];
    const mainImage =
      (primaryMaterial === "SS" ? d.ss_main_image_url : d.ms_main_image_url) ||
      d.ms_main_image_url ||
      d.ss_main_image_url ||
      PRODUCT_PLACEHOLDER;

    const autoDescription =
      d.short_description && d.short_description.trim().length > 0
        ? d.short_description.trim()
        : generateAutoProductDescription({
            name: d.name,
            category: d.category,
            availableMaterials: d.frame_materials,
          });

    const firstSizedRow = d.rows
      .map((r) => parseSizeDimensions(r.size_code))
      .find((dims) => dims.length_ft != null && dims.width_ft != null);
    const requiresTableDims =
      d.product_type === "TABLE" ||
      d.product_type === "CHAIR_TABLE_SET" ||
      d.product_type === "BENCH_DESK";
    const baseLengthFt = requiresTableDims ? (firstSizedRow?.length_ft ?? 4) : null;
    const baseWidthFt = requiresTableDims ? (firstSizedRow?.width_ft ?? 2) : null;
    const baseHeightFt = requiresTableDims ? 2.5 : null;

    const { data: savedId, error: saveError } = await db.rpc("admin_save_catalog_product", {
      p_id: null,
      p_patch: {
        sku: d.sku,
        name: d.name,
        category: d.category,
        product_type: d.product_type,
        base_length_ft: baseLengthFt,
        base_width_ft: baseWidthFt,
        base_height_ft: baseHeightFt,
        dimension_units: { length: "ft", width: "ft", height: "ft" },
        frame_material: primaryMaterial,
        available_frame_materials: d.frame_materials,
        main_image_url: mainImage,
        ms_main_image_url: d.ms_main_image_url,
        ss_main_image_url: d.ss_main_image_url,
        top_category_images: {},
        gallery_images: d.additional_images,
        ms_gallery_images: [],
        ss_gallery_images: [],
        image_review_required: false,
        hover_blueprint_img: null,
        short_description: autoDescription,
        warranty_text: "Structural steel frame warranty against manufacturing defects.",
        is_knockdown_available: false,
        sort_order: 100,
        allowed_top_categories: requiresTableDims ? ["WOOD", "STONE"] : [],
        material_tags: d.frame_materials,
        use_cases: [],
      },
      p_legacy: {},
      p_actor: session.email,
    });

    if (saveError || typeof savedId !== "string") {
      console.error("[quickCreateProductAction] admin_save_catalog_product failed:", saveError);
      return {
        ok: false,
        error: catalogWriteError(saveError, saveError?.message || "Unable to create product."),
      };
    }

    createdProductId = savedId;

    // Fetch build categories and pricing profiles
    const [catsRes, profilesRes] = await Promise.all([
      db.from("build_categories").select("id, frame_material, level").eq("is_active", true).in("level", ["ECONOMY", "STANDARD", "HEAVY_DUTY"]),
      db.from("pricing_profiles").select("id, code, name, channel, default_margin_pct, is_active").eq("is_active", true),
    ]);

    if (catsRes.error || profilesRes.error) {
      return { ok: false, error: "Product created, but failed to load build categories or pricing profiles." };
    }

    const variantRows = [];
    for (const row of d.rows) {
      const cat = catsRes.data.find(
        (c) => c.frame_material === row.frame_material && c.level === row.build_level
      );
      if (!cat) {
        return { ok: false, error: `${row.build_level} build category for ${row.frame_material} is unavailable.` };
      }
      const levelCode = LEVEL_CODES[row.build_level];
      const profileId =
        d.pricing_profile_id ||
        suggestPricingProfile(profilesRes.data, row.frame_material, d.product_type);
      const dims = parseSizeDimensions(row.size_code);
      const effectiveProfileId =
        row.pricing_mode === "MANUAL" && !row.manufacturing_cost ? null : profileId;

      variantRows.push({
        variant_code: `${d.sku}-${row.frame_material}-${levelCode}-${row.surface_code}-${row.size_code.toUpperCase()}`,
        frame_material: row.frame_material,
        build_category_id: cat.id,
        surface_option_id: row.surface_id,
        pricing_profile_id: effectiveProfileId,
        size_code: row.size_code,
        size_label: row.size_label,
        length_ft: dims.length_ft,
        width_ft: dims.width_ft,
      });
    }

    const { error: genError } = await db.rpc("admin_generate_catalog_variants", {
      p_id: createdProductId,
      p_rows: variantRows,
      p_replace: false,
      p_actor: session.email,
    });

    if (genError) {
      return { ok: false, error: catalogWriteError(genError, "Product created, but variant generation failed.") };
    }

    // Fetch created variants to apply costing
    const { data: createdVariants } = await db
      .from("product_variants")
      .select("id, variant_code, updated_at")
      .eq("product_id", createdProductId);

    // Publish only variants that actually have a price entered; leave unpriced rows as DRAFT
    // so admin_publish_catalog_product does not reject the product for incomplete variants.
    if (createdVariants && createdVariants.length > 0) {
      for (const row of d.rows) {
        const levelCode = LEVEL_CODES[row.build_level];
        const expectedCode = `${d.sku}-${row.frame_material}-${levelCode}-${row.surface_code}-${row.size_code.toUpperCase()}`;
        const match = createdVariants.find((v) => v.variant_code === expectedCode);
        if (!match) continue;

        const hasRowPrice =
          row.pricing_mode === "MANUAL"
            ? row.price_override_ex_gst != null && row.price_override_ex_gst > 0
            : row.manufacturing_cost != null && row.manufacturing_cost > 0;
        const profileId =
          d.pricing_profile_id ||
          suggestPricingProfile(profilesRes.data, row.frame_material, d.product_type);
        const manualPrice = row.pricing_mode === "MANUAL" ? row.price_override_ex_gst : null;
        const effectiveProfileId =
          row.pricing_mode === "MANUAL" && !row.manufacturing_cost ? null : profileId;

        await db.rpc("admin_save_catalog_variant_costs", {
          p_id: createdProductId,
          p_ids: [match.id],
          p_details: {
            availability: d.availability,
            status: d.publish && hasRowPrice ? "PUBLISHED" : "DRAFT",
          },
          p_pricing: {
            manufacturing_cost: row.manufacturing_cost,
            pricing_profile_id: effectiveProfileId,
            price_override_ex_gst: manualPrice,
          },
          p_expected: { variant: match.updated_at, pricing: null },
          p_actor: session.email,
        });
      }
    }

    // Auto-generate SEO metadata
    const autoSeo = buildAutoSeoFields({ name: d.name, category: d.category });
    await db.rpc("admin_save_catalog_seo", {
      p_seo: {
        product_id: createdProductId,
        ...autoSeo,
        og_image_url: null,
      },
      p_actor: session.email,
    });

    if (d.publish && createdProductId) {
      const pubRes = await setCatalogPublication(createdProductId, true, session.email);
      if (!pubRes.ok) {
        await writeAudit(db, session.email, {
          action: "QUICK_ADD_DRAFT_FALLBACK",
          target_table: "products",
          target_id: createdProductId,
          summary: pubRes.error ?? "Saved as draft",
        });
      }
    }

    invalidatePricingCaches();
    if (createdProductId) {
      refreshCatalogProduct(createdProductId);
    }
    revalidatePath("/admin/products");
    revalidatePath("/products");
    revalidatePath("/");
  } catch (err) {
    console.error("[quickCreateProductAction] unexpected error:", err);
    return {
      ok: false,
      error: err instanceof Error && err.message ? err.message : "Unable to create product.",
    };
  }

  redirect(`/admin/products/${createdProductId}?created=quick`);
}
