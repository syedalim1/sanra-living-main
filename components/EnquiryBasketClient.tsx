"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import {
  Trash2,
  MessageSquare,
  FileDown,
  ArrowRight,
  Loader2,
  AlertCircle,
  CheckCircle2,
  Send,
} from "lucide-react";
import {
  readEnquiryBasket,
  writeEnquiryBasket,
  type EnquiryBasketItem,
} from "@/lib/enquiryBasket";
import WatermarkedImage from "@/components/WatermarkedImage";
import { formatQualityOptionLabel } from "@/lib/materialDisplay";
import { captureAttribution, trackEvent } from "@/lib/analytics";

interface SiblingVariantOption {
  id: string;
  variant_code: string;
  frame_material: string;
  build_category: string;
  surface: string | null;
  surface_code: string | null;
  size_label: string;
  finish_label: string | null;
  image_url?: string | null;
}

interface RepricedItem {
  variant_id: string;
  sku: string;
  product_name: string;
  frame_material: string;
  build_category: string;
  surface: string | null;
  size_label: string;
  finish_label: string | null;
  product_url: string;
  quantity: number;
  unit_price: number | null;
  line_total: number | null;
  price_basis: "GST_INCLUSIVE" | "GST_EXCLUSIVE" | null;
  gst_rate: number | null;
  requires_quote: boolean;
  quote_reason: string | null;
  lead_time_days: number | null;
  sibling_variants?: SiblingVariantOption[];
}

interface QuoteResponse {
  reference: string | null;
  valid_until: string | null;
  price_basis: string | null;
  subtotal: number;
  gst_amount: number;
  gst_to_add?: number;
  has_quote_only: boolean;
  whatsapp_url: string | null;
  items: RepricedItem[];
}

const EMPTY_SUBSCRIBE = () => () => {};

export default function EnquiryBasketClient() {
  const hydrated = useSyncExternalStore(
    EMPTY_SUBSCRIBE,
    () => true,
    () => false
  );
  const [basket, setBasket] = useState<EnquiryBasketItem[]>(() =>
    typeof window !== "undefined" ? readEnquiryBasket() : []
  );
  const [quote, setQuote] = useState<QuoteResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState<"whatsapp" | "submit" | "pdf" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [submittedRef, setSubmittedRef] = useState<string | null>(null);

  const [customerName, setCustomerName] = useState("");
  const [company, setCompany] = useState("");
  const [phone, setPhone] = useState("");
  const [city, setCity] = useState("");
  const [pinCode, setPinCode] = useState("");
  const [transportNote, setTransportNote] = useState("");
  const [deliveryNotes, setDeliveryNotes] = useState("");

  useEffect(() => {
    if (basket.length === 0) return;

    let cancelled = false;
    const timer = setTimeout(async () => {
      setLoading(true);
      setError(null);
      try {
        const res = await fetch("/api/enquiry/quote", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            intent: "REPRICE",
            items: basket.map((b) => ({
              variant_id: b.variant_id,
              quantity: b.quantity,
            })),
          }),
        });
        if (!res.ok) {
          const json = await res.json().catch(() => ({}));
          throw new Error(json.error || "Unable to refresh prices.");
        }
        const json = (await res.json()) as QuoteResponse;
        if (!cancelled) setQuote(json);
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Unable to load quotation.");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }, 150);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [basket]);

  function updateQty(variantId: string, qty: number) {
    const next = basket.map((item) =>
      item.variant_id === variantId
        ? { ...item, quantity: Math.max(1, Math.min(10_000, qty || 1)) }
        : item
    );
    setBasket(next);
    writeEnquiryBasket(next);
  }

  function replaceVariant(oldVariantId: string, option: SiblingVariantOption) {
    const currentItem = basket.find((b) => b.variant_id === oldVariantId);
    if (!currentItem) return;

    const existingTarget = basket.find(
      (b) => b.variant_id === option.id && b.variant_id !== oldVariantId
    );
    const next = existingTarget
      ? basket
          .filter((b) => b.variant_id !== oldVariantId)
          .map((b) =>
            b.variant_id === option.id
              ? { ...b, quantity: Math.min(10_000, b.quantity + currentItem.quantity) }
              : b
          )
      : basket.map((item) =>
          item.variant_id === oldVariantId
            ? {
                ...item,
                variant_id: option.id,
                variant_code: option.variant_code,
                frame_material: option.frame_material,
                build_category: option.build_category,
                surface: option.surface,
                surface_code: option.surface_code,
                size: option.size_label,
                image_url: option.image_url ?? item.image_url,
              }
            : item
        );
    setBasket(next);
    writeEnquiryBasket(next);
    trackEvent("select_variant", {
      sku: currentItem.sku,
      variant_code: option.variant_code,
      material: option.frame_material,
      size: option.size_label,
    });
  }

  function removeItem(variantId: string) {
    const next = basket.filter((item) => item.variant_id !== variantId);
    setBasket(next);
    writeEnquiryBasket(next);
  }

  async function submitQuote(intent: "WHATSAPP" | "SUBMIT") {
    if (basket.length === 0) return;
    setSubmitting(intent === "WHATSAPP" ? "whatsapp" : "submit");
    setError(null);
    try {
      const attr = captureAttribution();
      const res = await fetch("/api/enquiry/quote", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          intent,
          items: basket.map((b) => ({
            variant_id: b.variant_id,
            quantity: b.quantity,
          })),
          customer_name: customerName || undefined,
          company: company || undefined,
          phone: phone || undefined,
          city: city || undefined,
          pin_code: pinCode || undefined,
          transport_note: transportNote || undefined,
          delivery_notes: deliveryNotes || undefined,
          utm_source: attr?.utm_source,
          utm_medium: attr?.utm_medium,
          utm_campaign: attr?.utm_campaign,
        }),
      });
      const json = (await res.json()) as QuoteResponse & { error?: string };
      if (!res.ok) {
        throw new Error(json.error || "Unable to submit enquiry.");
      }
      setSubmittedRef(json.reference);
      setQuote(json);

      if (intent === "WHATSAPP") {
        if (!json.whatsapp_url) {
          throw new Error("Unable to prepare WhatsApp enquiry.");
        }
        trackEvent("whatsapp_click", {
          reference: json.reference ?? undefined,
          item_count: basket.length,
        });
        window.open(json.whatsapp_url, "_blank", "noopener,noreferrer");
      } else {
        trackEvent("quote_submit", {
          reference: json.reference ?? undefined,
          item_count: basket.length,
          value: json.subtotal,
        });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to submit enquiry.");
    } finally {
      setSubmitting(null);
    }
  }

  async function handlePdfDownload() {
    if (basket.length === 0) return;
    setSubmitting("pdf");
    setError(null);
    try {
      const res = await fetch("/api/enquiry/pdf", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          items: basket.map((b) => ({
            variant_id: b.variant_id,
            quantity: b.quantity,
          })),
          reference: submittedRef ?? undefined,
          customer_name: customerName || undefined,
          company: company || undefined,
          phone: phone || undefined,
          city: city || undefined,
          pin_code: pinCode || undefined,
          transport_note: transportNote || undefined,
        }),
      });
      if (!res.ok) {
        throw new Error("Unable to generate quotation PDF.");
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `SANRA-Enquiry-${submittedRef ?? "Quote"}.pdf`;
      a.click();
      URL.revokeObjectURL(url);
      trackEvent("pdf_quote_download", {
        reference: submittedRef ?? "draft",
        item_count: basket.length,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to download PDF.");
    } finally {
      setSubmitting(null);
    }
  }

  if (!hydrated) {
    return <div className="py-12 text-xs text-neutral-500">Loading enquiry list...</div>;
  }

  if (basket.length === 0) {
    return (
      <div className="bg-white rounded-xl border border-neutral-200 p-8 text-center space-y-4">
        <h2 className="text-lg font-bold text-[#111111]">Your enquiry list is empty</h2>
        <p className="text-xs text-neutral-600 max-w-md mx-auto">
          Browse our chairs, tables, and dining sets, select your preferred configuration, and add models here to request a combined factory quotation.
        </p>
        <Link
          href="/products"
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#111111] text-white text-xs font-bold hover:bg-neutral-800"
        >
          Browse Collections
          <ArrowRight className="w-3.5 h-3.5" />
        </Link>
      </div>
    );
  }

  const repricedById = new Map(
    (quote?.items ?? []).map((i) => [i.variant_id, i])
  );
  const gstToAdd = quote?.gst_to_add ?? 0;
  const totalWithGst = (quote?.subtotal ?? 0) + gstToAdd;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
      {/* Left: Selected Items */}
      <div className="lg:col-span-8 space-y-4">
        {basket.map((item) => {
          const rp = repricedById.get(item.variant_id);
          const siblings = rp?.sibling_variants ?? [];
          return (
            <div
              key={item.variant_id}
              className="bg-white rounded-xl border border-neutral-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
            >
              <div className="flex items-start gap-3 flex-1 min-w-0">
                {item.image_url && (
                  <div className="w-16 h-16 rounded-lg overflow-hidden border border-neutral-200 bg-[#F5F5F7] shrink-0">
                    <WatermarkedImage
                      src={item.image_url}
                      alt={`${item.name} (${item.frame_material})`}
                      aspectRatio="square"
                      sizes="64px"
                    />
                  </div>
                )}
                <div className="space-y-1.5 min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[10px] font-mono font-bold text-neutral-500">
                      {item.variant_code || item.sku}
                    </span>
                    <Link
                      href={`/products/${encodeURIComponent(item.sku.toLowerCase())}?material=${item.frame_material.toLowerCase().includes("stainless") ? "SS" : "MS"}`}
                      className="text-sm font-bold text-[#111111] hover:underline truncate"
                    >
                      {item.name}
                    </Link>
                  </div>
                  <p className="text-xs text-neutral-600">
                    {item.frame_material} · {item.build_category}
                    {item.surface
                      ? ` · ${formatQualityOptionLabel(item.surface_code, item.surface)}`
                      : ""}
                    {" · "}
                    {item.size}
                  </p>
                  {siblings.length > 1 && (
                    <div>
                      <label className="sr-only">Change size or edition</label>
                      <select
                        value={item.variant_id}
                        onChange={(e) => {
                          const target = siblings.find((s) => s.id === e.target.value);
                          if (target) replaceVariant(item.variant_id, target);
                        }}
                        className="w-full max-w-sm text-[11px] px-2.5 py-1.5 rounded-md border border-neutral-300 bg-neutral-50 text-[#111111]"
                      >
                        {siblings.map((opt) => (
                          <option key={opt.id} value={opt.id}>
                            {opt.size_label} · {opt.frame_material} · {opt.build_category}
                            {opt.surface
                              ? ` · ${formatQualityOptionLabel(opt.surface_code, opt.surface)}`
                              : ""}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                  {rp && !rp.requires_quote && rp.unit_price != null ? (
                    <p className="text-xs font-semibold text-neutral-800">
                      ₹{rp.unit_price.toLocaleString("en-IN")} / pc ·{" "}
                      {rp.price_basis === "GST_INCLUSIVE"
                        ? `Incl. ${rp.gst_rate ?? 18}% GST`
                        : `Excl. ${rp.gst_rate ?? 18}% GST`}
                    </p>
                  ) : (
                    <p className="text-xs font-semibold text-amber-700 inline-flex items-center gap-1">
                      <AlertCircle className="w-3.5 h-3.5" />
                      Custom Quotation Required
                      {rp?.quote_reason === "BELOW_MOQ" ? " (Below MOQ)" : ""}
                      {rp?.quote_reason === "BULK_SPECIAL_QUOTE" ? " (50+ Bulk Quote)" : ""}
                    </p>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-3 self-end sm:self-center shrink-0">
                <div>
                  <label className="block text-[10px] font-bold uppercase text-neutral-500 mb-0.5">
                    Qty
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={10000}
                    value={item.quantity}
                    onChange={(e) =>
                      updateQty(item.variant_id, Number(e.target.value))
                    }
                    className="w-20 px-2.5 py-1.5 rounded-lg border border-neutral-300 text-xs font-bold"
                  />
                </div>
                <div className="text-right min-w-[90px]">
                  <span className="block text-[10px] uppercase text-neutral-500 font-bold">
                    Est. Total
                  </span>
                  <span className="text-sm font-black text-[#111111]">
                    {rp && !rp.requires_quote && rp.line_total != null
                      ? `₹${rp.line_total.toLocaleString("en-IN")}`
                      : "Quote"}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => removeItem(item.variant_id)}
                  aria-label={`Remove ${item.name}`}
                  className="p-2 rounded-lg text-neutral-500 hover:text-red-600 hover:bg-red-50"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          );
        })}

        <Link
          href="/products"
          className="inline-flex items-center gap-1.5 text-xs font-bold text-neutral-700 hover:text-black"
        >
          + Add more products
        </Link>
      </div>

      {/* Right: Summary & Actions */}
      <div className="lg:col-span-4 bg-white rounded-xl border border-neutral-200 p-5 space-y-4">
        <h2 className="text-sm font-bold text-[#111111]">Enquiry Summary</h2>

        {loading ? (
          <p className="text-xs text-neutral-500">Refreshing server prices...</p>
        ) : quote ? (
          <div className="space-y-2 text-xs border-b border-neutral-200 pb-4">
            <div className="flex justify-between">
              <span className="text-neutral-600">Items</span>
              <span className="font-bold">{quote.items.length}</span>
            </div>
            {quote.subtotal > 0 && (
              <>
                <div className="flex justify-between">
                  <span className="text-neutral-600">Subtotal</span>
                  <span className="font-semibold">
                    ₹{quote.subtotal.toLocaleString("en-IN")}
                  </span>
                </div>
                {quote.gst_amount > 0 && (
                  <div className="flex justify-between">
                    <span className="text-neutral-600">Estimated GST</span>
                    <span className="font-semibold">
                      ₹{quote.gst_amount.toLocaleString("en-IN")}
                    </span>
                  </div>
                )}
              </>
            )}
            <div className="flex justify-between pt-1 border-t border-neutral-100">
              <span className="text-neutral-800 font-semibold">Est. Total</span>
              <span className="font-black text-base text-[#111111]">
                {quote.subtotal > 0
                  ? `₹${totalWithGst.toLocaleString("en-IN", { maximumFractionDigits: 2 })}`
                  : "On Request"}
              </span>
            </div>
            <p className="text-[11px] text-neutral-500">
              {quote.valid_until ? `Valid until: ${quote.valid_until}` : "Validity: 7 days"} · Freight / transport quoted based on city &amp; PIN code.
            </p>
          </div>
        ) : null}

        <div className="space-y-2 text-xs">
          <p className="font-bold text-neutral-700">
            Delivery &amp; Business Details (Optional)
          </p>
          <input
            type="text"
            placeholder="Your Name"
            value={customerName}
            onChange={(e) => setCustomerName(e.target.value)}
            className="w-full px-3 py-2 rounded-lg border border-neutral-300"
          />
          <input
            type="text"
            placeholder="Company / Establishment"
            value={company}
            onChange={(e) => setCompany(e.target.value)}
            className="w-full px-3 py-2 rounded-lg border border-neutral-300"
          />
          <input
            type="tel"
            placeholder="Phone / WhatsApp Number"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            className="w-full px-3 py-2 rounded-lg border border-neutral-300"
          />
          <div className="grid grid-cols-2 gap-2">
            <input
              type="text"
              placeholder="City"
              value={city}
              onChange={(e) => setCity(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-neutral-300"
            />
            <input
              type="text"
              inputMode="numeric"
              placeholder="PIN Code"
              maxLength={10}
              value={pinCode}
              onChange={(e) => setPinCode(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-neutral-300"
            />
          </div>
          <input
            type="text"
            placeholder="Transport / Site unloading preference"
            value={transportNote}
            onChange={(e) => setTransportNote(e.target.value)}
            className="w-full px-3 py-2 rounded-lg border border-neutral-300"
          />
          <textarea
            rows={2}
            placeholder="Delivery timeline or project notes"
            value={deliveryNotes}
            onChange={(e) => setDeliveryNotes(e.target.value)}
            className="w-full px-3 py-2 rounded-lg border border-neutral-300"
          />
        </div>

        {error && <p className="text-xs text-red-600">{error}</p>}

        {submittedRef && (
          <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>
              Enquiry recorded: <strong>{submittedRef}</strong>
            </span>
          </div>
        )}

        <div className="space-y-2 pt-1">
          <button
            type="button"
            disabled={submitting !== null || loading}
            onClick={() => submitQuote("WHATSAPP")}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 rounded-lg bg-[#15803d] text-white text-xs font-bold hover:bg-[#166534] disabled:opacity-50"
          >
            {submitting === "whatsapp" ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <MessageSquare className="w-4 h-4" />
            )}
            Send All on WhatsApp
          </button>
          <button
            type="button"
            disabled={submitting !== null || loading}
            onClick={() => submitQuote("SUBMIT")}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg border border-[#111111] bg-white text-[#111111] text-xs font-bold hover:bg-neutral-50 disabled:opacity-50"
          >
            {submitting === "submit" ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Send className="w-4 h-4" />
            )}
            Save &amp; Generate Quote ID
          </button>
          <button
            type="button"
            disabled={submitting !== null || loading}
            onClick={handlePdfDownload}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg border border-neutral-300 bg-white text-neutral-900 text-xs font-bold hover:bg-neutral-50 disabled:opacity-50"
          >
            {submitting === "pdf" ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <FileDown className="w-4 h-4" />
            )}
            Download Quotation PDF
          </button>
        </div>
      </div>
    </div>
  );
}
