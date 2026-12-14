"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ArrowDown, ArrowUp, Check, Loader2, Pencil, Plus, Power, Trash2, X } from "lucide-react";
import {
  SUPPORTED_CATEGORY_PRODUCT_TYPES,
  type CatalogCategoryConfig,
  type SupportedCategoryProductType,
} from "@/lib/catalogCategories";
import {
  addCategoryAction,
  deleteUnusedCategoryAction,
  moveCategoryOrderAction,
  toggleCategoryActiveAction,
  updateCategoryAction,
  type CategoryActionState,
} from "./category-actions";

export default function CategoryManager({
  categories,
  productCounts,
}: {
  categories: CatalogCategoryConfig[];
  productCounts: Record<string, number>;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [feedback, setFeedback] = useState<CategoryActionState | null>(null);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const [editType, setEditType] = useState<SupportedCategoryProductType>("CHAIR");
  const [editPrefix, setEditPrefix] = useState("");

  const [newName, setNewName] = useState("");
  const [newType, setNewType] = useState<SupportedCategoryProductType>("CHAIR");
  const [newPrefix, setNewPrefix] = useState("");

  function startEdit(cat: CatalogCategoryConfig) {
    setEditingId(cat.id);
    setEditName(cat.name);
    setEditType(cat.product_type);
    setEditPrefix(cat.sku_prefix);
    setFeedback(null);
  }

  function runAction(fn: () => Promise<CategoryActionState>) {
    setFeedback(null);
    startTransition(async () => {
      const res = await fn();
      setFeedback(res);
      if (res.ok) {
        setEditingId(null);
        router.refresh();
      }
    });
  }

  return (
    <section
      id="categories"
      className="bg-white rounded-xl border border-neutral-200 p-5 space-y-4"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-black text-[#111111] tracking-tight">
            Product Categories
          </h2>
          <p className="text-xs text-neutral-500 mt-1 max-w-2xl">
            Add, rename, activate/deactivate, and reorder categories cleanly. Material selection (Mild Steel / Stainless Steel) stays independent inside every product.
          </p>
        </div>
        <span className="text-[11px] font-semibold text-neutral-500 bg-neutral-100 px-2.5 py-1 rounded">
          {categories.filter((c) => c.is_active).length} active / {categories.length} total
        </span>
      </div>

      {feedback && (feedback.error || feedback.message) && (
        <div
          aria-live="polite"
          className={`px-3 py-2 rounded-lg text-xs font-medium border ${
            feedback.error
              ? "bg-red-50 text-red-800 border-red-200"
              : "bg-emerald-50 text-emerald-800 border-emerald-200"
          }`}
        >
          {feedback.error ?? feedback.message}
        </div>
      )}

      <div className="divide-y divide-neutral-100 border border-neutral-200 rounded-lg overflow-hidden">
        {categories.map((cat, idx) => {
          const isEditing = editingId === cat.id;
          const count = productCounts[cat.id] ?? 0;
          const typeLabel =
            SUPPORTED_CATEGORY_PRODUCT_TYPES.find((t) => t.value === cat.product_type)?.label ??
            cat.product_type;

          return (
            <div
              key={cat.id}
              className={`px-4 py-3 flex flex-wrap items-center justify-between gap-3 ${
                cat.is_active ? "bg-white" : "bg-neutral-50 text-neutral-500"
              }`}
            >
              {isEditing ? (
                <div className="flex flex-wrap items-center gap-2 flex-1">
                  <input
                    type="text"
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    placeholder="Category name"
                    className="px-2.5 py-1.5 rounded border border-neutral-300 text-xs font-semibold min-w-[160px]"
                  />
                  <select
                    value={editType}
                    onChange={(e) => setEditType(e.target.value as SupportedCategoryProductType)}
                    className="px-2.5 py-1.5 rounded border border-neutral-300 text-xs bg-white"
                  >
                    {SUPPORTED_CATEGORY_PRODUCT_TYPES.map((t) => (
                      <option key={t.value} value={t.value}>
                        {t.label}
                      </option>
                    ))}
                  </select>
                  <input
                    type="text"
                    value={editPrefix}
                    onChange={(e) => setEditPrefix(e.target.value.toUpperCase())}
                    placeholder="SKU Prefix"
                    className="px-2.5 py-1.5 rounded border border-neutral-300 text-xs font-mono w-28"
                  />
                  <button
                    type="button"
                    disabled={pending}
                    onClick={() =>
                      runAction(() =>
                        updateCategoryAction({
                          id: cat.id,
                          name: editName,
                          product_type: editType,
                          sku_prefix: editPrefix,
                        })
                      )
                    }
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded bg-[#111111] text-white text-xs font-bold hover:bg-black disabled:opacity-50"
                  >
                    <Check className="w-3.5 h-3.5" /> Save
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditingId(null)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded border border-neutral-300 text-xs font-medium text-neutral-700 hover:bg-neutral-100"
                  >
                    <X className="w-3.5 h-3.5" /> Cancel
                  </button>
                </div>
              ) : (
                <>
                  <div className="flex flex-wrap items-center gap-2.5 min-w-0">
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        disabled={pending || idx === 0}
                        onClick={() => runAction(() => moveCategoryOrderAction(cat.id, "up"))}
                        aria-label={`Move ${cat.name} up`}
                        className="p-1 rounded border border-neutral-200 hover:bg-neutral-100 disabled:opacity-30"
                      >
                        <ArrowUp className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        disabled={pending || idx === categories.length - 1}
                        onClick={() => runAction(() => moveCategoryOrderAction(cat.id, "down"))}
                        aria-label={`Move ${cat.name} down`}
                        className="p-1 rounded border border-neutral-200 hover:bg-neutral-100 disabled:opacity-30"
                      >
                        <ArrowDown className="w-3 h-3" />
                      </button>
                    </div>
                    <div>
                      <span className="text-sm font-bold text-neutral-900">{cat.name}</span>
                      <span className="ml-2 text-[10px] font-semibold px-2 py-0.5 rounded bg-neutral-100 text-neutral-600">
                        {typeLabel}
                      </span>
                      <span className="ml-1.5 text-[10px] font-mono text-neutral-400">
                        {cat.sku_prefix}
                      </span>
                      {!cat.is_active && (
                        <span className="ml-1.5 text-[10px] font-bold uppercase text-amber-700 bg-amber-50 border border-amber-200 px-1.5 py-0.5 rounded">
                          Inactive
                        </span>
                      )}
                      {count > 0 && (
                        <span className="ml-2 text-[11px] text-neutral-500">
                          {count} {count === 1 ? "product" : "products"}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={pending}
                      onClick={() => startEdit(cat)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-neutral-200 text-xs font-medium text-neutral-700 hover:bg-neutral-100"
                    >
                      <Pencil className="w-3 h-3" /> Rename
                    </button>
                    <button
                      type="button"
                      disabled={pending}
                      onClick={() => runAction(() => toggleCategoryActiveAction(cat.id))}
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded border text-xs font-medium ${
                        cat.is_active
                          ? "border-neutral-200 text-neutral-700 hover:bg-neutral-100"
                          : "border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100"
                      }`}
                    >
                      <Power className="w-3 h-3" />
                      {cat.is_active ? "Deactivate" : "Activate"}
                    </button>
                    <button
                      type="button"
                      disabled={pending || count > 0}
                      title={
                        count > 0
                          ? `Cannot delete while ${count} product(s) reference this category`
                          : "Remove unused category"
                      }
                      onClick={() => runAction(() => deleteUnusedCategoryAction(cat.id))}
                      className="inline-flex items-center gap-1 px-2 py-1 rounded border border-neutral-200 text-xs text-red-600 hover:bg-red-50 disabled:opacity-35 disabled:cursor-not-allowed"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                </>
              )}
            </div>
          );
        })}
      </div>

      {/* Add Category Row */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          runAction(async () => {
            const res = await addCategoryAction({
              name: newName,
              product_type: newType,
              sku_prefix: newPrefix,
            });
            if (res.ok) {
              setNewName("");
              setNewPrefix("");
            }
            return res;
          });
        }}
        className="pt-2 border-t border-neutral-100 flex flex-wrap items-end gap-2.5"
      >
        <label className="text-xs font-semibold text-neutral-700">
          Add New Category
          <input
            type="text"
            required
            minLength={2}
            maxLength={60}
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="e.g. Institutional Workstations"
            className="mt-1 block px-3 py-1.5 rounded-lg border border-neutral-300 text-xs font-normal min-w-[210px]"
          />
        </label>
        <label className="text-xs font-semibold text-neutral-700">
          Configuration System
          <select
            value={newType}
            onChange={(e) => setNewType(e.target.value as SupportedCategoryProductType)}
            className="mt-1 block px-3 py-1.5 rounded-lg border border-neutral-300 text-xs font-normal bg-white"
          >
            {SUPPORTED_CATEGORY_PRODUCT_TYPES.map((t) => (
              <option key={t.value} value={t.value}>
                {t.label}
              </option>
            ))}
          </select>
        </label>
        <label className="text-xs font-semibold text-neutral-700">
          SKU Prefix (optional)
          <input
            type="text"
            maxLength={16}
            value={newPrefix}
            onChange={(e) => setNewPrefix(e.target.value.toUpperCase())}
            placeholder="Auto e.g. SANRA-IW"
            className="mt-1 block px-3 py-1.5 rounded-lg border border-neutral-300 text-xs font-mono font-normal w-36"
          />
        </label>
        <button
          type="submit"
          disabled={pending}
          className="inline-flex items-center gap-1.5 px-4 py-1.5 min-h-[34px] rounded-lg bg-[#111111] text-white text-xs font-bold uppercase tracking-wider hover:bg-black disabled:opacity-50"
        >
          {pending ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Plus className="w-3.5 h-3.5" />}
          Add Category
        </button>
      </form>
    </section>
  );
}
