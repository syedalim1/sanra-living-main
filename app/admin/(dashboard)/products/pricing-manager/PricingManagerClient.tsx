"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  Eye,
  History,
  Loader2,
  Save,
  Upload,
} from "lucide-react";
import type { PricingManagerRow } from "@/lib/admin/pricingManager";
import {
  previewPricingCsvImportAction,
  savePricingManagerBatchAction,
  type CsvPreviewRow,
} from "./actions";

interface RowEditState {
  product_id: string;
  price: string;
  availability: PricingManagerRow["availability"];
  status: PricingManagerRow["status"];
  is_active: boolean;
}

const ISSUE_LABELS: Record<string, { label: string; cls: string }> = {
  missing_price: { label: "Missing Price", cls: "bg-red-50 text-red-700 border-red-200" },
  zero_price: { label: "₹0 Price", cls: "bg-red-100 text-red-800 border-red-300" },
  negative_price: { label: "Negative ₹", cls: "bg-red-100 text-red-800 border-red-300" },
  below_cost: { label: "Below Cost", cls: "bg-red-50 text-red-800 border-red-300" },
  low_price: { label: "Low Price", cls: "bg-amber-50 text-amber-800 border-amber-200" },
  identical_material_price: { label: "Identical Mat. Price", cls: "bg-amber-50 text-amber-800 border-amber-300" },
  incomplete_variant: { label: "Incomplete", cls: "bg-orange-50 text-orange-800 border-orange-200" },
  missing_image: { label: "Missing MS/SS Photo", cls: "bg-blue-50 text-blue-800 border-blue-200" },
  duplicate_design: { label: "Potential Duplicate", cls: "bg-purple-50 text-purple-800 border-purple-200" },
};

type BulkPriceOp = "add_amt" | "sub_amt" | "add_pct" | "sub_pct" | "set_exact";

export default function PricingManagerClient({
  rows,
  recentHistory,
  exportQuery,
}: {
  rows: PricingManagerRow[];
  recentHistory: Array<{
    id: string;
    product_id: string | null;
    sku: string;
    actor_email: string;
    summary: string;
    created_at: string;
  }>;
  exportQuery: string;
}) {
  const router = useRouter();
  const [edits, setEdits] = useState<Record<string, RowEditState>>({});
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [bulkOp, setBulkOp] = useState<BulkPriceOp>("add_amt");
  const [bulkVal, setBulkVal] = useState<string>("");
  const [showPreview, setShowPreview] = useState(false);
  const [confirmLarge, setConfirmLarge] = useState(false);
  const [saving, startSave] = useTransition();
  const [feedback, setFeedback] = useState<{ kind: "ok" | "err"; text: string } | null>(null);

  // CSV Import Preview state
  const [csvPreview, setCsvPreview] = useState<CsvPreviewRow[] | null>(null);
  const [csvConfirm, setCsvConfirm] = useState(false);
  const [csvWorking, startCsv] = useTransition();

  const dirtyRows = Object.entries(edits);
  const allSelected = rows.length > 0 && selectedIds.length === rows.length;
  const rowById = new Map(rows.map((r) => [r.variant_id, r]));

  function patchRow(row: PricingManagerRow, patch: Partial<Omit<RowEditState, "product_id">>) {
    setFeedback(null);
    setEdits((prev) => {
      const base: RowEditState = prev[row.variant_id] ?? {
        product_id: row.product_id,
        price: row.price_override_ex_gst != null ? String(row.price_override_ex_gst) : "",
        availability: row.availability,
        status: row.status,
        is_active: row.is_active,
      };
      return { ...prev, [row.variant_id]: { ...base, ...patch } };
    });
  }

  function applyBulkAction(kind: "activate" | "deactivate" | "publish" | "draft") {
    const targets = rows.filter((r) => selectedIds.includes(r.variant_id));
    if (targets.length === 0) return;
    for (const r of targets) {
      if (kind === "activate") patchRow(r, { is_active: true });
      if (kind === "deactivate") patchRow(r, { is_active: false });
      if (kind === "publish") patchRow(r, { status: "PUBLISHED" });
      if (kind === "draft") patchRow(r, { status: "DRAFT" });
    }
    setSelectedIds([]);
    setShowPreview(true);
  }

  function applyBulkPriceAdjustment() {
    const amount = Number(bulkVal.trim());
    if (!Number.isFinite(amount) || amount < 0) {
      setFeedback({ kind: "err", text: "Enter a valid non-negative bulk price adjustment value." });
      return;
    }
    const targets = rows.filter((r) => selectedIds.includes(r.variant_id));
    if (targets.length === 0) return;
    let skippedNoBase = 0;
    for (const r of targets) {
      const baseRaw = edits[r.variant_id]?.price ?? (r.price_override_ex_gst != null ? String(r.price_override_ex_gst) : "");
      const base = baseRaw !== "" ? Number(baseRaw) : r.calculated_selling_price;
      if (bulkOp !== "set_exact" && (base == null || !Number.isFinite(base))) {
        skippedNoBase += 1;
        continue;
      }
      let next = amount;
      if (bulkOp === "add_amt") next = (base ?? 0) + amount;
      if (bulkOp === "sub_amt") next = Math.max(0, (base ?? 0) - amount);
      if (bulkOp === "add_pct") next = Math.round((base ?? 0) * (1 + amount / 100));
      if (bulkOp === "sub_pct") next = Math.max(0, Math.round((base ?? 0) * (1 - amount / 100)));
      if (bulkOp === "set_exact") next = Math.round(amount);
      patchRow(r, { price: String(next) });
    }
    setSelectedIds([]);
    setBulkVal("");
    setShowPreview(true);
    if (skippedNoBase > 0) {
      setFeedback({
        kind: "err",
        text: `Skipped ${skippedNoBase} variant(s) with no current price — review the rest before saving.`,
      });
    }
  }

  const preparedEdits = dirtyRows.map(([variant_id, edit]) => {
    const raw = edit.price.trim();
    const num = raw === "" ? null : Number(raw);
    return {
      variant_id,
      product_id: edit.product_id,
      price_override_ex_gst: num != null && Number.isFinite(num) ? num : null,
      availability: edit.availability,
      status: edit.status,
      is_active: edit.is_active,
      invalidPrice: raw !== "" && (!Number.isFinite(num) || (num ?? -1) < 0),
    };
  });

  const hasValidationErrors = preparedEdits.some(
    (e) =>
      e.invalidPrice ||
      (e.is_active &&
        e.status === "PUBLISHED" &&
        e.availability !== "QUOTE_ONLY" &&
        e.price_override_ex_gst === 0)
  );
  const needsLargeConfirm = preparedEdits.length > 10;

  function handleSaveConfirmed() {
    if (hasValidationErrors) {
      setFeedback({ kind: "err", text: "Fix validation errors (invalid or ₹0 published price) before saving." });
      return;
    }
    startSave(async () => {
      const res = await savePricingManagerBatchAction({
        edits: preparedEdits.map((e) => ({
          variant_id: e.variant_id,
          product_id: e.product_id,
          price_override_ex_gst: e.price_override_ex_gst,
          availability: e.availability,
          status: e.status,
          is_active: e.is_active,
        })),
        confirmLargeChange: confirmLarge,
      });
      if (res.ok) {
        setEdits({});
        setShowPreview(false);
        setConfirmLarge(false);
        setFeedback({ kind: "ok", text: res.message ?? "Saved." });
        router.refresh();
      } else {
        setFeedback({ kind: "err", text: res.error ?? "Unable to save updates." });
      }
    });
  }

  function handleCsvFile(file: File | undefined) {
    if (!file) return;
    setFeedback(null);
    setCsvConfirm(false);
    startCsv(async () => {
      const text = await file.text();
      const res = await previewPricingCsvImportAction(text);
      if (res.ok && res.rows) {
        setCsvPreview(res.rows);
      } else {
        setFeedback({ kind: "err", text: res.error ?? "Unable to preview CSV." });
      }
    });
  }

  function handleApplyCsv() {
    if (!csvPreview) return;
    const valid = csvPreview.filter((r) => !r.error && r.variant_id && r.product_id);
    if (valid.length === 0) return;
    startCsv(async () => {
      const res = await savePricingManagerBatchAction({
        edits: valid.map((r) => ({
          variant_id: r.variant_id!,
          product_id: r.product_id!,
          price_override_ex_gst: r.new_price,
          availability: r.availability,
          status: r.status,
          is_active: r.is_active,
        })),
        confirmLargeChange: csvConfirm || valid.length <= 10,
      });
      if (res.ok) {
        setCsvPreview(null);
        setCsvConfirm(false);
        setFeedback({ kind: "ok", text: `CSV Import applied: ${res.message}` });
        router.refresh();
      } else {
        setFeedback({ kind: "err", text: res.error ?? "CSV import failed." });
      }
    });
  }

  return (
    <div className="space-y-4">
      {/* Action Toolbar */}
      <div className="bg-white rounded-xl border border-neutral-200 p-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <a
            href={`/api/admin/pricing-manager/export-csv${exportQuery ? `?${exportQuery}` : ""}`}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-neutral-300 bg-white font-bold text-neutral-800 hover:bg-neutral-100"
          >
            <Download className="w-3.5 h-3.5" />
            Export Filtered CSV
          </a>
          <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-neutral-300 bg-white font-bold text-neutral-800 hover:bg-neutral-100 cursor-pointer">
            <Upload className="w-3.5 h-3.5" />
            {csvWorking ? "Parsing CSV…" : "Import CSV (Preview First)"}
            <input
              type="file"
              accept=".csv,text/csv"
              className="hidden"
              onChange={(e) => {
                handleCsvFile(e.target.files?.[0]);
                e.target.value = "";
              }}
            />
          </label>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {dirtyRows.length > 0 && (
            <>
              <span className="text-xs font-bold text-[#111111]">
                {dirtyRows.length} unsaved edit(s)
              </span>
              <button
                type="button"
                onClick={() => setShowPreview((v) => !v)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#111111] bg-white text-xs font-bold text-[#111111] hover:bg-neutral-100 cursor-pointer"
              >
                <Eye className="w-3.5 h-3.5" />
                {showPreview ? "Hide Preview" : "Preview & Save"}
              </button>
              <button
                type="button"
                onClick={() => {
                  setEdits({});
                  setShowPreview(false);
                  setConfirmLarge(false);
                }}
                className="px-2.5 py-2 text-xs text-neutral-500 hover:text-black cursor-pointer"
              >
                Discard
              </button>
            </>
          )}
        </div>
      </div>

      {feedback && (
        <div
          className={`p-3 rounded-lg border text-xs flex items-center gap-2 ${
            feedback.kind === "ok"
              ? "bg-emerald-50 border-emerald-200 text-emerald-900"
              : "bg-red-50 border-red-200 text-red-800"
          }`}
        >
          {feedback.kind === "ok" ? (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          ) : (
            <AlertTriangle className="w-4 h-4 shrink-0" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}

      {/* Bulk Action Bar */}
      {selectedIds.length > 0 && (
        <div className="bg-[#111111] text-white rounded-xl px-4 py-3 space-y-2.5 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-bold">{selectedIds.length} variant(s) selected</span>
            <div className="flex flex-wrap items-center gap-2">
              <button type="button" onClick={() => applyBulkAction("publish")} className="px-2.5 py-1 rounded bg-emerald-600 font-bold cursor-pointer">Publish</button>
              <button type="button" onClick={() => applyBulkAction("draft")} className="px-2.5 py-1 rounded bg-neutral-700 font-bold cursor-pointer">Set Draft</button>
              <button type="button" onClick={() => applyBulkAction("activate")} className="px-2.5 py-1 rounded bg-neutral-700 font-bold cursor-pointer">Activate</button>
              <button type="button" onClick={() => applyBulkAction("deactivate")} className="px-2.5 py-1 rounded bg-red-700 font-bold cursor-pointer">Deactivate</button>
              <button type="button" onClick={() => setSelectedIds([])} className="px-2 py-1 text-neutral-300 cursor-pointer">Clear</button>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-neutral-800">
            <span className="text-neutral-300 font-medium">Bulk Price Adjust (preview first):</span>
            <select
              aria-label="Bulk price operation"
              value={bulkOp}
              onChange={(e) => setBulkOp(e.target.value as BulkPriceOp)}
              className="px-2 py-1 rounded bg-neutral-900 border border-neutral-700 text-white"
            >
              <option value="add_amt">+ Increase by ₹</option>
              <option value="sub_amt">− Decrease by ₹</option>
              <option value="add_pct">+ Increase by %</option>
              <option value="sub_pct">− Decrease by %</option>
              <option value="set_exact">= Set exact ₹</option>
            </select>
            <input
              type="number"
              min={0}
              step="1"
              value={bulkVal}
              onChange={(e) => setBulkVal(e.target.value)}
              placeholder="Amount"
              className="w-24 px-2 py-1 rounded bg-neutral-900 border border-neutral-700 text-white"
            />
            <button
              type="button"
              onClick={applyBulkPriceAdjustment}
              className="px-3 py-1 rounded bg-white text-black font-bold cursor-pointer hover:bg-neutral-200"
            >
              Preview Adjust
            </button>
          </div>
        </div>
      )}

      {/* Preview Changes Panel (Inline Editing) */}
      {showPreview && dirtyRows.length > 0 && (
        <div className="bg-amber-50 border border-amber-300 rounded-xl p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-amber-950">
              Preview Changes ({dirtyRows.length} variant{dirtyRows.length === 1 ? "" : "s"})
            </h2>
            {hasValidationErrors && (
              <span className="text-xs font-bold text-red-700">
                Validation errors found — fix before saving
              </span>
            )}
          </div>
          <div className="max-h-56 overflow-y-auto bg-white rounded-lg border border-amber-200 divide-y divide-neutral-100 text-xs">
            {preparedEdits.map((e) => {
              const orig = rowById.get(e.variant_id);
              const oldEffective = orig?.price_override_ex_gst ?? orig?.calculated_selling_price ?? null;
              const diff =
                oldEffective != null && e.price_override_ex_gst != null
                  ? e.price_override_ex_gst - oldEffective
                  : null;
              const belowCostWarn =
                orig?.manufacturing_cost != null &&
                e.price_override_ex_gst != null &&
                e.price_override_ex_gst < orig.manufacturing_cost;
              const switchingToManual =
                orig?.price_override_ex_gst == null && e.price_override_ex_gst != null;
              return (
                <div key={e.variant_id} className="px-3 py-2 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="font-mono font-bold text-neutral-800">{orig?.variant_code ?? e.variant_id}</span>
                    {orig && (
                      <span className="block text-[10px] text-neutral-500">
                        {orig.product_name} · {orig.frame_material} · {orig.surface_label ?? "Default"} · {orig.size_label}
                      </span>
                    )}
                  </div>
                  <span className="text-neutral-600 text-right">
                    {oldEffective != null ? `₹${oldEffective}` : "Unset"} →{" "}
                    <strong className={e.invalidPrice ? "text-red-700" : "text-black"}>
                      {e.invalidPrice ? "INVALID" : e.price_override_ex_gst != null ? `₹${e.price_override_ex_gst}` : "clear"}
                    </strong>
                    {diff != null && diff !== 0 && (
                      <span className={`ml-1 font-semibold ${diff > 0 ? "text-emerald-700" : "text-amber-700"}`}>
                        ({diff > 0 ? `+₹${diff}` : `-₹${Math.abs(diff)}`})
                      </span>
                    )}
                    {switchingToManual && (
                      <span className="ml-1.5 text-[10px] font-semibold text-blue-700">Auto→Manual</span>
                    )}
                    {belowCostWarn && (
                      <span className="ml-1.5 text-[10px] font-bold text-red-700">Below cost ₹{orig?.manufacturing_cost}!</span>
                    )}
                    <span className="block text-[10px] text-neutral-500">
                      {e.availability} · {e.status} · {e.is_active ? "Active" : "Inactive"}
                    </span>
                  </span>
                </div>
              );
            })}
          </div>
          {needsLargeConfirm && (
            <label className="inline-flex items-center gap-2 text-xs font-semibold text-amber-950 cursor-pointer">
              <input
                type="checkbox"
                checked={confirmLarge}
                onChange={(e) => setConfirmLarge(e.target.checked)}
                className="accent-black size-4"
              />
              I confirm applying {preparedEdits.length} bulk updates (snapshots saved automatically).
            </label>
          )}
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={saving || hasValidationErrors || (needsLargeConfirm && !confirmLarge)}
              onClick={handleSaveConfirmed}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#111111] text-white text-xs font-bold disabled:opacity-40 cursor-pointer"
            >
              {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
              Confirm &amp; Save All Changes
            </button>
          </div>
        </div>
      )}

      {/* CSV Import Preview Panel */}
      {csvPreview && (
        <div className="bg-blue-50 border border-blue-300 rounded-xl p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-blue-950">
              CSV Import Preview: {csvPreview.filter((r) => !r.error).length} valid ·{" "}
              {csvPreview.filter((r) => r.error).length} error(s)
            </h2>
            <button
              type="button"
              onClick={() => setCsvPreview(null)}
              className="text-xs font-semibold text-blue-800 underline cursor-pointer"
            >
              Cancel
            </button>
          </div>
          <div className="max-h-60 overflow-auto bg-white rounded-lg border border-blue-200">
            <table className="w-full text-left text-xs">
              <thead className="bg-neutral-50 border-b text-[10px] uppercase text-neutral-500">
                <tr>
                  <th className="px-3 py-2">Row</th>
                  <th className="px-3 py-2">Variant Code</th>
                  <th className="px-3 py-2">Old ₹</th>
                  <th className="px-3 py-2">New ₹</th>
                  <th className="px-3 py-2">Status</th>
                  <th className="px-3 py-2">Validation</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100">
                {csvPreview.map((r) => (
                  <tr key={r.rowNumber}>
                    <td className="px-3 py-1.5 font-mono">{r.rowNumber}</td>
                    <td className="px-3 py-1.5 font-mono font-bold">{r.variant_code}</td>
                    <td className="px-3 py-1.5">{r.old_price ?? "—"}</td>
                    <td className="px-3 py-1.5 font-bold">{r.new_price ?? "—"}</td>
                    <td className="px-3 py-1.5">{r.status} / {r.is_active ? "Active" : "Off"}</td>
                    <td className="px-3 py-1.5">
                      {r.error ? (
                        <span className="text-red-700 font-semibold">{r.error}</span>
                      ) : (
                        <span className="text-emerald-700 font-semibold">Valid</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {csvPreview.filter((r) => !r.error).length > 10 && (
            <label className="inline-flex items-center gap-2 text-xs font-semibold text-blue-950 cursor-pointer">
              <input
                type="checkbox"
                checked={csvConfirm}
                onChange={(e) => setCsvConfirm(e.target.checked)}
                className="accent-black size-4"
              />
              I reviewed the diff above and confirm importing {csvPreview.filter((r) => !r.error).length} valid row(s).
            </label>
          )}
          <button
            type="button"
            disabled={
              csvWorking ||
              csvPreview.filter((r) => !r.error).length === 0 ||
              (csvPreview.filter((r) => !r.error).length > 10 && !csvConfirm)
            }
            onClick={handleApplyCsv}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#111111] text-white text-xs font-bold disabled:opacity-40 cursor-pointer"
          >
            {csvWorking ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />}
            Apply Valid CSV Rows
          </button>
        </div>
      )}

      {/* Excel-Style Variant Matrix */}
      <div className="bg-white rounded-xl border border-neutral-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead className="bg-neutral-50 border-b border-neutral-200 text-[10px] uppercase tracking-wider text-neutral-500">
              <tr>
                <th className="pl-3 pr-2 py-2.5 w-8">
                  <input
                    type="checkbox"
                    checked={allSelected}
                    aria-label="Select all visible variants"
                    onChange={() => setSelectedIds(allSelected ? [] : rows.map((r) => r.variant_id))}
                    className="size-4 accent-black"
                  />
                </th>
                <th className="px-2.5 py-2.5">Product / Variant SKU</th>
                <th className="px-2.5 py-2.5">Frame / Surface / Size</th>
                <th className="px-2.5 py-2.5">Std vs Prem</th>
                <th className="px-2.5 py-2.5">Manual ₹ (Ex-GST)</th>
                <th className="px-2.5 py-2.5">Availability</th>
                <th className="px-2.5 py-2.5">Status</th>
                <th className="px-2.5 py-2.5">Active</th>
                <th className="px-2.5 py-2.5">Flags</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100">
              {rows.map((r) => {
                const edit = edits[r.variant_id];
                const priceVal =
                  edit?.price ??
                  (r.price_override_ex_gst != null ? String(r.price_override_ex_gst) : "");
                const availVal = edit?.availability ?? r.availability;
                const statusVal = edit?.status ?? r.status;
                const activeVal = edit?.is_active ?? r.is_active;

                return (
                  <tr key={r.variant_id} className={edit ? "bg-amber-50/40" : activeVal ? "bg-white" : "bg-neutral-50/70"}>
                    <td className="pl-3 pr-2 py-2">
                      <input
                        type="checkbox"
                        checked={selectedIds.includes(r.variant_id)}
                        aria-label={`Select ${r.variant_code}`}
                        onChange={() =>
                          setSelectedIds((prev) =>
                            prev.includes(r.variant_id)
                              ? prev.filter((id) => id !== r.variant_id)
                              : [...prev, r.variant_id]
                          )
                        }
                        className="size-4 accent-black"
                      />
                    </td>
                    <td className="px-2.5 py-2 min-w-[200px]">
                      <Link
                        href={`/admin/products/${r.product_id}`}
                        className="font-semibold text-[#111111] hover:underline block truncate max-w-[220px]"
                      >
                        {r.product_name}
                      </Link>
                      <span className="font-mono text-[10px] text-neutral-500 block truncate max-w-[220px]">
                        {r.variant_code}
                      </span>
                    </td>
                    <td className="px-2.5 py-2 whitespace-nowrap text-neutral-700">
                      <span className="font-bold">{r.frame_material}</span> · {r.build_label}
                      <span className="block text-[11px] text-neutral-500">
                        {r.surface_label ?? "Default"} · {r.size_label}
                      </span>
                    </td>
                    <td className="px-2.5 py-2 whitespace-nowrap text-[11px] text-neutral-600">
                      {r.compare_standard_price != null || r.compare_premium_price != null ? (
                        <div>
                          <span>Std: {r.compare_standard_price != null ? `₹${r.compare_standard_price}` : "—"}</span>
                          <span className="block">Prem: {r.compare_premium_price != null ? `₹${r.compare_premium_price}` : "—"}</span>
                        </div>
                      ) : (
                        "—"
                      )}
                    </td>
                    <td className="px-2.5 py-2 min-w-[120px]">
                      <input
                        type="number"
                        min={0}
                        step="1"
                        placeholder={r.calculated_selling_price != null ? `Auto ₹${r.calculated_selling_price}` : "Unset"}
                        value={priceVal}
                        onChange={(e) => patchRow(r, { price: e.target.value })}
                        className="w-28 px-2 py-1.5 rounded border border-neutral-300 font-bold text-[#111111] bg-white"
                      />
                    </td>
                    <td className="px-2.5 py-2">
                      <select
                        value={availVal}
                        onChange={(e) =>
                          patchRow(r, { availability: e.target.value as PricingManagerRow["availability"] })
                        }
                        className="px-2 py-1.5 rounded border border-neutral-300 bg-white"
                      >
                        <option value="MADE_TO_ORDER">Made to Order</option>
                        <option value="IN_STOCK">In Stock</option>
                        <option value="QUOTE_ONLY">Quote Only</option>
                        <option value="UNAVAILABLE">Unavailable</option>
                      </select>
                    </td>
                    <td className="px-2.5 py-2">
                      <select
                        value={statusVal}
                        onChange={(e) =>
                          patchRow(r, { status: e.target.value as PricingManagerRow["status"] })
                        }
                        className="px-2 py-1.5 rounded border border-neutral-300 bg-white font-semibold"
                      >
                        <option value="PUBLISHED">Published</option>
                        <option value="DRAFT">Draft</option>
                      </select>
                    </td>
                    <td className="px-2.5 py-2 text-center">
                      <input
                        type="checkbox"
                        checked={activeVal}
                        aria-label={`Active ${r.variant_code}`}
                        onChange={(e) => patchRow(r, { is_active: e.target.checked })}
                        className="size-4 accent-black"
                      />
                    </td>
                    <td className="px-2.5 py-2 min-w-[140px]">
                      <div className="flex flex-wrap gap-1">
                        {r.issues.map((issue) => {
                          const meta = ISSUE_LABELS[issue];
                          if (!meta) return null;
                          return (
                            <span
                              key={issue}
                              className={`text-[9px] font-bold px-1.5 py-0.5 rounded border ${meta.cls}`}
                            >
                              {meta.label}
                            </span>
                          );
                        })}
                      </div>
                    </td>
                  </tr>
                );
              })}
              {rows.length === 0 && (
                <tr>
                  <td colSpan={9} className="px-4 py-8 text-center text-neutral-500">
                    No variants match these filters.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Pricing Change History */}
      <details className="bg-white rounded-xl border border-neutral-200 p-4">
        <summary className="cursor-pointer flex items-center gap-2 text-xs font-bold text-[#111111]">
          <History className="w-4 h-4" />
          Recent Pricing &amp; Product Change History ({recentHistory.length})
        </summary>
        {recentHistory.length === 0 ? (
          <p className="text-xs text-neutral-500 mt-3">No revision history entries found yet.</p>
        ) : (
          <ul className="mt-3 divide-y divide-neutral-100 text-xs">
            {recentHistory.map((h) => (
              <li key={h.id} className="py-2 flex flex-wrap justify-between gap-2">
                <span>
                  <strong className="font-mono">{h.sku}</strong> — {h.summary}
                </span>
                <span className="text-neutral-500 flex items-center gap-2">
                  <span>
                    {h.actor_email} · {String(h.created_at).slice(0, 16).replace("T", " ")}
                  </span>
                  {h.product_id && (
                    <Link
                      href={`/admin/products/${h.product_id}#revisions`}
                      className="font-semibold text-neutral-900 underline"
                    >
                      Undo / View
                    </Link>
                  )}
                </span>
              </li>
            ))}
          </ul>
        )}
      </details>
    </div>
  );
}
