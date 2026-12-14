import { evaluateVariantPricing } from "./variantPricingEngine";
import type {
  PrivateBulkRule,
  PrivatePricingProfile,
  PrivatePricingTier,
  PrivateVariantPricing,
  VariantAvailability,
} from "@/lib/variants/types";

export interface StartingPriceVariantInput {
  id: string;
  product_id: string;
  variant_code: string;
  availability: VariantAvailability;
  lead_time_days: number | null;
  size_code: string;
  surface_option_id?: string | null;
}

/**
 * Evaluates the lowest valid public unit price for a migrated product's
 * published variants at its effective minimum order quantity.
 * Returns null only when no published variant has a valid non-quote price.
 */
export function evaluateProductStartingPrice(params: {
  variants: StartingPriceVariantInput[];
  vpByVariantId: Map<string, PrivateVariantPricing>;
  profileMap: Map<string, PrivatePricingProfile>;
  bulkRule: PrivateBulkRule | null;
  tiers: PrivatePricingTier[];
  productMoqQty?: number | null;
}): number | null {
  const { variants, vpByVariantId, profileMap, bulkRule, tiers, productMoqQty } = params;

  const bulkMin = bulkRule && bulkRule.min_qty > 1 ? bulkRule.min_qty : 1;
  const prodMin = productMoqQty != null && productMoqQty > 1 ? productMoqQty : 1;
  const defaultQty = Math.max(bulkMin, prodMin);

  const evalList = (list: StartingPriceVariantInput[]): number | null => {
    let minPrice: number | null = null;
    for (const v of list) {
      const vp = vpByVariantId.get(v.id);
      if (!vp || vp.cost_source === "LEGACY_OVERRIDE") continue;

      const profile = vp.pricing_profile_id
        ? (profileMap.get(vp.pricing_profile_id) ?? null)
        : null;

      const variantTiers = tiers.filter(
        (t) => t.variant_id === v.id || t.variant_id == null
      );

      const res = evaluateVariantPricing({
        variantId: v.id,
        variantCode: v.variant_code,
        availability: v.availability,
        leadTimeDays: v.lead_time_days,
        sizeCode: v.size_code,
        quantity: defaultQty,
        pricing: vp,
        profile,
        bulkRule,
        tiers: variantTiers,
      });

      if (!res.requires_quote && res.unit_price != null && res.unit_price > 0) {
        minPrice = minPrice == null ? res.unit_price : Math.min(minPrice, res.unit_price);
      }
    }
    return minPrice;
  };

  // Exclude generic Default/STD surface variants whenever actual material-specific
  // variants exist for this product (matching VariantConfigurator's selectable flow).
  const materialSpecific = variants.filter((v) => v.surface_option_id != null);
  if (materialSpecific.length > 0) {
    return evalList(materialSpecific);
  }

  return evalList(variants);
}
