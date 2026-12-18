"use client";

import { useActionState } from "react";
import Link from "next/link";
import { CheckCircle2, Download, Loader2, Upload } from "lucide-react";
import {
  applyCatalogBulkAction,
  previewCatalogBulkAction,
  type CatalogBulkActionState,
} from "./actions";

const initialState: CatalogBulkActionState = {};

export default function BulkCatalogClient() {
  const [previewState, previewAction, previewing] = useActionState(
    previewCatalogBulkAction,
    initialState
  );
  const [applyState, applyAction, applying] = useActionState(
    applyCatalogBulkAction,
    initialState
  );

  const preview = previewState.preview;
  const validParsedRows =
    preview?.rows.flatMap((r) => (r.parsed ? [r.parsed] : [])) ?? [];

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-xl border border-neutral-200 p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h2 className="text-sm font-bold text-[#111111]">
              Step 1 — Download Catalogue CSV Template
            </h2>
            <p className="text-xs text-neutral-500 mt-1">
              Import multiple products, dimensions, configurable warranty periods/terms, build grades, sizes, and initial manufacturing costs. All newly created items start safely as Drafts.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <a
              href="/api/admin/products/export-csv"
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-neutral-300 bg-white text-xs font-bold text-neutral-800 hover:bg-neutral-50"
            >
              <Download className="w-4 h-4" />
              Export Live CSV
            </a>
            <a
              href="/api/admin/products/bulk-template"
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-neutral-300 bg-white text-xs font-bold text-neutral-800 hover:bg-neutral-50"
            >
              <Download className="w-4 h-4" />
              Download CSV Template
            </a>
          </div>
        </div>

        <form action={previewAction} className="pt-3 border-t border-neutral-100 space-y-3">
          <label className="block text-xs font-bold text-neutral-700">
            Step 2 — Upload CSV to Preview &amp; Validate
          </label>
          <div className="flex flex-col sm:flex-row gap-3">
            <input
              type="file"
              name="file"
              accept=".csv,text/csv"
              required
              className="block w-full text-xs text-neutral-600 file:mr-3 file:py-2 file:px-3 file:rounded-lg file:border file:border-neutral-300 file:text-xs file:font-bold file:bg-neutral-50 file:text-neutral-800 hover:file:bg-neutral-100"
            />
            <button
              type="submit"
              disabled={previewing}
              className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-[#111111] text-white text-xs font-bold hover:bg-neutral-800 disabled:opacity-50 shrink-0"
            >
              {previewing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
              Preview &amp; Validate
            </button>
          </div>
        </form>

        {previewState.error && (
          <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
            {previewState.error}
          </div>
        )}
        {applyState.error && (
          <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
            {applyState.error}
          </div>
        )}
        {applyState.ok && applyState.importedProducts != null && (
          <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-900 flex flex-wrap items-center justify-between gap-3">
            <span className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              Imported {applyState.importedProducts} product(s) and generated{" "}
              {applyState.generatedVariants ?? 0} draft variant(s). Upload photos and preview drafts before publishing.
            </span>
            <Link
              href="/admin/products"
              className="px-3 py-1.5 rounded-lg bg-emerald-800 text-white text-[10px] font-bold uppercase tracking-wider"
            >
              View Products
            </Link>
          </div>
        )}
      </div>

      {preview && !applyState.ok && (
        <div className="bg-white rounded-xl border border-neutral-200 p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div>
              <h2 className="text-sm font-bold text-[#111111]">
                Step 3 — Preview: {preview.filename}
              </h2>
              <p className="text-xs text-neutral-500 mt-1">
                {preview.valid_rows} valid · {preview.invalid_rows} invalid · {preview.total_rows} total rows
              </p>
            </div>
            {validParsedRows.length > 0 && (
              <form action={applyAction}>
                <input type="hidden" name="rows_json" value={JSON.stringify(validParsedRows)} />
                <button
                  type="submit"
                  disabled={applying}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-emerald-700 text-white text-xs font-bold hover:bg-emerald-800 disabled:opacity-50"
                >
                  {applying && <Loader2 className="w-4 h-4 animate-spin" />}
                  Import {validParsedRows.length} Product(s) as Drafts
                </button>
              </form>
            )}
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-neutral-200 text-neutral-500 uppercase text-[10px]">
                  <th className="py-2 pr-3">Row</th>
                  <th className="py-2 pr-3">SKU</th>
                  <th className="py-2 pr-3">Name</th>
                  <th className="py-2 pr-3">Type / Mat</th>
                  <th className="py-2 pr-3">Action</th>
                  <th className="py-2 pr-3">Variants</th>
                  <th className="py-2 pr-3">Cost</th>
                  <th className="py-2">Validation</th>
                </tr>
              </thead>
              <tbody>
                {preview.rows.map((row) => (
                  <tr key={row.row_number} className="border-b border-neutral-100">
                    <td className="py-2 pr-3 font-mono">{row.row_number}</td>
                    <td className="py-2 pr-3 font-mono font-bold">{row.sku || "—"}</td>
                    <td className="py-2 pr-3">{row.name || "—"}</td>
                    <td className="py-2 pr-3">{row.product_type} · {row.frame_material}</td>
                    <td className="py-2 pr-3">
                      <span className="px-2 py-0.5 rounded bg-neutral-100 text-[10px] font-bold">
                        {row.action}
                      </span>
                    </td>
                    <td className="py-2 pr-3">{row.variant_count}</td>
                    <td className="py-2 pr-3">
                      {row.manufacturing_cost != null ? `₹${row.manufacturing_cost}` : "—"}
                    </td>
                    <td className="py-2">
                      {row.validation_error ? (
                        <span className="text-red-600 font-medium">{row.validation_error}</span>
                      ) : (
                        <span className="text-emerald-700 font-semibold">Valid</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
