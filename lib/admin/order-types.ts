import type { Stage } from "@/lib/tracking/types";

export const PAYMENT_METHODS = [
  "UPI",
  "BANK_TRANSFER",
  "CASH",
  "CHEQUE",
  "CARD",
  "OTHER",
] as const;

export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  UPI: "UPI",
  BANK_TRANSFER: "Bank Transfer (NEFT / IMPS / RTGS)",
  CASH: "Cash",
  CHEQUE: "Cheque / DD",
  CARD: "Card",
  OTHER: "Other",
};

export interface OrderLineItem {
  name: string;
  size: string;
  configuration: string;
  quantity: number;
  warranty_years?: number | null;
  warranty_text?: string | null;
}

export interface AdminOrderPayment {
  id: string;
  order_id: string;
  payment_date: string;
  amount: number;
  method: PaymentMethod;
  reference: string | null;
  note: string | null;
  recorded_by: string | null;
  created_at: string;
}

export interface AdminOrder {
  id: string;
  tracking_code: string;
  customer_name_full: string | null;
  customer_name_masked: string;
  customer_phone_full: string;
  phone_last_4: string;
  configured_items_json: unknown;
  total_amount: number;
  advance_paid: number;
  balance_due: number;
  current_stage: Stage;
  warranty_years: number | null;
  warranty_terms: string | null;
  warranty_expiry_date: string | null;
  delivered_on: string | null;
  notes_internal: string | null;
  archived: boolean;
  created_at: string;
}

export interface AdminOrderEvent {
  id: string;
  stage: Stage;
  at: string;
  note: string | null;
}

export interface AdminOrderPhoto {
  id: string;
  storage_path: string;
  caption: string | null;
  at: string;
  is_visible_to_customer: boolean;
  signed_url?: string | null;
}

export interface OrderActionResult {
  ok?: boolean;
  error?: string;
  message?: string;
  id?: string;
  stage?: Stage;
}
