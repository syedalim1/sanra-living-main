import "server-only";
import { unstable_cache } from "next/cache";
import { supabaseServer } from "@/lib/supabase/server";
import { calculateTypePrice } from "./typePricing";
import { evaluateProductStartingPrice } from "./fromPriceHelper";
import type {
  CostSource,
  PrivateBulkRule,
  PrivatePricingProfile,
  PrivatePricingTier,
  PrivateVariantPricing,
  VariantAvailability,
} from "@/lib/variants/types";

interface RawProductData {
  id: string;
  product_type: string;
  allowed_top_categories: string[] | unknown;
}

interface RawPricingRule {
  product_id: string;
  base_pipe_weight_18g_kg: number | string | null;
  top_area_sqft: number | string | null;
  consumables_cost: number | string | null;
  labor_cost: number | string | null;
  overhead_pct: number | string | null;
  retail_margin_pct: number | string | null;
  direct_price: number | string | null;
  granite_top_price: number | string | null;
  wood_top_price: number | string | null;
}

function positiveNumberOrNull(value: number | string | null | undefined): number | null {
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
}

const TOP_CATEGORY_PRODUCT_TYPES = new Set(["TABLE", "CHAIR_TABLE_SET"]);

function allowedTopTabs(product: RawProductData): string[] {
  const raw = Array.isArray(product.allowed_top_categories)
    ? (product.allowed_top_categories as string[])
    : [];
  const allowed = [
    ...new Set(
      raw
        .map((code) => (code === "GRANITE" ? "STONE" : code))
        .filter((code) => code === "WOOD" || code === "STONE")
    ),
  ];

  // The public configurator shows both top families when none are restricted.
  return allowed.length > 0 ? allowed : ["WOOD", "STONE"];
}

function simplePriceFor(
  rule: RawPricingRule,
  product: RawProductData
): number | null {
  const direct = positiveNumberOrNull(rule.direct_price);

  // Non-table products use direct_price only; top overrides never apply.
  if (!TOP_CATEGORY_PRODUCT_TYPES.has(product.product_type)) {
    return direct;
  }

  // Mirror priceOverrideFor(): a top-specific price wins for that top,
  // otherwise direct_price is the fallback. Only allowed tops count.
  const prices: number[] = [];
  for (const tab of allowedTopTabs(product)) {
    const specific =
      tab === "STONE"
        ? positiveNumberOrNull(rule.granite_top_price)
        : positiveNumberOrNull(rule.wood_top_price);
    const price = specific ?? direct;
    if (price !== null) prices.push(price);
  }

  return prices.length > 0 ? Math.min(...prices) : null;
}

interface RawMaterialRate {
  material_code: string;
  category: string;
  cost_per_unit: number | string | null;
}

const CORE_TOP_MATERIALS = new Set([
  "WOOD_RUBBER_18",
  "BWR_PLY_MICA",
  "GRANITE_JET_BLACK",
  "GRANITE_GALAXY",
  "GRANITE_TAN_BROWN",
]);

/**
 * Helper to round final price UP to clean retail price ending in 99.
 * Example: 3142 becomes 3199; 3199 remains 3199; 3200 becomes 3299.
 */
function roundUpToClean99(val: number): number {
  if (val <= 99) return 99;
  return Math.ceil((val - 99) / 100) * 100 + 99;
}

async function fetchAllProductsMinimal() {
  const pageSize = 1000;
  const all: RawProductData[] = [];
  for (let from = 0; ; from += pageSize) {
    const { data, error } = await supabaseServer
      .from("products")
      .select("id, product_type, allowed_top_categories")
      .range(from, from + pageSize - 1);
    if (error) return { data: [] as RawProductData[], error };
    const rows = (data ?? []) as RawProductData[];
    all.push(...rows);
    if (rows.length < pageSize) return { data: all, error: null };
  }
}

async function fetchAllPublishedVariants() {
  const pageSize = 1000;
  type Row = {
    id: string;
    product_id: string;
    variant_code: string;
    availability: string;
    lead_time_days: number | null;
    size_code: string;
    surface_option_id: string | null;
  };
  const all: Row[] = [];
  for (let from = 0; ; from += pageSize) {
    const { data, error } = await supabaseServer
      .from("product_variants")
      .select("id, product_id, variant_code, availability, lead_time_days, size_code, surface_option_id")
      .eq("is_active", true)
      .eq("status", "PUBLISHED")
      .range(from, from + pageSize - 1);
    if (error) return { data: [] as Row[], error };
    const rows = (data ?? []) as Row[];
    all.push(...rows);
    if (rows.length < pageSize) return { data: all, error: null };
  }
}

async function fetchAllVariantPricingPrivate() {
  const pageSize = 1000;
  type Row = {
    variant_id: string;
    manufacturing_cost: number | string | null;
    cost_source: string;
    cost_effective_from: string | null;
    pricing_profile_id: string | null;
    price_override_ex_gst: number | string | null;
    price_override_inc_gst: number | string | null;
    min_selling_price: number | string | null;
    internal_notes: string | null;
    updated_by: string | null;
    updated_at: string;
  };
  const all: Row[] = [];
  for (let from = 0; ; from += pageSize) {
    const { data, error } = await supabaseServer
      .from("variant_pricing_private")
      .select(
        "variant_id, manufacturing_cost, cost_source, cost_effective_from, pricing_profile_id, price_override_ex_gst, price_override_inc_gst, min_selling_price, internal_notes, updated_by, updated_at"
      )
      .range(from, from + pageSize - 1);
    if (error) return { data: [] as Row[], error };
    const rows = (data ?? []) as Row[];
    all.push(...rows);
    if (rows.length < pageSize) return { data: all, error: null };
  }
}

/**
 * Internal calculation of from_price for all products.
 * Never leaks intermediate factors (pipe weight, labor, overhead, margin, rates).
 * Returns a map of productId -> from_price (or null if rates/rules are missing).
 */
async function computeAllFromPricesInternal(): Promise<Record<string, number | null>> {
  // 1. Fetch all required pricing datasets in parallel (no N+1 waterfalls).
  // Paginate large tables (>1000 rows) so PostgREST default limits never truncate variants/prices.
  const [
    productsRes,
    rulesRes,
    materialsRes,
    globalRowsRes,
    optionPriceRowsRes,
    publishedVariantsRes,
    vpRowsRes,
    profilesRes,
    bulkRulesRes,
    tiersRes,
  ] = await Promise.all([
    fetchAllProductsMinimal(),
    supabaseServer
      .from("product_pricing_rules")
      .select(
        "product_id, base_pipe_weight_18g_kg, top_area_sqft, consumables_cost, labor_cost, overhead_pct, retail_margin_pct, direct_price, granite_top_price, wood_top_price"
      ),
    supabaseServer
      .from("material_rates")
      .select("material_code, category, cost_per_unit"),
    supabaseServer
      .from("pricing_globals")
      .select("key, numeric_value"),
    supabaseServer
      .from("option_pricing")
      .select("option_code, metal_cost_multiplier, flat_addon"),
    fetchAllPublishedVariants(),
    fetchAllVariantPricingPrivate(),
    supabaseServer
      .from("pricing_profiles")
      .select(
        "id, code, name, channel, margin_type, default_margin_pct, min_margin_pct, rounding_rule, gst_rate, gst_mode, is_active"
      )
      .eq("is_active", true),
    supabaseServer
      .from("bulk_rules")
      .select(
        "id, product_type, min_qty, below_min_action, below_min_value, special_quote_qty, special_quote_action, scope, is_active"
      )
      .eq("is_active", true),
    supabaseServer
      .from("pricing_tiers")
      .select("id, scope, product_type, product_id, variant_id, min_qty, max_qty, model, value, priority, is_active")
      .eq("is_active", true),
  ]);

  if (productsRes.error) {
    console.error("[fromPrice] products query failed:", productsRes.error.message);
    throw new Error(`fromPrice products query failed: ${productsRes.error.message}`);
  }
  if (publishedVariantsRes.error) {
    console.error("[fromPrice] product_variants query failed:", publishedVariantsRes.error.message);
    throw new Error(`fromPrice product_variants query failed: ${publishedVariantsRes.error.message}`);
  }
  if (vpRowsRes.error) {
    console.error("[fromPrice] variant_pricing_private query failed:", vpRowsRes.error.message);
    throw new Error(`fromPrice variant_pricing_private query failed: ${vpRowsRes.error.message}`);
  }
  if (profilesRes.error || bulkRulesRes.error) {
    const msg = profilesRes.error?.message || bulkRulesRes.error?.message || "Pricing rule lookup failed";
    console.error("[fromPrice] pricing metadata query failed:", msg);
    throw new Error(`fromPrice metadata query failed: ${msg}`);
  }

  const products = productsRes.data ?? [];
  const rules = rulesRes.data ?? [];
  const materials = materialsRes.data ?? [];

  if (products.length === 0) {
    return {};
  }

    const globals = new Map<string, number>();
    for (const row of globalRowsRes.data ?? []) {
      globals.set(row.key, Number(row.numeric_value));
    }

    const optionPriceMap = new Map<
      string,
      { multiplier: number; flat: number }
    >();
    for (const row of optionPriceRowsRes.data ?? []) {
      optionPriceMap.set(row.option_code, {
        multiplier: Number(row.metal_cost_multiplier),
        flat: Number(row.flat_addon),
      });
    }

    const optionMultiplier = (code: string, fallback = 1): number => {
      const value = optionPriceMap.get(code)?.multiplier;
      return value != null && Number.isFinite(value) && value > 0 ? value : fallback;
    };

    const optionFlat = (code: string): number => {
      const value = optionPriceMap.get(code)?.flat;
      return value != null && Number.isFinite(value) ? value : 0;
    };

    const rulesMap = new Map<string, RawPricingRule>();
    for (const r of rules) {
      rulesMap.set(r.product_id, r);
    }

    const materialMap = new Map<string, number>();
    for (const m of materials as RawMaterialRate[]) {
      materialMap.set(m.material_code, Number(m.cost_per_unit));
    }

    // Identify MS_CR rate. A missing rate only blocks formula-priced products;
    // products with direct_price overrides (handled above) still get a price.
    const msCrRateObj = materials.find((m) => m.material_code === "MS_CR");
    const rawMsCrRate = msCrRateObj ? Number(msCrRateObj.cost_per_unit) : NaN;
    const msCrRate =
      Number.isFinite(rawMsCrRate) && rawMsCrRate > 0 ? rawMsCrRate : null;

    const qtyDiscount4 = globals.get("QTY_DISCOUNT_4_9_PCT") ?? 5;
    const qtyDiscount10 = globals.get("QTY_DISCOUNT_10_PLUS_PCT") ?? 12;
    const ssWeightFactor = globals.get("SS_WEIGHT_FACTOR") ?? 1.05;
    const powderCoatingCost = globals.get("POWDER_COATING_COST") ?? 350;
    const ssPolishingCost = globals.get("SS_POLISHING_COST") ?? 500;

    const results: Record<string, number | null> = {};

    // Prefer migrated published product_variants when present (non-LEGACY_OVERRIDE),
    // evaluated in memory from batch-fetched pricing data.
    const publishedVariants = publishedVariantsRes.data ?? [];
    const migratedProductIds = new Set<string>();
    if (publishedVariants.length > 0) {
      const vpRows = vpRowsRes.data;

      const productById = new Map((products as RawProductData[]).map((p) => [p.id, p]));
      const profileMap = new Map<string, PrivatePricingProfile>(
        (profilesRes.data ?? []).map((p) => [
          p.id as string,
          {
            id: p.id as string,
            code: p.code as string,
            name: p.name as string,
            channel: p.channel,
            margin_type: p.margin_type,
            default_margin_pct: p.default_margin_pct != null ? Number(p.default_margin_pct) : null,
            min_margin_pct: p.min_margin_pct != null ? Number(p.min_margin_pct) : null,
            rounding_rule: p.rounding_rule,
            gst_rate: Number(p.gst_rate),
            gst_mode: p.gst_mode,
            is_active: Boolean(p.is_active),
          },
        ])
      );
      const bulkByType = new Map<string, PrivateBulkRule>(
        (bulkRulesRes.data ?? []).map((b) => [
          b.product_type as string,
          {
            id: b.id as string,
            product_type: b.product_type as string,
            min_qty: Number(b.min_qty),
            below_min_action: b.below_min_action,
            below_min_value: b.below_min_value != null ? Number(b.below_min_value) : null,
            special_quote_qty: b.special_quote_qty != null ? Number(b.special_quote_qty) : null,
            special_quote_action: b.special_quote_action,
            scope: b.scope,
            is_active: Boolean(b.is_active),
          },
        ])
      );
      const allTiers: PrivatePricingTier[] = (tiersRes.data ?? []).map((row) => ({
        id: row.id as string,
        scope: row.scope,
        product_type: row.product_type ?? null,
        product_id: row.product_id ?? null,
        variant_id: row.variant_id ?? null,
        min_qty: Number(row.min_qty),
        max_qty: row.max_qty != null ? Number(row.max_qty) : null,
        model: row.model,
        value: row.value != null ? Number(row.value) : null,
        priority: Number(row.priority ?? 100),
        is_active: Boolean(row.is_active),
      }));
      const vpByVariantId = new Map<string, PrivateVariantPricing>();
      for (const r of vpRows ?? []) {
        vpByVariantId.set(r.variant_id as string, {
          variant_id: r.variant_id as string,
          manufacturing_cost: r.manufacturing_cost != null ? Number(r.manufacturing_cost) : null,
          cost_source: (r.cost_source ?? "UNSET") as CostSource,
          cost_effective_from: r.cost_effective_from ?? null,
          pricing_profile_id: r.pricing_profile_id ?? null,
          price_override_ex_gst: r.price_override_ex_gst != null ? Number(r.price_override_ex_gst) : null,
          price_override_inc_gst: r.price_override_inc_gst != null ? Number(r.price_override_inc_gst) : null,
          min_selling_price: r.min_selling_price != null ? Number(r.min_selling_price) : null,
          internal_notes: r.internal_notes ?? null,
          updated_by: r.updated_by ?? null,
          updated_at: r.updated_at as string,
        });
      }

      const variantsByProduct = new Map<string, typeof publishedVariants>();
      for (const v of publishedVariants) {
        const pid = v.product_id as string;
        const vp = vpByVariantId.get(v.id as string);
        if (!vp || vp.cost_source === "LEGACY_OVERRIDE") continue;
        migratedProductIds.add(pid);
        const arr = variantsByProduct.get(pid) ?? [];
        arr.push(v);
        variantsByProduct.set(pid, arr);
      }

      for (const [pid, prodVariants] of variantsByProduct.entries()) {
        const prod = productById.get(pid);
        const bulkRule = prod?.product_type ? bulkByType.get(prod.product_type) ?? null : null;
        const productTiers = allTiers.filter(
          (t) =>
            t.product_id === pid ||
            (prod?.product_type && t.product_type === prod.product_type) ||
            prodVariants.some((pv) => pv.id === t.variant_id)
        );

        results[pid] = evaluateProductStartingPrice({
          variants: prodVariants.map((v) => ({
            id: v.id as string,
            product_id: pid,
            variant_code: v.variant_code as string,
            availability: v.availability as VariantAvailability,
            lead_time_days: v.lead_time_days != null ? Number(v.lead_time_days) : null,
            size_code: v.size_code as string,
            surface_option_id: (v as { surface_option_id?: string | null }).surface_option_id ?? null,
          })),
          vpByVariantId,
          profileMap,
          bulkRule,
          tiers: productTiers,
        });
      }
    }

    for (const p of products as RawProductData[]) {
      if (migratedProductIds.has(p.id)) {
        continue;
      }
      const rule = rulesMap.get(p.id);
      if (!rule) {
        results[p.id] = null;
        continue;
      }

      const simplePrice = simplePriceFor(rule, p);
      if (simplePrice !== null) {
        results[p.id] = simplePrice;
        continue;
      }

      const baseWeight = Number(rule.base_pipe_weight_18g_kg);
      const topArea = Number(rule.top_area_sqft);
      const consumables = Number(rule.consumables_cost);
      const labor = Number(rule.labor_cost);
      const overheadPct = Number(rule.overhead_pct);
      const retailMarginPct = Number(rule.retail_margin_pct);

      if (
        isNaN(baseWeight) ||
        isNaN(topArea) ||
        isNaN(consumables) ||
        isNaN(labor) ||
        isNaN(overheadPct) ||
        isNaN(retailMarginPct)
      ) {
        results[p.id] = null;
        continue;
      }

      if (p.product_type === "CHAIR") {
        if (msCrRate === null) {
          results[p.id] = null;
          continue;
        }
        const cheapestRexineFlat = Math.min(
          ...[ 
            optionFlat("REXINE_BLACK"),
            optionFlat("REXINE_TAN"),
            optionFlat("REXINE_CHERRY"),
          ]
        );
        const cheapestFrameFlat = Math.min(
          optionFlat("MATTE_BLACK"),
          optionFlat("GREY")
        );

        const price = calculateTypePrice({
          baseWeight,
          metalRate: msCrRate,
          seatArea: topArea,
          seatRate: 0,
          frameFinishingCost: powderCoatingCost,
          flatAddons: cheapestRexineFlat + cheapestFrameFlat,
          consumables,
          labor,
          overheadPct,
          retailMarginPct,
          quantity: 1,
          qtyDiscount4to9Pct: qtyDiscount4,
          qtyDiscount10PlusPct: qtyDiscount10,
          ssWeightFactor,
        });
        results[p.id] = price.unit_price;
        continue;
      }

      if (p.product_type === "STAND") {
        if (msCrRate === null) {
          results[p.id] = null;
          continue;
        }
        const price = calculateTypePrice({
          baseWeight,
          metalRate: msCrRate,
          frameFinishingCost: powderCoatingCost,
          flatAddons: Math.min(optionFlat("BASE_BUSH"), optionFlat("BASE_CASTOR")),
          consumables,
          labor,
          overheadPct,
          retailMarginPct,
          quantity: 1,
          qtyDiscount4to9Pct: qtyDiscount4,
          qtyDiscount10PlusPct: qtyDiscount10,
          ssWeightFactor,
        });
        results[p.id] = price.unit_price;
        continue;
      }

      if (p.product_type === "RACK") {
        if (msCrRate === null) {
          results[p.id] = null;
          continue;
        }
        const price = calculateTypePrice({
          baseWeight,
          metalRate: msCrRate,
          metalMultiplier: optionMultiplier("R4"),
          seatArea: topArea,
          seatRate: 0,
          frameFinishingCost: powderCoatingCost,
          flatAddons: Math.min(
            optionFlat("RF_BLACK"),
            optionFlat("RF_GOLD_PAINT"),
            optionFlat("RF_GOLD_PVD")
          ),
          consumables,
          labor,
          overheadPct,
          retailMarginPct,
          quantity: 1,
          qtyDiscount4to9Pct: qtyDiscount4,
          qtyDiscount10PlusPct: qtyDiscount10,
          ssWeightFactor,
        });
        results[p.id] = price.unit_price;
        continue;
      }

      if (p.product_type === "SS_UNIT") {
        const ssRate = materialMap.get("SS_202");
        if (!ssRate || !Number.isFinite(ssRate) || ssRate <= 0) {
          results[p.id] = null;
          continue;
        }

        const price = calculateTypePrice({
          baseWeight,
          metalRate: ssRate,
          isSS: true,
          metalMultiplier: optionMultiplier("TH_18G"),
          frameFinishingCost: ssPolishingCost,
          flatAddons: Math.min(
            optionFlat("SSF_HAIRLINE"),
            optionFlat("SSF_MIRROR")
          ),
          ssWeightFactor,
          consumables,
          labor,
          overheadPct,
          retailMarginPct,
          quantity: 1,
          qtyDiscount4to9Pct: qtyDiscount4,
          qtyDiscount10PlusPct: qtyDiscount10,
        });
        results[p.id] = price.unit_price;
        continue;
      }

      if (msCrRate === null) {
        results[p.id] = null;
        continue;
      }

      // Frame cost = metal weight x MS rate + powder-coating finishing cost
      const metalCost = baseWeight * msCrRate + powderCoatingCost;

      // Determine cheapest allowed top material rate
      let allowedCats: string[] = [];
      if (Array.isArray(p.allowed_top_categories)) {
        allowedCats = (p.allowed_top_categories as string[])
          .map((code) => (code === "GRANITE" ? "STONE" : code))
          .filter((code) => code !== "METAL");
      }

      let cheapestTopRate = 0;
      const allowsFrameOnly =
        allowedCats.includes("NONE") ||
        allowedCats.includes("FRAME_ONLY") ||
        allowedCats.length === 0 ||
        topArea === 0;

      if (!allowsFrameOnly) {
        // Find materials whose category is in allowedCats
        const matchingTops = (materials as RawMaterialRate[]).filter(
          (m) =>
            allowedCats.includes(m.category) &&
            CORE_TOP_MATERIALS.has(m.material_code) &&
            m.cost_per_unit !== null &&
            Number(m.cost_per_unit) > 0
        );

        if (matchingTops.length > 0) {
          cheapestTopRate = Math.min(...matchingTops.map((m) => Number(m.cost_per_unit)));
        } else {
          // If top category specified but no rates found, cannot safely compute
          results[p.id] = null;
          continue;
        }
      }

      // top_cost = top_area_sqft x the cheapest allowed top material's cost_per_unit
      const topCost = allowsFrameOnly ? 0 : topArea * cheapestTopRate;

      // subtotal = metal_cost + top_cost + consumables_cost + labor_cost
      const subtotal = metalCost + topCost + consumables + labor;

      // with_overhead = subtotal x (1 + overhead_pct/100)
      const withOverhead = subtotal * (1 + overheadPct / 100);

      // final = with_overhead x (1 + retail_margin_pct/100)
      const finalRaw = withOverhead * (1 + retailMarginPct / 100);

      if (isNaN(finalRaw) || finalRaw <= 0) {
        results[p.id] = null;
      } else {
        results[p.id] = roundUpToClean99(finalRaw);
      }
    }

    return results;
}

/**
 * Cached from-price provider (revalidates every 5 minutes / 300 seconds).
 * Ensures DB is not hit on every user visit.
 */
export const getCachedFromPrices = unstable_cache(
  async () => {
    return await computeAllFromPricesInternal();
  },
  ["sanra-products-from-prices-v4"],
  { revalidate: 300, tags: ["sanra-from-prices", "sanra-public-catalog"] }
);

/**
 * Public accessor returning ONLY a single number (from_price in rupees) or null.
 * Strictly guarantees no sensitive cost fields ever leak.
 */
export async function getFromPriceForProduct(productId: string): Promise<number | null> {
  const priceMap = await getCachedFromPrices();
  return priceMap[productId] ?? null;
}
