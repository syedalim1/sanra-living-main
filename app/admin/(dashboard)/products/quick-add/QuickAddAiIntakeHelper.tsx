"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { AlertTriangle, Sparkles } from "lucide-react";
import {
  findDuplicateCandidates,
  parseQuickIntakePrompt,
} from "@/lib/admin/productIntake";

export default function QuickAddAiIntakeHelper({
  categories,
  existingProducts,
}: {
  categories: string[];
  existingProducts: Array<{ id: string; sku: string; name: string; category: string }>;
}) {
  const [prompt, setPrompt] = useState("");
  const [lookupName, setLookupName] = useState("");

  const suggestion = useMemo(
    () => parseQuickIntakePrompt(prompt, categories),
    [prompt, categories]
  );

  const duplicates = useMemo(
    () =>
      findDuplicateCandidates(
        suggestion?.name || lookupName,
        "",
        existingProducts
      ),
    [suggestion?.name, lookupName, existingProducts]
  );

  return (
    <div className="bg-white border border-neutral-200 rounded-xl p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-neutral-700" />
          <h2 className="text-sm font-semibold text-neutral-950">
            Quick Intake &amp; Duplicate Check
          </h2>
        </div>
        <span className="text-[10px] font-medium px-2 py-0.5 rounded bg-neutral-100 text-neutral-600">
          Deterministic helper · Review before saving
        </span>
      </div>

      <p className="text-xs text-neutral-500">
        Paste short product notes (e.g. <span className="font-mono text-neutral-800">&quot;Classic dining chair, MS, Particle Board, ₹1,400 + GST&quot;</span>) to generate editable title, description, SEO fields, and check for duplicate designs. Zero specs, costs, or warranties are invented.
      </p>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
        <textarea
          rows={2}
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          placeholder="Paste quick product instructions from WhatsApp or ChatGPT..."
          className="w-full px-3 py-2 rounded-lg border border-neutral-300 text-xs focus:outline-none focus:border-neutral-950"
        />
        <input
          type="text"
          value={lookupName}
          onChange={(e) => setLookupName(e.target.value)}
          placeholder="Or type a product name to check duplicates..."
          className="w-full h-10 px-3 py-2 rounded-lg border border-neutral-300 text-xs focus:outline-none focus:border-neutral-950 self-start"
        />
      </div>

      {suggestion && (
        <div className="rounded-lg border border-neutral-200 bg-neutral-50 p-3 grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
          <div>
            <span className="text-[10px] font-semibold uppercase text-neutral-500 block">Suggested Title</span>
            <strong className="text-neutral-950">{suggestion.name || "—"}</strong>
          </div>
          <div>
            <span className="text-[10px] font-semibold uppercase text-neutral-500 block">Detected Fields</span>
            <span className="text-neutral-800">
              {suggestion.category || "Category?"} ·{" "}
              {suggestion.frameMaterials.length > 0 ? suggestion.frameMaterials.join(" / ") : "MS/SS?"} ·{" "}
              {suggestion.surfaceCode || "Surface?"} ·{" "}
              {suggestion.priceExGst != null ? `₹${suggestion.priceExGst} ex-GST` : "Price?"}
            </span>
          </div>
          <div className="sm:col-span-2">
            <span className="text-[10px] font-semibold uppercase text-neutral-500 block">Suggested Description</span>
            <p className="text-neutral-700">{suggestion.description}</p>
          </div>
          <div className="sm:col-span-2">
            <span className="text-[10px] font-semibold uppercase text-neutral-500 block">Suggested SEO Title</span>
            <p className="text-neutral-700">{suggestion.seoTitle}</p>
          </div>
        </div>
      )}

      {duplicates.length > 0 && (
        <div className="rounded-lg border border-amber-300 bg-amber-50 p-3 space-y-2">
          <p className="text-xs font-semibold text-amber-950 inline-flex items-center gap-1.5">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            Possible existing design(s) found — never auto-merged:
          </p>
          <ul className="space-y-1.5 text-xs">
            {duplicates.map((d) => (
              <li key={d.id} className="flex flex-wrap items-center justify-between gap-2 bg-white rounded-md border border-amber-200 px-3 py-2">
                <span>
                  <strong className="font-mono">{d.sku}</strong> · {d.name}{" "}
                  <span className="text-neutral-500">({d.category} — {d.reason})</span>
                </span>
                <div className="flex gap-2">
                  <Link
                    href={`/admin/products/${d.id}`}
                    className="font-semibold text-neutral-950 underline"
                  >
                    Open Existing
                  </Link>
                  <Link
                    href={`/admin/products/${d.id}#configurations`}
                    className="font-semibold text-emerald-800 underline"
                  >
                    Add Missing Variant
                  </Link>
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
