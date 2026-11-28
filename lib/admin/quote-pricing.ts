export interface QuotePricingSummary {
  item_count: number;
  priced_count: number;
  subtotal: number;
  gst_amount: number;
  total_amount: number;
}

export interface QuotePricingLine {
  name: string;
  sku: string;
  configuration: string;
  size: string;
  quantity: number;
  unit_price: number | null;
  line_total: number | null;
  price_basis: "GST_INCLUSIVE" | "GST_EXCLUSIVE";
  gst_rate: number;
}

export interface QuotedOrderPricing {
  reference: string;
  subtotal: number;
  gst_amount: number;
  total_amount: number;
}
