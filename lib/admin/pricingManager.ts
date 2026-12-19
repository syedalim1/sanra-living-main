import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import { canonicalizeCategoryName } from "@/lib/catalogCategories";
import { getCatalogCategories } from "@/lib/catalogCategoriesServer";
import { evaluateVariantPricing } from "@/lib/pricing/variantPricingEngine";
import type {
  BuildCategoryLevel,
  FrameMaterialCode,
  PrivatePricingProfile,
  PrivateVariantPricing,
  VariantAvailability,
  VariantStatus,
} from "@/lib/variants/types";

export type PricingIssueFilter =
  | ""
  | "missing_price"
  | "zero_price"
  | "negative_price"
  | "below_cost"
  | "low_price"
  | "identical_material_price"
  | "incomplete_variant"
  | "missing_image"
  | "duplicate_design";

export interface PricingManagerRow {
  variant_id: string;
  product_id: string;
  sku: string;
  product_name: string;
  category: string;
  product_active: boolean;
  variant_code: string;
  frame_material: FrameMaterialCode;
  build_level: BuildCategoryLevel;
  build_label: string;
  surface_code: string | null;
  surface_label: string | null;
  size_code: string;
  size_label: string;
  price_override_ex_gst: number | null;
  calculated_selling_price: number | null;
  manufacturing_cost: number | null;
  availability: VariantAvailability;
  status: VariantStatus;
  is_active: boolean;
  compare_standard_price: number | null;
  compare_premium_price: number | null;
  issues: PricingIssueFilter[];
}

export interface PricingManagerFilterOptions {
  categories: string[];
  surfaces: Array<{ code: string; label: string }>;
  sizes: string[];
  builds: Array<{ level: string; label: string }>;
}

export interface PricingManagerResult {
  rows: PricingManagerRow[];
  totalMatching: number;
  page: number;
  pageSize: number;
  totalPages: number;
  counts: {
    totalVariants: number;
    missingPrice: number;
    zeroPrice: number;
    negativePrice: number;
    belowCost: number;
    lowPrice: number;
    identicalMaterialPrice: number;
    incompleteVariant: number;
    missingImage: number;
    duplicateDesign: number;
  };
  lowPriceThreshold: number;
  duplicateGroups: Array<{ normalizedName: string; skus: string[] }>;
  duplicateBuildGroups: Array<{ frame_material: string; level: string; count: number; labels: string[] }>;
  filterOptions: PricingManagerFilterOptions;
  recentHistory: Array<{
    id: string;
    product_id: string | null;
    sku: string;
    actor_email: string;
    summary: string;
    created_at: string;
  }>;
}

async function fetchAllRows<T>(
  queryPage: (
    from: number,
    to: number
  ) => PromiseLike<{ data: T[] | null; error: { message: string } | null }>
): Promise<T[]> {
  const pageSize = 1000;
  const out: T[] = [];
  for (let from = 0; ; from += pageSize) {
    const { data, error } = await queryPage(from, from + pageSize - 1);
    if (error) throw new Error(error.message);
    const batch = data ?? [];
    out.push(...batch);
    if (batch.length < pageSize) return out;
  }
}

function normalizeDesignName(name: string): string {
  return name
    .toLowerCase()
    .replace(/\b(mild steel|stainless steel|ms|ss|curved frame|round seat|wooden seat)\b/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

export async function loadPricingManagerData(
  db: SupabaseClient,
  filters: {
    q?: string;
    category?: string;
    material?: string;
    surface?: string;
    size?: string;
    build?: string;
    issue?: string;
    lowPriceThreshold?: number;
    page?: number;
    pageSize?: number;
    exportAll?: boolean;
  }
): Promise<PricingManagerResult> {
  const lowPriceThreshold =
    filters.lowPriceThreshold != null && Number.isFinite(filters.lowPriceThreshold) && filters.lowPriceThreshold > 0
      ? Math.round(filters.lowPriceThreshold)
      : 500;
  const [
    products,
    variants,
    vpRows,
    buildCats,
    surfaces,
    profiles,
    categories,
    revisionsRes,
  ] = await Promise.all([
    fetchAllRows<Record<string, unknown>>((from, to) =>
      db
        .from("products")
        .select(
          "id, sku, name, category, product_type, available_frame_materials, ms_main_image_url, ss_main_image_url, is_active, sort_order"
        )
        .order("sort_order")
        .order("sku")
        .range(from, to)
    ),
    fetchAllRows<Record<string, unknown>>((from, to) =>
      db
        .from("product_variants")
        .select(
          "id, product_id, variant_code, frame_material, build_category_id, surface_option_id, size_code, size_label, availability, lead_time_days, status, is_active"
        )
        .order("variant_code")
        .range(from, to)
    ),
    fetchAllRows<Record<string, unknown>>((from, to) =>
      db
        .from("variant_pricing_private")
        .select(
          "variant_id, manufacturing_cost, cost_source, pricing_profile_id, price_override_ex_gst, price_override_inc_gst, min_selling_price, updated_at"
        )
        .range(from, to)
    ),
    db
      .from("build_categories")
      .select("id, frame_material, level, public_label, is_active")
      .then((r) => (r.data ?? []) as Array<Record<string, unknown>>),
    db
      .from("surface_options")
      .select("id, code, label, is_active")
      .order("sort_order")
      .then((r) => (r.data ?? []) as Array<Record<string, unknown>>),
    db
      .from("pricing_profiles")
      .select(
        "id, code, name, channel, margin_type, default_margin_pct, min_margin_pct, rounding_rule, gst_rate, gst_mode, is_active"
      )
      .then((r) => (r.data ?? []) as Array<Record<string, unknown>>),
    getCatalogCategories(),
    db
      .from("product_revisions")
      .select("id, product_id, sku, actor_email, summary, created_at")
      .order("created_at", { ascending: false })
      .limit(20),
  ]);

  const prodById = new Map(products.map((p) => [String(p.id), p]));
  const buildById = new Map(buildCats.map((b) => [String(b.id), b]));
  const surfById = new Map(surfaces.map((s) => [String(s.id), s]));
  const profileById = new Map<string, PrivatePricingProfile>(
    profiles.map((p) => [
      String(p.id),
      {
        id: String(p.id),
        code: String(p.code),
        name: String(p.name),
        channel: p.channel as PrivatePricingProfile["channel"],
        margin_type: p.margin_type as PrivatePricingProfile["margin_type"],
        default_margin_pct:
          p.default_margin_pct != null ? Number(p.default_margin_pct) : null,
        min_margin_pct: p.min_margin_pct != null ? Number(p.min_margin_pct) : null,
        rounding_rule: p.rounding_rule as PrivatePricingProfile["rounding_rule"],
        gst_rate: Number(p.gst_rate ?? 18),
        gst_mode: (p.gst_mode as PrivatePricingProfile["gst_mode"]) ?? "EXCLUSIVE",
        is_active: Boolean(p.is_active),
      },
    ])
  );
  const vpById = new Map(vpRows.map((r) => [String(r.variant_id), r]));

  // Detect duplicate active build_categories rows (non-destructive review flag)
  const buildKeyGroups = new Map<string, { frame_material: string; level: string; labels: string[] }>();
  for (const b of buildCats) {
    if (!b.is_active) continue;
    const fm = String(b.frame_material ?? "");
    const lvl = String(b.level ?? "");
    const k = `${fm}|${lvl}`;
    if (!buildKeyGroups.has(k)) {
      buildKeyGroups.set(k, { frame_material: fm, level: lvl, labels: [] });
    }
    buildKeyGroups.get(k)!.labels.push(String(b.public_label ?? ""));
  }
  const duplicateBuildGroups = [...buildKeyGroups.values()]
    .filter((g) => g.labels.length > 1)
    .map((g) => ({ ...g, count: g.labels.length }));

  // Detect potential duplicate furniture designs by normalized name (never auto-merged)
  const normGroups = new Map<string, Array<{ id: string; sku: string }>>();
  for (const p of products) {
    const norm = normalizeDesignName(String(p.name ?? ""));
    if (!norm) continue;
    if (!normGroups.has(norm)) normGroups.set(norm, []);
    normGroups.get(norm)!.push({ id: String(p.id), sku: String(p.sku) });
  }
  const duplicateProductIds = new Set<string>();
  const duplicateGroups: Array<{ normalizedName: string; skus: string[] }> = [];
  for (const [norm, members] of normGroups.entries()) {
    if (members.length > 1) {
      duplicateGroups.push({
        normalizedName: norm,
        skus: members.map((m) => m.sku),
      });
      for (const m of members) duplicateProductIds.add(m.id);
    }
  }

  // Detect products missing material-specific photos for published/enabled materials
  const missingImageProducts = new Set<string>();
  const activeMatsByProd = new Map<string, Set<string>>();
  for (const v of variants) {
    if (!v.is_active || v.status !== "PUBLISHED") continue;
    const pid = String(v.product_id);
    if (!activeMatsByProd.has(pid)) activeMatsByProd.set(pid, new Set());
    activeMatsByProd.get(pid)!.add(String(v.frame_material));
  }
  for (const p of products) {
    if (!p.is_active) continue;
    const pid = String(p.id);
    const mats = activeMatsByProd.get(pid) ?? new Set<string>();
    if (mats.size === 0 && Array.isArray(p.available_frame_materials)) {
      for (const m of p.available_frame_materials) mats.add(String(m));
    }
    const msUrl = String(p.ms_main_image_url ?? "");
    const ssUrl = String(p.ss_main_image_url ?? "");
    const missingMs = mats.has("MS") && (!msUrl || msUrl.includes("product-placeholder.svg"));
    const missingSs = mats.has("SS") && (!ssUrl || ssUrl.includes("product-placeholder.svg"));
    if (missingMs || missingSs) missingImageProducts.add(pid);
  }

  // First pass: evaluate exact variant prices & build material-comparison groups
  const interim: Array<PricingManagerRow & { groupKey: string }> = [];
  const matPricesByGroup = new Map<
    string,
    Array<{ variant_id: string; surface_code: string | null; price: number }>
  >();
  const stdByGroup = new Map<string, number>();
  const premByGroup = new Map<string, number>();

  const sizeSet = new Set<string>();
  const catSet = new Set<string>();

  for (const v of variants) {
    const pid = String(v.product_id);
    const p = prodById.get(pid);
    if (!p) continue;
    const build = buildById.get(String(v.build_category_id));
    const surf = v.surface_option_id ? surfById.get(String(v.surface_option_id)) : null;
    const vpRaw = vpById.get(String(v.id));

    const pricing: PrivateVariantPricing | null = vpRaw
      ? {
          variant_id: String(v.id),
          manufacturing_cost:
            vpRaw.manufacturing_cost != null ? Number(vpRaw.manufacturing_cost) : null,
          cost_source: String(vpRaw.cost_source ?? "UNSET") as PrivateVariantPricing["cost_source"],
          cost_effective_from: null,
          pricing_profile_id: vpRaw.pricing_profile_id ? String(vpRaw.pricing_profile_id) : null,
          price_override_ex_gst:
            vpRaw.price_override_ex_gst != null ? Number(vpRaw.price_override_ex_gst) : null,
          price_override_inc_gst:
            vpRaw.price_override_inc_gst != null ? Number(vpRaw.price_override_inc_gst) : null,
          min_selling_price:
            vpRaw.min_selling_price != null ? Number(vpRaw.min_selling_price) : null,
          internal_notes: null,
          updated_by: null,
          updated_at: String(vpRaw.updated_at ?? ""),
        }
      : null;

    const evalRes = evaluateVariantPricing({
      variantId: String(v.id),
      variantCode: String(v.variant_code),
      availability: (v.availability as VariantAvailability) || "MADE_TO_ORDER",
      leadTimeDays: v.lead_time_days != null ? Number(v.lead_time_days) : null,
      sizeCode: String(v.size_code ?? "STANDARD"),
      quantity: 1,
      pricing,
      profile: pricing?.pricing_profile_id
        ? profileById.get(pricing.pricing_profile_id) ?? null
        : null,
      bulkRule: null,
      tiers: [],
    });

    const canonCat = canonicalizeCategoryName(String(p.category ?? ""), categories);
    if (canonCat) catSet.add(canonCat);
    const sizeCode = String(v.size_code ?? "STANDARD");
    if (sizeCode) sizeSet.add(sizeCode);

    const buildLevel = (String(build?.level ?? "STANDARD") as BuildCategoryLevel);
    const surfCode = surf ? String(surf.code) : null;
    const calcPrice =
      evalRes.unit_price != null && evalRes.unit_price > 0
        ? evalRes.unit_price
        : pricing?.price_override_ex_gst != null && pricing.price_override_ex_gst > 0
          ? pricing.price_override_ex_gst
          : null;

    const groupKey = `${pid}|${String(v.frame_material)}|${buildLevel}|${sizeCode}`;
    const issues: PricingIssueFilter[] = [];

    if (
      (pricing?.price_override_ex_gst != null && pricing.price_override_ex_gst < 0) ||
      (pricing?.price_override_inc_gst != null && pricing.price_override_inc_gst < 0)
    ) {
      issues.push("negative_price");
    } else if (
      pricing?.price_override_ex_gst === 0 ||
      pricing?.price_override_inc_gst === 0
    ) {
      issues.push("zero_price");
    } else if (
      v.is_active &&
      v.availability !== "QUOTE_ONLY" &&
      calcPrice == null
    ) {
      issues.push("missing_price");
    }

    if (
      v.is_active &&
      calcPrice != null &&
      calcPrice > 0 &&
      pricing?.manufacturing_cost != null &&
      pricing.manufacturing_cost > 0 &&
      calcPrice < pricing.manufacturing_cost
    ) {
      issues.push("below_cost");
    }

    if (
      v.is_active &&
      calcPrice != null &&
      calcPrice > 0 &&
      calcPrice < lowPriceThreshold
    ) {
      issues.push("low_price");
    }

    if (
      !String(v.size_label ?? "").trim() ||
      !build ||
      (v.surface_option_id != null && !surf)
    ) {
      issues.push("incomplete_variant");
    }

    if (missingImageProducts.has(pid)) issues.push("missing_image");
    if (duplicateProductIds.has(pid)) issues.push("duplicate_design");

    if (v.is_active && calcPrice != null && calcPrice > 0 && surfCode) {
      if (!matPricesByGroup.has(groupKey)) matPricesByGroup.set(groupKey, []);
      matPricesByGroup.get(groupKey)!.push({
        variant_id: String(v.id),
        surface_code: surfCode,
        price: calcPrice,
      });
      if (surfCode === "PARTICLE_BOARD") stdByGroup.set(groupKey, calcPrice);
      if (surfCode === "RUBBERWOOD") premByGroup.set(groupKey, calcPrice);
    }

    interim.push({
      variant_id: String(v.id),
      product_id: pid,
      sku: String(p.sku),
      product_name: String(p.name),
      category: canonCat,
      product_active: Boolean(p.is_active),
      variant_code: String(v.variant_code),
      frame_material: v.frame_material === "SS" ? "SS" : "MS",
      build_level: buildLevel,
      build_label: String(build?.public_label ?? "Standard"),
      surface_code: surfCode,
      surface_label: surf ? String(surf.label) : null,
      size_code: sizeCode,
      size_label: String(v.size_label ?? "Standard"),
      price_override_ex_gst: pricing?.price_override_ex_gst ?? null,
      calculated_selling_price: calcPrice,
      manufacturing_cost: pricing?.manufacturing_cost ?? null,
      availability: (v.availability as VariantAvailability) || "MADE_TO_ORDER",
      status: v.status === "PUBLISHED" ? "PUBLISHED" : "DRAFT",
      is_active: Boolean(v.is_active),
      compare_standard_price: null,
      compare_premium_price: null,
      issues,
      groupKey,
    });
  }

  // Flag identical selling prices across distinct surface materials in the same group
  const identicalVariantIds = new Set<string>();
  for (const members of matPricesByGroup.values()) {
    if (members.length < 2) continue;
    const byPrice = new Map<string, typeof members>();
    for (const m of members) {
      const k = String(m.price);
      if (!byPrice.has(k)) byPrice.set(k, []);
      byPrice.get(k)!.push(m);
    }
    for (const dupes of byPrice.values()) {
      const uniqueSurfaces = new Set(dupes.map((d) => d.surface_code));
      if (uniqueSurfaces.size > 1) {
        for (const d of dupes) identicalVariantIds.add(d.variant_id);
      }
    }
  }

  const allRows: PricingManagerRow[] = interim.map((item) => {
    const issues = identicalVariantIds.has(item.variant_id)
      ? [...item.issues, "identical_material_price" as const]
      : item.issues;
    return {
      variant_id: item.variant_id,
      product_id: item.product_id,
      sku: item.sku,
      product_name: item.product_name,
      category: item.category,
      product_active: item.product_active,
      variant_code: item.variant_code,
      frame_material: item.frame_material,
      build_level: item.build_level,
      build_label: item.build_label,
      surface_code: item.surface_code,
      surface_label: item.surface_label,
      size_code: item.size_code,
      size_label: item.size_label,
      price_override_ex_gst: item.price_override_ex_gst,
      calculated_selling_price: item.calculated_selling_price,
      manufacturing_cost: item.manufacturing_cost,
      availability: item.availability,
      status: item.status,
      is_active: item.is_active,
      compare_standard_price: stdByGroup.get(item.groupKey) ?? null,
      compare_premium_price: premByGroup.get(item.groupKey) ?? null,
      issues,
    };
  });

  const counts = {
    totalVariants: allRows.length,
    missingPrice: allRows.filter((r) => r.issues.includes("missing_price")).length,
    zeroPrice: allRows.filter((r) => r.issues.includes("zero_price")).length,
    negativePrice: allRows.filter((r) => r.issues.includes("negative_price")).length,
    belowCost: allRows.filter((r) => r.issues.includes("below_cost")).length,
    lowPrice: allRows.filter((r) => r.issues.includes("low_price")).length,
    identicalMaterialPrice: allRows.filter((r) =>
      r.issues.includes("identical_material_price")
    ).length,
    incompleteVariant: allRows.filter((r) => r.issues.includes("incomplete_variant")).length,
    missingImage: allRows.filter((r) => r.issues.includes("missing_image")).length,
    duplicateDesign: allRows.filter((r) => r.issues.includes("duplicate_design")).length,
  };

  // Apply filters server-side
  const qLower = (filters.q ?? "").trim().toLowerCase();
  const catLower = (filters.category ?? "").trim().toLowerCase();
  const matUpper = (filters.material ?? "").trim().toUpperCase();
  const surfUpper = (filters.surface ?? "").trim().toUpperCase();
  const sizeUpper = (filters.size ?? "").trim().toUpperCase();
  const buildUpper = (filters.build ?? "").trim().toUpperCase();
  const issueFilter = (filters.issue ?? "").trim() as PricingIssueFilter;

  const filtered = allRows.filter((r) => {
    if (
      qLower &&
      !(
        r.sku.toLowerCase().includes(qLower) ||
        r.product_name.toLowerCase().includes(qLower) ||
        r.variant_code.toLowerCase().includes(qLower)
      )
    ) {
      return false;
    }
    if (catLower && r.category.toLowerCase() !== catLower) return false;
    if ((matUpper === "MS" || matUpper === "SS") && r.frame_material !== matUpper) {
      return false;
    }
    if (surfUpper && (r.surface_code ?? "").toUpperCase() !== surfUpper) return false;
    if (sizeUpper && r.size_code.toUpperCase() !== sizeUpper) return false;
    if (buildUpper && r.build_level.toUpperCase() !== buildUpper) return false;
    if (issueFilter && !r.issues.includes(issueFilter)) return false;
    return true;
  });

  const pageSize = Math.max(10, Math.min(200, Math.trunc(filters.pageSize ?? 50)));
  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.max(1, Math.min(totalPages, Math.trunc(filters.page ?? 1)));
  const rows = filters.exportAll
    ? filtered
    : filtered.slice((safePage - 1) * pageSize, safePage * pageSize);

  return {
    rows,
    totalMatching: filtered.length,
    page: safePage,
    pageSize,
    totalPages,
    counts,
    lowPriceThreshold,
    duplicateGroups,
    duplicateBuildGroups,
    filterOptions: {
      categories: [...catSet].sort(),
      surfaces: surfaces.map((s) => ({ code: String(s.code), label: String(s.label) })),
      sizes: [...sizeSet].sort((a, b) => a.localeCompare(b, undefined, { numeric: true })),
      builds: [
        { level: "ECONOMY", label: "Economy" },
        { level: "STANDARD", label: "Standard" },
        { level: "HEAVY_DUTY", label: "Heavy Duty" },
      ],
    },
    recentHistory: revisionsRes.error
      ? []
      : ((revisionsRes.data ?? []) as Array<{
          id: string;
          product_id: string | null;
          sku: string;
          actor_email: string;
          summary: string;
          created_at: string;
        }>),
  };
}
