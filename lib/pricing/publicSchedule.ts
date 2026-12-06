export interface PublicPriceBracket {
  min_qty: number;
  max_qty: number | null;
  unit_price: number;
  unit_gst_amount: number;
}

export interface PublicVariantPriceSchedule {
  variant_id: string;
  variant_code: string;
  availability: "IN_STOCK" | "MADE_TO_ORDER" | "QUOTE_ONLY" | "UNAVAILABLE";
  lead_time_days: number | null;
  price_basis: "GST_INCLUSIVE" | "GST_EXCLUSIVE" | null;
  gst_rate: number | null;
  moq_qty: number | null;
  below_moq_requires_quote: boolean;
  special_quote_qty: number | null;
  brackets: PublicPriceBracket[];
  revision: string;
  expires_at: number;
}

export interface EvaluatedPublicVariantPrice {
  variant_id: string;
  variant_code: string;
  quantity: number;
  unit_price: number | null;
  total_price: number | null;
  price_basis: "GST_INCLUSIVE" | "GST_EXCLUSIVE" | null;
  gst_rate: number | null;
  gst_amount: number | null;
  availability: "IN_STOCK" | "MADE_TO_ORDER" | "QUOTE_ONLY" | "UNAVAILABLE";
  lead_time_days: number | null;
  requires_quote: boolean;
  quote_reason: string | null;
}

export const SCHEDULE_TTL_MS = 5 * 60_000;

/**
 * Evaluates a server-generated public quantity-tier schedule locally for any
 * quantity 1..10,000 without backend requests. Returns null if expired or
 * if no bracket covers the requested quantity.
 */
export function evaluatePublicScheduleAtQuantity(
  schedule: PublicVariantPriceSchedule | null | undefined,
  rawQuantity: number,
  nowMs = Date.now()
): EvaluatedPublicVariantPrice | null {
  if (!schedule) return null;
  if (nowMs > schedule.expires_at) return null;

  const quantity = Math.max(1, Math.min(10_000, Math.trunc(rawQuantity || 1)));

  const quoteOnly = (reason: string): EvaluatedPublicVariantPrice => ({
    variant_id: schedule.variant_id,
    variant_code: schedule.variant_code,
    quantity,
    unit_price: null,
    total_price: null,
    price_basis: null,
    gst_rate: null,
    gst_amount: null,
    availability: schedule.availability,
    lead_time_days: schedule.lead_time_days,
    requires_quote: true,
    quote_reason: reason,
  });

  if (
    schedule.availability === "UNAVAILABLE" ||
    schedule.availability === "QUOTE_ONLY"
  ) {
    return quoteOnly(
      schedule.availability === "UNAVAILABLE"
        ? "UNAVAILABLE"
        : "CUSTOM_OR_QUOTE_ONLY"
    );
  }

  if (
    schedule.special_quote_qty != null &&
    quantity >= schedule.special_quote_qty
  ) {
    return quoteOnly("BULK_SPECIAL_QUOTE");
  }

  if (
    schedule.moq_qty != null &&
    quantity < schedule.moq_qty &&
    schedule.below_moq_requires_quote
  ) {
    return quoteOnly("BELOW_MOQ");
  }

  if (schedule.brackets.length === 0) {
    return quoteOnly("PRICING_NOT_CONFIGURED");
  }

  const bracket = schedule.brackets.find(
    (b) => quantity >= b.min_qty && (b.max_qty == null || quantity <= b.max_qty)
  );
  if (!bracket) return null;

  return {
    variant_id: schedule.variant_id,
    variant_code: schedule.variant_code,
    quantity,
    unit_price: bracket.unit_price,
    total_price: Math.round(bracket.unit_price * quantity * 100) / 100,
    price_basis: schedule.price_basis,
    gst_rate: schedule.gst_rate,
    gst_amount: Math.round(bracket.unit_gst_amount * quantity * 100) / 100,
    availability: schedule.availability,
    lead_time_days: schedule.lead_time_days,
    requires_quote: false,
    quote_reason: null,
  };
}

/**
 * Legacy config quantity bracket helper (1-3, 4-9, 10-49) matching
 * pricingCore.ts & typePricing.ts quantity discount boundaries.
 */
export function configQuantityBracketKey(quantity: number): "1_3" | "4_9" | "10_PLUS" {
  if (quantity >= 10) return "10_PLUS";
  if (quantity >= 4) return "4_9";
  return "1_3";
}
