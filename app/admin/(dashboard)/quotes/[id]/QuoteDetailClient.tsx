"use client";

import { startTransition, useActionState } from "react";
import Link from "next/link";
import type { QuotePricingSummary } from "@/lib/admin/quote-pricing";
import { formatINRExact } from "@/lib/format";
import { FileDown, ArrowRight, Loader2, Save } from "lucide-react";
import {
  convertQuoteToOrderAction,
  negotiateQuoteItemAction,
  updateQuoteAction,
  type QuoteAdminActionState,
} from "./actions";

const initialState: QuoteAdminActionState = {};

export default function QuoteDetailClient({
  quote,
  items,
  totals,
  suggestedWarrantyYears,
  suggestedWarrantyTerms,
  warrantySummaryHint,
}: {
  quote: {
    id: string;
    reference: string;
    customer_name: string | null;
    phone: string | null;
    email: string | null;
    company: string | null;
    city: string | null;
    delivery_notes: string | null;
    lead_source: string;
    status: string;
    price_basis: string | null;
    gst_rate: number | null;
    valid_until: string;
    notes_internal: string | null;
    converted_order_id: string | null;
    created_at: string;
  };
  items: Array<{
    id: string;
    sku: string;
    product_name: string;
    public_snapshot_json: Record<string, unknown>;
    quantity: number;
    unit_price: number | null;
    negotiated_unit_price: number | null;
    line_total: number | null;
    price_basis: string | null;
    gst_rate: number | null;
    requires_quote: boolean;
  }>;
  totals: QuotePricingSummary;
  suggestedWarrantyYears?: number | null;
  suggestedWarrantyTerms?: string | null;
  warrantySummaryHint?: string;
}) {
  const [updateState, updateAction, updating] = useActionState(
    updateQuoteAction,
    initialState
  );
  const [negState, negAction, negotiating] = useActionState(
    negotiateQuoteItemAction,
    initialState
  );
  const [convState, convAction, converting] = useActionState(
    convertQuoteToOrderAction,
    initialState
  );

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-xl border border-neutral-200 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-widest text-neutral-500">
            {quote.lead_source} · {new Date(quote.created_at).toLocaleString("en-IN")}
          </p>
          <h1 className="text-2xl font-black text-[#111111] font-mono mt-1">
            {quote.reference}
          </h1>
          <p className="text-xs text-neutral-600 mt-1">
            {quote.customer_name || "Name missing"} · {quote.phone || "Mobile number missing"}
            {quote.city ? ` · ${quote.city}` : ""}
          </p>
          {quote.delivery_notes && (
            <p className="text-xs text-neutral-500 mt-1">
              Delivery Note: {quote.delivery_notes}
            </p>
          )}
        </div>

        <div className="flex flex-wrap gap-2">
          <a
            href={`/api/admin/quotes/${quote.id}/pdf`}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-neutral-300 bg-white text-xs font-bold text-neutral-800 hover:bg-neutral-50"
          >
            <FileDown className="w-4 h-4" />
            Download PDF
          </a>

          {quote.converted_order_id && (
            <Link
              href={`/admin/orders/${quote.converted_order_id}`}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-600 text-white text-xs font-bold"
            >
              View Order <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          )}
        </div>
      </div>

      {!quote.converted_order_id && (
        <form
          action={convAction}
          onSubmit={(event) => {
            event.preventDefault();
            const data = new FormData(event.currentTarget);
            startTransition(() => convAction(data));
          }}
          className="space-y-3 rounded-xl border border-neutral-200 bg-white p-4 sm:p-5"
        >
          <input type="hidden" name="quote_id" value={quote.id} />
          <h2 className="text-sm font-bold text-neutral-950">Convert to Order</h2>
          <p className="text-sm text-neutral-600">Use the customer’s actual contact details. They’ll use the last four digits of this number to track the order.</p>
          <div className="grid items-end gap-3 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_11rem_auto]">
            <label className="text-sm font-medium">
              Customer name
              <input name="customer_name" autoComplete="name" required minLength={2} maxLength={160}
                defaultValue={quote.customer_name ?? ""} className="mt-1 block w-full rounded-lg border border-neutral-300 px-3 py-2" />
            </label>
            <label className="text-sm font-medium">
              Customer mobile number
              <input name="customer_phone" type="tel" autoComplete="tel" required maxLength={32}
                defaultValue={quote.phone ?? ""} className="mt-1 block w-full rounded-lg border border-neutral-300 px-3 py-2" />
            </label>
            <label className="text-sm font-medium">
              Warranty override (years)
              <input name="warranty_years" type="number" min={0} max={50} step={1}
                defaultValue={suggestedWarrantyYears ?? ""} placeholder="Per-item"
                className="mt-1 block w-full rounded-lg border border-neutral-300 px-3 py-2" />
            </label>
            <button type="submit" disabled={converting}
              className="inline-flex min-h-10 items-center justify-center gap-2 rounded-lg bg-neutral-900 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">
              {converting && <Loader2 className="size-4 animate-spin" />}
              {converting ? "Converting…" : "Convert to Order"}
            </button>
          </div>
          {warrantySummaryHint && (
            <p className="text-xs text-neutral-600">{warrantySummaryHint}</p>
          )}
          <label className="block text-xs font-medium text-neutral-600">
            Warranty terms override (optional — defaults from product/material settings)
            <input name="warranty_terms" maxLength={800} defaultValue={suggestedWarrantyTerms ?? ""}
              placeholder="Resolved automatically from quoted product & material if left blank"
              className="mt-1 block w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm text-neutral-900" />
          </label>
          {convState.error && <p role="alert" className="text-sm text-red-700">{convState.error}</p>}
        </form>
      )}

      {/* Line Items & Authorized Selling-Price Negotiation */}
      <div className="bg-white rounded-xl border border-neutral-200 p-5 space-y-4">
        <h2 className="text-sm font-bold text-[#111111]">
          Quotation Items &amp; Price Negotiation
        </h2>
        {negState.error && <p className="text-xs text-red-600">{negState.error}</p>}
        {negState.message && (
          <p className="text-xs text-emerald-700 font-semibold">{negState.message}</p>
        )}

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-neutral-200 text-neutral-500 uppercase text-[10px]">
                <th className="py-2 pr-3">Product</th>
                <th className="py-2 pr-3">Configuration</th>
                <th className="py-2 pr-3">Qty</th>
                <th className="py-2 pr-3">System Price</th>
                <th className="py-2 pr-3">Negotiated Unit (₹)</th>
                <th className="py-2">Line Total</th>
              </tr>
            </thead>
            <tbody>
              {items.map((item) => {
                const snap = item.public_snapshot_json;
                const configText = [
                  snap.frame_material,
                  snap.build_category,
                  snap.surface,
                  snap.size,
                ]
                  .filter(Boolean)
                  .join(" · ");
                const hasTaxBasis = item.price_basis === "GST_INCLUSIVE" || item.price_basis === "GST_EXCLUSIVE";
                const gstRate = item.gst_rate ?? quote.gst_rate ?? 18;
                return (
                  <tr key={item.id} className="border-b border-neutral-100">
                    <td className="py-2.5 pr-3 font-bold">
                      {item.product_name} ({item.sku})
                    </td>
                    <td className="py-2.5 pr-3 text-neutral-600">{configText}</td>
                    <td className="py-2.5 pr-3 font-bold">{item.quantity}</td>
                    <td className="py-2.5 pr-3">
                      {item.unit_price != null ? formatINRExact(item.unit_price) : "Quote"}
                    </td>
                    <td className="py-2.5 pr-3">
                      {quote.converted_order_id ? (
                        item.negotiated_unit_price != null ? formatINRExact(item.negotiated_unit_price) : "—"
                      ) : (
                        <form action={negAction} className="space-y-1">
                          <input type="hidden" name="quote_id" value={quote.id} />
                          <input type="hidden" name="item_id" value={item.id} />
                          <div className="flex items-center gap-1.5">
                            <input name="negotiated_unit_price" type="number" min="0" max="10000000" step="0.01" required
                              aria-label={`Negotiated unit price for ${item.product_name}`}
                              defaultValue={item.negotiated_unit_price ?? item.unit_price ?? ""}
                              className="w-28 rounded border border-neutral-300 px-2 py-1 text-sm" />
                            <button type="submit" disabled={negotiating} className="rounded bg-neutral-900 p-1.5 text-white disabled:opacity-50"
                              aria-label={`Save negotiated price for ${item.product_name}`}>
                              <Save className="size-4" />
                            </button>
                          </div>
                          {hasTaxBasis ? (
                            <p className="text-neutral-600">{item.price_basis === "GST_INCLUSIVE" ? "Incl." : "Excl."} {gstRate}% GST</p>
                          ) : (
                            <select name="price_basis" aria-label={`GST treatment for ${item.product_name}`}
                              defaultValue={quote.price_basis === "GST_INCLUSIVE" ? "GST_INCLUSIVE" : "GST_EXCLUSIVE"}
                              className="rounded border border-neutral-300 px-1 py-1 text-xs">
                              <option value="GST_EXCLUSIVE">Excl. {gstRate}% GST</option>
                              <option value="GST_INCLUSIVE">Incl. {gstRate}% GST</option>
                            </select>
                          )}
                        </form>
                      )}
                    </td>
                    <td className="py-2.5 font-bold">
                      {item.line_total != null ? formatINRExact(item.line_total) : "Quote"}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <dl className="ml-auto grid max-w-xs grid-cols-2 gap-x-3 gap-y-1 border-t border-neutral-200 pt-3 text-sm tabular-nums">
          <dt>Subtotal before GST</dt><dd className="text-right">{formatINRExact(totals.subtotal)}</dd>
          <dt>GST</dt><dd className="text-right">{formatINRExact(totals.gst_amount)}</dd>
          <dt className="font-semibold">Total including GST</dt><dd className="text-right font-semibold">{formatINRExact(totals.total_amount)}</dd>
        </dl>
        {totals.priced_count < totals.item_count && (
          <p className="text-right text-sm text-neutral-600">Confirm a price for every item before converting.</p>
        )}
      </div>

      {/* Status, Validity & Internal Notes */}
      <form
        action={updateAction}
        className="bg-white rounded-xl border border-neutral-200 p-5 space-y-4"
      >
        <input type="hidden" name="id" value={quote.id} />
        <h2 className="text-sm font-bold text-[#111111]">
          Follow-up Status &amp; Internal Notes
        </h2>

        {updateState.error && <p className="text-xs text-red-600">{updateState.error}</p>}
        {updateState.message && (
          <p className="text-xs text-emerald-700 font-semibold">{updateState.message}</p>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
          <div>
            <label className="block font-bold text-neutral-700 mb-1">Status</label>
            <select
              name="status"
              defaultValue={quote.status}
              className="w-full px-3 py-2 rounded-lg border border-neutral-300 bg-white"
            >
              <option value="NEW_ENQUIRY">New Enquiry</option>
              <option value="QUOTATION_SENT">Quotation Sent</option>
              <option value="NEGOTIATION">Negotiation</option>
              <option value="CONFIRMED">Confirmed</option>
              <option value="EXPIRED">Expired</option>
              <option value="CLOSED">Closed</option>
            </select>
          </div>
          <div>
            <label className="block font-bold text-neutral-700 mb-1">
              Valid Until
            </label>
            <input
              name="valid_until"
              type="date"
              defaultValue={quote.valid_until}
              required
              className="w-full px-3 py-2 rounded-lg border border-neutral-300"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block font-bold text-neutral-700 mb-1">
              Internal Notes
            </label>
            <textarea
              name="notes_internal"
              rows={3}
              defaultValue={quote.notes_internal ?? ""}
              className="w-full px-3 py-2 rounded-lg border border-neutral-300"
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={updating}
          className="px-4 py-2 rounded-lg bg-[#111111] text-white text-xs font-bold hover:bg-neutral-800 disabled:opacity-50"
        >
          Save Changes
        </button>
      </form>
    </div>
  );
}
