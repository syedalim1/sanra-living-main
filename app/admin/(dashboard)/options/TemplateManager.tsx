"use client";

import { useActionState } from "react";
import { Loader2, Plus, Trash2 } from "lucide-react";
import type { ProductConfigTemplate } from "@/lib/productTemplates";
import {
  deleteProductTemplateAction,
  saveProductTemplateAction,
  type TemplateActionState,
} from "./template-actions";

const initialState: TemplateActionState = {};

export default function TemplateManager({
  templates,
  categoryNames,
}: {
  templates: ProductConfigTemplate[];
  categoryNames: string[];
}) {
  const [saveState, saveAction, saving] = useActionState(saveProductTemplateAction, initialState);
  const [delState, delAction, deleting] = useActionState(deleteProductTemplateAction, initialState);

  return (
    <section className="bg-white rounded-xl border border-neutral-200 overflow-hidden">
      <div className="px-5 py-4 border-b border-neutral-200 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-bold text-[#111111]">
            Reusable Product Configuration Templates
          </h2>
          <p className="text-xs text-neutral-500 mt-0.5">
            Save category + frame material + surface + size presets so new products launch in seconds.
          </p>
        </div>
      </div>

      <div className="p-5 space-y-5">
        {(saveState.error || delState.error) && (
          <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
            {saveState.error || delState.error}
          </p>
        )}
        {(saveState.message || delState.message) && (
          <p className="text-xs text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-2">
            {saveState.message || delState.message}
          </p>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {templates.map((tpl) => (
            <div
              key={tpl.id}
              className="rounded-xl border border-neutral-200 p-4 flex items-start justify-between gap-3 bg-neutral-50/50"
            >
              <div className="space-y-1 min-w-0">
                <p className="text-xs font-bold text-[#111111] truncate">{tpl.name}</p>
                <p className="text-[11px] text-neutral-600">
                  {tpl.category} · Frames: {tpl.frame_materials.join(", ")} · Sizes:{" "}
                  {tpl.sizes.join(", ")}
                  {tpl.moq_qty ? ` · MOQ: ${tpl.moq_qty}` : ""}
                </p>
                {tpl.surface_codes.length > 0 && (
                  <p className="text-[11px] text-neutral-500">
                    Surfaces: {tpl.surface_codes.join(", ")}
                  </p>
                )}
              </div>
              <form action={delAction}>
                <input type="hidden" name="id" value={tpl.id} />
                <button
                  type="submit"
                  disabled={deleting}
                  title="Remove template"
                  className="p-1.5 text-neutral-400 hover:text-red-600"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </form>
            </div>
          ))}
        </div>

        <form action={saveAction} className="border-t border-neutral-200 pt-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
          <label className="block space-y-1">
            <span className="font-bold text-neutral-700">Template Name</span>
            <input
              name="name"
              required
              placeholder="e.g., SS Hostel Dining Table"
              className="w-full px-3 py-2 rounded-lg border border-neutral-300"
            />
          </label>
          <label className="block space-y-1">
            <span className="font-bold text-neutral-700">Category</span>
            <select
              name="category"
              defaultValue={categoryNames[0] ?? "Tables"}
              className="w-full px-3 py-2 rounded-lg border border-neutral-300 bg-white"
            >
              {categoryNames.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </label>
          <div className="space-y-1">
            <span className="block font-bold text-neutral-700">Frame Materials</span>
            <div className="flex items-center gap-4 py-1.5">
              <label className="inline-flex items-center gap-1.5">
                <input type="checkbox" name="frame_materials" value="MS" defaultChecked className="accent-black" />
                <span>MS</span>
              </label>
              <label className="inline-flex items-center gap-1.5">
                <input type="checkbox" name="frame_materials" value="SS" defaultChecked className="accent-black" />
                <span>SS</span>
              </label>
            </div>
          </div>
          <label className="block space-y-1">
            <span className="font-bold text-neutral-700">Surface Codes (comma separated)</span>
            <input
              name="surface_codes"
              placeholder="RUBBERWOOD, PARTICLE_BOARD"
              className="w-full px-3 py-2 rounded-lg border border-neutral-300"
            />
          </label>
          <label className="block space-y-1">
            <span className="font-bold text-neutral-700">Sizes (comma separated)</span>
            <input
              name="sizes"
              defaultValue="STANDARD"
              placeholder="STANDARD or 3x2, 4x2"
              className="w-full px-3 py-2 rounded-lg border border-neutral-300"
            />
          </label>
          <label className="block space-y-1">
            <span className="font-bold text-neutral-700">Suggested MOQ (optional)</span>
            <input
              name="moq_qty"
              type="number"
              min={1}
              placeholder="10"
              className="w-full px-3 py-2 rounded-lg border border-neutral-300"
            />
          </label>
          <div className="sm:col-span-2 lg:col-span-3">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#111111] text-white font-bold hover:bg-black disabled:opacity-50"
            >
              {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Plus className="w-3.5 h-3.5" />}
              Save Template
            </button>
          </div>
        </form>
      </div>
    </section>
  );
}
