import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { PRODUCT_TYPES, SKU_PATTERN } from "@/lib/admin/validation";
import { PRODUCT_PLACEHOLDER } from "@/lib/admin/product-types";
import {
  DEFAULT_CATALOG_CATEGORIES,
  findCategoryConfig,
} from "@/lib/catalogCategories";
import type { BuildCategoryLevel, FrameMaterialCode, VariantAvailability } from "@/lib/variants/types";

export interface CatalogBulkCsvRow {
  row_number: number;
  sku: string;
  name: string;
  category: string;
  product_type: string;
  frame_material: FrameMaterialCode;
  base_length_ft: number;
  base_width_ft: number;
  base_height_ft: number;
  short_description: string | null;
  warranty_text: string;
  warranty_years: number | null;
  warranty_terms: string | null;
  build_levels: BuildCategoryLevel[];
  sizes: string[];
  surface_codes: string[];
  manufacturing_cost: number | null;
  pricing_profile_code: string | null;
  lead_time_days: number | null;
  availability: VariantAvailability;
}

export interface CatalogBulkPreviewRow {
  row_number: number;
  sku: string;
  name: string;
  product_type: string;
  frame_material: string;
  action: "CREATE_DRAFT" | "UPDATE_DRAFT";
  variant_count: number;
  manufacturing_cost: number | null;
  validation_error: string | null;
  parsed?: CatalogBulkCsvRow;
}

export interface CatalogBulkPreviewResult {
  filename: string;
  total_rows: number;
  valid_rows: number;
  invalid_rows: number;
  rows: CatalogBulkPreviewRow[];
}

const VALID_PRODUCT_TYPES = new Set<string>(PRODUCT_TYPES);
const VALID_BUILD_LEVELS = new Set<BuildCategoryLevel>(["ECONOMY", "STANDARD", "HEAVY_DUTY"]);
const VALID_AVAILABILITIES = new Set<VariantAvailability>([
  "IN_STOCK",
  "MADE_TO_ORDER",
  "QUOTE_ONLY",
  "UNAVAILABLE",
]);
const VALID_CATEGORIES = new Set<string>(
  DEFAULT_CATALOG_CATEGORIES.flatMap((c) => [c.name, ...(c.aliases ?? [])]).map((s) =>
    s.toLowerCase()
  )
);
const SIZE_CODE_RE = /^(STANDARD|CUSTOM|\d{1,3}(?:\.\d{1,2})?X\d{1,3}(?:\.\d{1,2})?)$/;

function stripFormulaPrefix(value: string): string {
  const trimmed = value.trim();
  if (/^[=+\-@]/.test(trimmed)) {
    return trimmed.replace(/^[=+\-@]+/, "").trim();
  }
  return trimmed;
}

function parseCsvLine(line: string): string[] {
  const cells: string[] = [];
  let current = "";
  let inQuotes = false;

  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === "," && !inQuotes) {
      cells.push(stripFormulaPrefix(current));
      current = "";
    } else {
      current += ch;
    }
  }
  cells.push(stripFormulaPrefix(current));
  return cells;
}

export function generateCatalogBulkTemplateCsv(): string {
  return [
    "sku,name,category,product_type,frame_material,base_length_ft,base_width_ft,base_height_ft,short_description,warranty_text,warranty_years,warranty_terms,build_levels,sizes,surface_codes,manufacturing_cost,pricing_profile_code,lead_time_days,availability",
    'SANRA-CF-420,"Commercial Cafe Table 4x2",SS & MS Tables,TABLE,MS,4,2,2.5,"Heavy-duty commercial cafe table with powder-coated steel frame.","5-Yr Welding Warranty",5,"5-Year structural MIG weld warranty on Standard MS frame.",ECONOMY;STANDARD;HEAVY_DUTY,STANDARD;4x2;4x2.5,,3400,MS_TABLE,7,MADE_TO_ORDER',
    'SANRA-SS-CH10,"SS 304 Canteen Chair",SS & MS Chairs,CHAIR,SS,1.5,1.5,2.75,"Food-grade SS 304 chair built for industrial canteens.","10-Yr Structural & Rust-Free Warranty",10,"10-Year structural TIG weld & corrosion warranty.",STANDARD;HEAVY_DUTY,STANDARD,,1950,SS_CHAIR,10,IN_STOCK',
  ].join("\n");
}

function splitList(raw: string): string[] {
  return raw
    .split(/[;|]/)
    .map((s) => s.trim())
    .filter(Boolean);
}

export async function previewCatalogBulkCsv(
  db: SupabaseClient,
  filename: string,
  csvText: string
): Promise<CatalogBulkPreviewResult> {
  const lines = csvText
    .replace(/\r\n/g, "\n")
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);

  if (lines.length < 2) {
    throw new Error("CSV must include a header row and at least one product row.");
  }
  if (lines.length > 201) {
    throw new Error("Upload up to 200 product rows per batch.");
  }

  const headers = parseCsvLine(lines[0]).map((h) => h.toLowerCase());
  const idx = (name: string) => headers.indexOf(name);
  const required = [
    "sku",
    "name",
    "category",
    "product_type",
    "frame_material",
    "base_length_ft",
    "base_width_ft",
  ];
  for (const col of required) {
    if (idx(col) === -1) {
      throw new Error(`Missing required column: ${col}`);
    }
  }

  const [productsRes, surfacesRes, profilesRes] = await Promise.all([
    db.from("products").select("id, sku"),
    db.from("surface_options").select("id, code").eq("is_active", true),
    db.from("pricing_profiles").select("id, code").eq("is_active", true),
  ]);

  if (productsRes.error || surfacesRes.error || profilesRes.error) {
    throw new Error("Unable to load catalog metadata for validation.");
  }

  const existingSkus = new Set((productsRes.data ?? []).map((p) => String(p.sku).toUpperCase()));
  const validSurfaces = new Set((surfacesRes.data ?? []).map((s) => String(s.code).toUpperCase()));
  const validProfiles = new Set((profilesRes.data ?? []).map((p) => String(p.code).toUpperCase()));
  const seenSkus = new Set<string>();

  const rows: CatalogBulkPreviewRow[] = [];

  for (let i = 1; i < lines.length; i += 1) {
    const cells = parseCsvLine(lines[i]);
    const get = (name: string) => {
      const col = idx(name);
      return col >= 0 ? (cells[col] ?? "").trim() : "";
    };

    const rowNumber = i;
    const sku = get("sku").toUpperCase();
    const name = get("name");
    const category = get("category");
    const productType = get("product_type").toUpperCase();
    const frameMaterialRaw = get("frame_material").toUpperCase();
    const length = Number(get("base_length_ft"));
    const width = Number(get("base_width_ft"));
    const heightRaw = get("base_height_ft");
    const height = heightRaw ? Number(heightRaw) : 2.5;
    const shortDescription = get("short_description") || null;
    const warrantyYearsRaw = get("warranty_years");
    const warrantyYears = warrantyYearsRaw ? Math.trunc(Number(warrantyYearsRaw)) : null;
    const warrantyTerms = get("warranty_terms") || null;
    const warrantyText =
      get("warranty_text") ||
      (warrantyYears != null ? `${warrantyYears}-Yr Warranty` : "");

    const rawLevels = splitList(get("build_levels")).map((l) => l.toUpperCase());
    const buildLevels = (rawLevels.length > 0
      ? rawLevels
      : ["ECONOMY", "STANDARD", "HEAVY_DUTY"]) as BuildCategoryLevel[];

    const rawSizes = splitList(get("sizes")).map((s) => s.toUpperCase());
    const sizes = rawSizes.length > 0 ? rawSizes : ["STANDARD"];

    const surfaceCodes = splitList(get("surface_codes")).map((s) => s.toUpperCase());
    const costRaw = get("manufacturing_cost");
    const manufacturingCost = costRaw ? Number(costRaw) : null;
    const profileCode = get("pricing_profile_code").toUpperCase() || null;
    const leadRaw = get("lead_time_days");
    const leadTimeDays = leadRaw ? Math.trunc(Number(leadRaw)) : null;
    const availability = (get("availability").toUpperCase() || "MADE_TO_ORDER") as VariantAvailability;

    let error: string | null = null;
    if (!sku || !SKU_PATTERN.test(sku) || sku.length > 50) {
      error = "Invalid SKU format (use e.g. SANRA-CF-42).";
    } else if (seenSkus.has(sku)) {
      error = `Duplicate SKU ${sku} in this CSV.`;
    } else if (name.length < 2 || name.length > 160) {
      error = "Product name must be 2–160 characters.";
    } else if (!VALID_CATEGORIES.has(category.toLowerCase()) && !findCategoryConfig(category)) {
      error = `Unknown category "${category}".`;
    } else if (!VALID_PRODUCT_TYPES.has(productType)) {
      error = `Unknown product_type "${productType}".`;
    } else if (frameMaterialRaw !== "MS" && frameMaterialRaw !== "SS") {
      error = "frame_material must be MS or SS.";
    } else if (!Number.isFinite(length) || length <= 0 || length > 200 || !Number.isFinite(width) || width <= 0 || width > 200 || !Number.isFinite(height) || height <= 0 || height > 200) {
      error = "Dimensions must be positive numbers (0.01–200 ft).";
    } else if (warrantyYears !== null && (!Number.isInteger(warrantyYears) || warrantyYears < 0 || warrantyYears > 50)) {
      error = "warranty_years must be an integer 0–50.";
    } else if (!warrantyText || warrantyText.length < 2) {
      error = "Provide warranty_text or warranty_years.";
    } else if (buildLevels.some((l) => !VALID_BUILD_LEVELS.has(l))) {
      error = "build_levels must use ECONOMY, STANDARD, or HEAVY_DUTY.";
    } else if (sizes.some((s) => !SIZE_CODE_RE.test(s))) {
      error = "sizes must use STANDARD, CUSTOM, or LxW (e.g. 4x2).";
    } else if (surfaceCodes.some((s) => !validSurfaces.has(s))) {
      error = "One or more surface_codes do not exist.";
    } else if (manufacturingCost !== null && (!Number.isFinite(manufacturingCost) || manufacturingCost <= 0)) {
      error = "manufacturing_cost must be greater than 0.";
    } else if (profileCode && !validProfiles.has(profileCode)) {
      error = `Unknown pricing_profile_code "${profileCode}".`;
    } else if (leadTimeDays !== null && (leadTimeDays < 0 || leadTimeDays > 365)) {
      error = "lead_time_days must be 0–365.";
    } else if (!VALID_AVAILABILITIES.has(availability)) {
      error = "availability must be IN_STOCK, MADE_TO_ORDER, QUOTE_ONLY, or UNAVAILABLE.";
    }

    seenSkus.add(sku);
    const surfaceCount = surfaceCodes.length > 0 ? surfaceCodes.length : 1;
    const variantCount = buildLevels.length * sizes.length * surfaceCount;
    if (!error && variantCount > 60) {
      error = "Keep generated variants per row to 60 or fewer.";
    }

    rows.push({
      row_number: rowNumber,
      sku,
      name,
      product_type: productType,
      frame_material: frameMaterialRaw,
      action: existingSkus.has(sku) ? "UPDATE_DRAFT" : "CREATE_DRAFT",
      variant_count: variantCount,
      manufacturing_cost: manufacturingCost,
      validation_error: error,
      ...(error
        ? {}
        : {
            parsed: {
              row_number: rowNumber,
              sku,
              name,
              category,
              product_type: productType,
              frame_material: frameMaterialRaw as FrameMaterialCode,
              base_length_ft: length,
              base_width_ft: width,
              base_height_ft: height,
              short_description: shortDescription,
              warranty_text: warrantyText,
              warranty_years: warrantyYears,
              warranty_terms: warrantyTerms,
              build_levels: buildLevels,
              sizes,
              surface_codes: surfaceCodes,
              manufacturing_cost: manufacturingCost,
              pricing_profile_code: profileCode,
              lead_time_days: leadTimeDays,
              availability,
            },
          }),
    });
  }

  const validRows = rows.filter((r) => !r.validation_error).length;
  return {
    filename,
    total_rows: rows.length,
    valid_rows: validRows,
    invalid_rows: rows.length - validRows,
    rows,
  };
}

export async function applyCatalogBulkImport(
  db: SupabaseClient,
  rows: CatalogBulkCsvRow[],
  actorEmail: string
): Promise<{ importedProducts: number; generatedVariants: number }> {
  const [existingProdsRes, buildCatsRes, surfacesRes, profilesRes] = await Promise.all([
    db.from("products").select("id, sku, main_image_url"),
    db.from("build_categories").select("id, frame_material, level").eq("is_active", true),
    db.from("surface_options").select("id, code").eq("is_active", true),
    db.from("pricing_profiles").select("id, code").eq("is_active", true),
  ]);

  if (existingProdsRes.error || buildCatsRes.error || surfacesRes.error || profilesRes.error) {
    throw new Error("Unable to load catalog lookup tables.");
  }

  const prodBySku = new Map(
    (existingProdsRes.data ?? []).map((p) => [String(p.sku).toUpperCase(), p])
  );
  const buildCatByKey = new Map(
    (buildCatsRes.data ?? []).map((b) => [`${b.frame_material}:${b.level}`, b.id as string])
  );
  const surfaceByCode = new Map(
    (surfacesRes.data ?? []).map((s) => [String(s.code).toUpperCase(), s.id as string])
  );
  const profileByCode = new Map(
    (profilesRes.data ?? []).map((p) => [String(p.code).toUpperCase(), p.id as string])
  );

  let importedProducts = 0;
  let generatedVariants = 0;

  for (const row of rows) {
    const existing = prodBySku.get(row.sku);
    const patch: Record<string, unknown> = {
      sku: row.sku,
      name: row.name,
      category: row.category,
      product_type: row.product_type,
      base_length_ft: row.base_length_ft,
      base_width_ft: row.base_width_ft,
      base_height_ft: row.base_height_ft,
      short_description: row.short_description,
      frame_material: row.frame_material,
      material_tags: [row.frame_material],
      allowed_top_categories:
        row.product_type === "TABLE" || row.product_type === "CHAIR_TABLE_SET" || row.product_type === "BENCH_DESK"
          ? ["WOOD", "STONE"]
          : [],
      warranty_text: row.warranty_text,
      warranty_years: row.warranty_years,
      warranty_terms: row.warranty_terms,
      is_knockdown_available: false,
      sort_order: 100,
      ...(!existing ? { main_image_url: PRODUCT_PLACEHOLDER } : {}),
    };

    const { data: savedId, error: saveError } = await db.rpc("admin_save_catalog_product", {
      p_id: existing ? existing.id : null,
      p_patch: patch,
      p_legacy: {},
      p_actor: actorEmail,
    });

    if (saveError || typeof savedId !== "string") {
      throw new Error(`Failed saving ${row.sku}: ${saveError?.message ?? "database error"}`);
    }
    importedProducts += 1;

    const profileId = row.pricing_profile_code
      ? profileByCode.get(row.pricing_profile_code) ?? null
      : null;
    const surfacesToGen = row.surface_codes.length > 0
      ? row.surface_codes.map((code) => ({ code, id: surfaceByCode.get(code)! }))
      : [{ code: "STD", id: null as string | null }];

    const variantRows: Array<Record<string, unknown>> = [];
    for (const level of row.build_levels) {
      const buildCatId = buildCatByKey.get(`${row.frame_material}:${level}`);
      if (!buildCatId) continue;
      const levelCode = { HEAVY_DUTY: "HD", ECONOMY: "EC", STANDARD: "ST" }[level];

      for (const surface of surfacesToGen) {
        for (const sizeCode of row.sizes) {
          const isCustom = sizeCode === "CUSTOM";
          const isStd = sizeCode === "STANDARD";
          const [l, w] = isStd
            ? [row.base_length_ft, row.base_width_ft]
            : isCustom
            ? [null, null]
            : sizeCode.split("X").map(Number);

          const normalizedSizeCode = isStd || isCustom ? sizeCode : `${l}x${w}`;
          const sizeLabel = isCustom ? "Custom" : `${l} × ${w} ft`;

          variantRows.push({
            variant_code: `${row.sku}-${row.frame_material}-${levelCode}-${surface.code}-${normalizedSizeCode.toUpperCase()}`,
            frame_material: row.frame_material,
            build_category_id: buildCatId,
            surface_option_id: surface.id,
            pricing_profile_id: profileId,
            size_code: normalizedSizeCode,
            size_label: sizeLabel,
            length_ft: l,
            width_ft: w,
          });
        }
      }
    }

    if (variantRows.length > 0) {
      const { data: genRes, error: genErr } = await db.rpc("admin_generate_catalog_variants", {
        p_id: savedId,
        p_rows: variantRows,
        p_replace: false,
        p_actor: actorEmail,
      });
      if (genErr) {
        throw new Error(`Variant generation failed for ${row.sku}: ${genErr.message}`);
      }
      generatedVariants += Number(genRes?.created ?? 0);

      if (row.manufacturing_cost != null || row.lead_time_days != null || profileId) {
        const codes = variantRows.map((v) => v.variant_code as string);
        const { data: createdVariants } = await db
          .from("product_variants")
          .select("id")
          .eq("product_id", savedId)
          .in("variant_code", codes);

        const ids = (createdVariants ?? []).map((v) => v.id as string);
        if (ids.length > 0) {
          await db.rpc("admin_save_catalog_variant_costs", {
            p_id: savedId,
            p_ids: ids,
            p_details: {
              status: "DRAFT",
              availability: row.availability,
              ...(row.lead_time_days != null ? { lead_time_days: row.lead_time_days } : {}),
            },
            p_pricing: {
              ...(row.manufacturing_cost != null ? { manufacturing_cost: row.manufacturing_cost } : {}),
              ...(profileId ? { pricing_profile_id: profileId } : {}),
            },
            p_expected: null,
            p_actor: actorEmail,
          });
        }
      }
    }
  }

  return { importedProducts, generatedVariants };
}
