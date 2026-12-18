"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CheckCircle2, Loader2, Save, AlertTriangle, ExternalLink } from "lucide-react";
import { saveQuickPricesAction } from "./actions";

export interface QuickEditorVariantRow {
  variant_id: string;
  product_id: string;
  variant_code: string;
  frame_material: "MS" | "SS";
  size_label: string;
  surface_label: string | null;
  price_override_ex_gst: number | null;
  manufacturing_cost: number | null;
  availability: "IN_STOCK" | "MADE_TO_ORDER" | "QUOTE_ONLY" | "UNAVAILABLE";
  status: "DRAFT" | "PUBLISHED";
}

export interface QuickEditorProductGroup {
  product_id: string;
  sku: string;
  name: string;
  category: string;
  product_type: string;
  is_active: boolean;
  variants: QuickEditorVariantRow[];
}

export interface QuickEditorMoqRule {
  product_type: string;
  min_qty: number;
}

export default function QuickPriceEditorClient({
  groups,
  moqRules,
}: {
  groups: QuickEditorProductGroup[];
  moqRules: QuickEditorMoqRule[];
}) {
  const router = useRouter();
  const [saving, startSave] = useTransition();
  const [resultMsg, setResultMsg] = useState<{ kind: "ok" | "err"; text: string } | null>(null);

  const [variantEdits, setVariantEdits] = useState<
    Record<
      string,
      {
        product_id: string;
        price: string;
        cost: string;
        availability: "IN_STOCK" | "MADE_TO_ORDER" | "QUOTE_ONLY" | "UNAVAILABLE";
        status: "DRAFT" | "PUBLISHED";
      }
    >
  >({});

  const [productActiveEdits, setProductActiveEdits] = useState<Record<string, boolean>>({});
  const [moqEdits, setMoqEdits] = useState<Record<string, string>>({});

  const dirtyCount =
    Object.keys(variantEdits).length +
    Object.keys(productActiveEdits).length +
    Object.keys(moqEdits).length;

  function patchVariant(
    row: QuickEditorVariantRow,
    patch: Partial<{
      price: string;
      cost: string;
      availability: "IN_STOCK" | "MADE_TO_ORDER" | "QUOTE_ONLY" | "UNAVAILABLE";
      status: "DRAFT" | "PUBLISHED";
    }>
  ) {
    setVariantEdits((prev) => {
      const existing = prev[row.variant_id] ?? {
        product_id: row.product_id,
        price: row.price_override_ex_gst != null ? String(row.price_override_ex_gst) : "",
        cost: row.manufacturing_cost != null ? String(row.manufacturing_cost) : "",
        availability: row.availability,
        status: row.status,
      };
      return {
        ...prev,
        [row.variant_id]: { ...existing, ...patch },
      };
    });
  }

  function handleSaveAll() {
    setResultMsg(null);
    startSave(async () => {
      const variants = Object.entries(variantEdits).map(([variant_id, edit]) => ({
        variant_id,
        product_id: edit.product_id,
        price_override_ex_gst:
          edit.price.trim() !== "" && Number.isFinite(Number(edit.price))
            ? Number(edit.price)
            : null,
        manufacturing_cost:
          edit.cost.trim() !== "" && Number.isFinite(Number(edit.cost))
            ? Number(edit.cost)
            : null,
        availability: edit.availability,
        status: edit.status,
      }));

      const products = Object.entries(productActiveEdits).map(([product_id, is_active]) => ({
        product_id,
        is_active,
      }));

      const moqs = Object.entries(moqEdits)
        .filter(([, val]) => Number.isFinite(Number(val)) && Number(val) >= 1)
        .map(([product_type, val]) => ({
          product_type,
          min_qty: Math.trunc(Number(val)),
        }));

      const res = await saveQuickPricesAction({ variants, products, moqs });
      if (res.ok) {
        setVariantEdits({});
        setProductActiveEdits({});
        setMoqEdits({});
        setResultMsg({ kind: "ok", text: res.message || "Saved." });
        router.refresh();
      } else {
        setResultMsg({ kind: "err", text: res.error || "Unable to save updates." });
      }
    });
  }

  return (
    <div className="space-y-5">
      {/* Category MOQ Strip */}
      {moqRules.length > 0 && (
        <div className="bg-white rounded-xl border border-neutral-200 p-4 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-xs font-bold uppercase tracking-wider text-neutral-700">
              Bulk MOQ Defaults by Product Type
            </h2>
            <span className="text-[11px] text-neutral-500">
              Changes update catalogue minimum order quantity notices
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-4 gap-3">
            {moqRules.map((rule) => {
              const value = moqEdits[rule.product_type] ?? String(rule.min_qty);
              return (
                <label
                  key={rule.product_type}
                  className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg border border-neutral-200 bg-neutral-50 text-xs"
                >
                  <span className="font-bold text-neutral-800">{rule.product_type}</span>
                  <input
                    type="number"
                    min={1}
                    max={5000}
                    value={value}
                    onChange={(e) =>
                      setMoqEdits((prev) => ({
                        ...prev,
                        [rule.product_type]: e.target.value,
                      }))
                    }
                    className="w-20 px-2 py-1 rounded border border-neutral-300 bg-white text-right font-bold"
                  />
                </label>
              );
            })}
          </div>
        </div>
      )}

      {/* Save Sticky Toolbar */}
      <div className="sticky top-2 z-20 bg-white rounded-xl border border-neutral-300 shadow-sm p-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="text-xs">
          {dirtyCount > 0 ? (
            <span className="font-bold text-[#111111]">
              {dirtyCount} pending edit(s) ready to save
            </span>
          ) : (
            <span className="text-neutral-500">
              Edit prices, costs, stock status, or publish toggles inline below.
            </span>
          )}
        </div>
        <button
          type="button"
          disabled={dirtyCount === 0 || saving}
          onClick={handleSaveAll}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#111111] text-white text-xs font-bold hover:bg-black disabled:opacity-40 cursor-pointer"
        >
          {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
          Save Edited Changes
        </button>
      </div>

      {resultMsg && (
        <div
          className={`p-3 rounded-lg border text-xs flex items-center gap-2 ${
            resultMsg.kind === "ok"
              ? "bg-emerald-50 border-emerald-200 text-emerald-900"
              : "bg-red-50 border-red-200 text-red-800"
          }`}
        >
          {resultMsg.kind === "ok" ? (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          ) : (
            <AlertTriangle className="w-4 h-4 shrink-0" />
          )}
          <span>{resultMsg.text}</span>
        </div>
      )}

      {/* Product & Variant Matrix */}
      <div className="space-y-4">
        {groups.map((group) => {
          const activeVal =
            group.product_id in productActiveEdits
              ? productActiveEdits[group.product_id]
              : group.is_active;

          return (
            <div
              key={group.product_id}
              className="bg-white rounded-xl border border-neutral-200 overflow-hidden"
            >
              <div className="px-4 py-3 bg-neutral-50 border-b border-neutral-200 flex flex-wrap items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[11px] font-mono font-bold text-neutral-500">
                      {group.sku}
                    </span>
                    <Link
                      href={`/admin/products/${group.product_id}`}
                      className="text-sm font-bold text-[#111111] hover:underline truncate"
                    >
                      {group.name}
                    </Link>
                    <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-neutral-200 text-neutral-700">
                      {group.category}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <label className="inline-flex items-center gap-1.5 text-xs font-semibold cursor-pointer">
                    <input
                      type="checkbox"
                      checked={activeVal}
                      onChange={(e) =>
                        setProductActiveEdits((prev) => ({
                          ...prev,
                          [group.product_id]: e.target.checked,
                        }))
                      }
                      className="accent-black w-4 h-4"
                    />
                    <span>{activeVal ? "Published" : "Draft"}</span>
                  </label>
                  <Link
                    href={`/products/${encodeURIComponent(group.sku.toLowerCase())}`}
                    target="_blank"
                    className="p-1 text-neutral-500 hover:text-black"
                    title="View live page"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                  </Link>
                </div>
              </div>

              {group.variants.length === 0 ? (
                <p className="px-4 py-3 text-xs text-neutral-500">
                  No active variants yet.{" "}
                  <Link href={`/admin/products/${group.product_id}`} className="underline">
                    Open editor
                  </Link>
                </p>
              ) : (
                <div className="divide-y divide-neutral-100">
                  {group.variants.map((v) => {
                    const edited = variantEdits[v.variant_id];
                    const priceVal =
                      edited?.price ??
                      (v.price_override_ex_gst != null ? String(v.price_override_ex_gst) : "");
                    const costVal =
                      edited?.cost ??
                      (v.manufacturing_cost != null ? String(v.manufacturing_cost) : "");
                    const availVal = edited?.availability ?? v.availability;
                    const statusVal = edited?.status ?? v.status;

                    return (
                      <div
                        key={v.variant_id}
                        className="p-3 sm:px-4 grid grid-cols-1 md:grid-cols-12 gap-2.5 items-center text-xs"
                      >
                        <div className="md:col-span-4 min-w-0">
                          <p className="font-mono text-[11px] font-bold text-neutral-700 truncate">
                            {v.variant_code}
                          </p>
                          <p className="text-[11px] text-neutral-500 truncate">
                            {v.frame_material}
                            {v.surface_label ? ` · ${v.surface_label}` : ""}
                            {v.size_label ? ` · ${v.size_label}` : ""}
                          </p>
                        </div>

                        <label className="md:col-span-2 block">
                          <span className="md:hidden text-[10px] font-bold text-neutral-500 block mb-0.5">
                            Selling Price (Ex-GST ₹)
                          </span>
                          <input
                            type="number"
                            min={0}
                            step="1"
                            placeholder="Selling ₹"
                            value={priceVal}
                            onChange={(e) => patchVariant(v, { price: e.target.value })}
                            className="w-full px-2.5 py-1.5 rounded border border-neutral-300 font-bold text-[#111111]"
                          />
                        </label>

                        <label className="md:col-span-2 block">
                          <span className="md:hidden text-[10px] font-bold text-neutral-500 block mb-0.5">
                            Mfg Cost (Private ₹)
                          </span>
                          <input
                            type="number"
                            min={0}
                            step="1"
                            placeholder="Cost ₹"
                            value={costVal}
                            onChange={(e) => patchVariant(v, { cost: e.target.value })}
                            className="w-full px-2.5 py-1.5 rounded border border-amber-300 bg-amber-50/40 text-neutral-800"
                          />
                        </label>

                        <div className="md:col-span-2">
                          <select
                            value={availVal}
                            onChange={(e) =>
                              patchVariant(v, {
                                availability: e.target.value as QuickEditorVariantRow["availability"],
                              })
                            }
                            className="w-full px-2 py-1.5 rounded border border-neutral-300 bg-white"
                          >
                            <option value="MADE_TO_ORDER">Made to Order</option>
                            <option value="IN_STOCK">Ready Stock</option>
                            <option value="QUOTE_ONLY">Quote Only</option>
                            <option value="UNAVAILABLE">Unavailable</option>
                          </select>
                        </div>

                        <div className="md:col-span-2">
                          <select
                            value={statusVal}
                            onChange={(e) =>
                              patchVariant(v, {
                                status: e.target.value as QuickEditorVariantRow["status"],
                              })
                            }
                            className="w-full px-2 py-1.5 rounded border border-neutral-300 bg-white font-semibold"
                          >
                            <option value="PUBLISHED">Published</option>
                            <option value="DRAFT">Draft</option>
                          </select>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
