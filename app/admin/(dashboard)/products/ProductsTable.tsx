"use client";

import { adminImageUrl } from "@/lib/media/paths";

import { useState, useActionState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Loader2, Pencil, Archive, Trash2, PackageOpen, ExternalLink, Copy } from "lucide-react";
import { productPath } from "@/lib/site";
import AdminToast, { type ToastKind } from "@/components/admin/Toast";
import {
  archiveProductAction,
  bulkSetProductsActiveAction,
  deleteProductAction,
  duplicateProductAction,
  toggleProductActiveAction,
} from "@/app/admin/(dashboard)/products/actions";
import { formatINR } from "@/lib/format";
import type { AdminActionResult, AdminProduct } from "@/lib/admin/product-types";

const initialState: AdminActionResult = {};

function ActiveToggle({ product }: { product: AdminProduct }) {
  const router = useRouter();
  const [state, formAction, pending] = useActionState(
    async (previous: AdminActionResult, formData: FormData) => {
      const result = await toggleProductActiveAction(previous, formData);
      if (result.ok) {
        router.refresh();
      }
      return result;
    },
    initialState
  );

  const active = product.is_active;

  return (
    <div>
      <form action={formAction}>
        <input type="hidden" name="id" value={product.id} />
        <input type="hidden" name="is_active" value={String(active)} />
        <button
          type="submit"
          disabled={pending}
          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider border transition-colors ${
            active
              ? "bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100"
              : "bg-neutral-100 text-neutral-500 border-neutral-200 hover:bg-neutral-200"
          }`}
        >
          {pending && <Loader2 className="w-3 h-3 animate-spin" />}
          {active ? "Published" : "Draft"}
        </button>
      </form>
      {state.error && <p className="text-[10px] text-red-600 mt-1">{state.error}</p>}
    </div>
  );
}

function ArchiveButton({
  product,
  onResult,
}: {
  product: AdminProduct;
  onResult: (kind: ToastKind, message: string) => void;
}) {
  const router = useRouter();
  const [state, formAction, pending] = useActionState(
    async (previous: AdminActionResult, formData: FormData) => {
      const result = await archiveProductAction(previous, formData);
      if (result.ok) {
        onResult("success", `${product.sku} archived.`);
        router.refresh();
      } else {
        onResult("error", result.error ?? "Unable to archive product.");
      }
      return result;
    },
    initialState
  );

  return (
    <form
      action={formAction}
      onSubmit={(event) => {
        if (!window.confirm(`Archive ${product.sku}? It will disappear from the public catalog.`)) {
          event.preventDefault();
        }
      }}
    >
      <input type="hidden" name="id" value={product.id} />
      <button
        type="submit"
        disabled={pending || !product.is_active}
        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border border-neutral-200 text-[10px] font-bold uppercase tracking-wider text-neutral-600 hover:bg-neutral-100 disabled:opacity-40"
      >
        {pending ? <Loader2 className="w-3 h-3 animate-spin" /> : <Archive className="w-3 h-3" />}
        Archive
      </button>
      {state.error && <p className="text-[10px] text-red-600 mt-1">{state.error}</p>}
    </form>
  );
}

function DeleteButton({
  product,
  onResult,
}: {
  product: AdminProduct;
  onResult: (kind: ToastKind, message: string) => void;
}) {
  const router = useRouter();
  const [state, formAction, pending] = useActionState(
    async (previous: AdminActionResult, formData: FormData) => {
      const result = await deleteProductAction(previous, formData);
      if (result.ok) {
        onResult("success", `${product.sku} deleted.`);
        router.refresh();
      } else {
        onResult("error", result.error ?? "Unable to delete product.");
      }
      return result;
    },
    initialState
  );

  return (
    <form
      action={formAction}
      onSubmit={(event) => {
        if (
          !window.confirm(
            `Permanently delete ${product.sku} (${product.name})? This cannot be undone.`
          )
        ) {
          event.preventDefault();
        }
      }}
    >
      <input type="hidden" name="id" value={product.id} />
      <button
        type="submit"
        disabled={pending}
        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border border-red-200 bg-red-50 text-[10px] font-bold uppercase tracking-wider text-red-700 hover:bg-red-100 disabled:opacity-40"
      >
        {pending ? <Loader2 className="w-3 h-3 animate-spin" /> : <Trash2 className="w-3 h-3" />}
        Delete
      </button>
      {state.error && <p className="text-[10px] text-red-600 mt-1">{state.error}</p>}
    </form>
  );
}

function DuplicateButton({
  product,
  onResult,
}: {
  product: AdminProduct;
  onResult: (kind: ToastKind, message: string) => void;
}) {
  const [state, formAction, pending] = useActionState(
    async (previous: AdminActionResult, formData: FormData) => {
      const result = await duplicateProductAction(previous, formData);
      if (result && !result.ok) {
        onResult("error", result.error ?? "Unable to duplicate product.");
      }
      return result ?? {};
    },
    initialState
  );

  return (
    <form action={formAction}>
      <input type="hidden" name="id" value={product.id} />
      <button
        type="submit"
        disabled={pending}
        title="Duplicate product"
        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-neutral-200 text-[10px] font-bold uppercase tracking-wider text-neutral-600 hover:bg-neutral-100 disabled:opacity-40"
      >
        {pending ? <Loader2 className="w-3 h-3 animate-spin" /> : <Copy className="w-3 h-3" />}
        Copy
      </button>
      {state.error && <p className="text-[10px] text-red-600 mt-1">{state.error}</p>}
    </form>
  );
}

export default function ProductsTable({
  products,
  query = "",
  currentPage = 1,
  totalPages = 1,
  totalCount,
}: {
  products: AdminProduct[];
  query?: string;
  currentPage?: number;
  totalPages?: number;
  totalCount?: number;
}) {
  const router = useRouter();
  const [toast, setToast] = useState<{ kind: ToastKind; message: string } | null>(null);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [bulkPending, startBulkTransition] = useTransition();

  const allSelected = products.length > 0 && selectedIds.length === products.length;

  function toggleSelectAll() {
    setSelectedIds(allSelected ? [] : products.map((p) => p.id));
  }

  function toggleRow(id: string) {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  }

  function handleBulkPublish(active: boolean) {
    startBulkTransition(async () => {
      const res = await bulkSetProductsActiveAction(selectedIds, active);
      if (res.ok) {
        setToast({ kind: "success", message: res.message ?? "Updated." });
        setSelectedIds([]);
        router.refresh();
      } else {
        setToast({ kind: "error", message: res.error ?? "Bulk update failed." });
      }
    });
  }

  const pageHref = (page: number) => {
    const params = new URLSearchParams();
    if (query) params.set("q", query);
    if (page > 1) params.set("page", String(page));
    const qs = params.toString();
    return qs ? `/admin/products?${qs}` : "/admin/products";
  };

  if (products.length === 0) {
    return (
      <div className="p-10 text-center rounded-xl bg-white border border-neutral-200">
        <PackageOpen className="w-8 h-8 text-neutral-400 mx-auto mb-3" />
        <p className="text-sm font-bold text-neutral-800">No products found</p>
        <p className="text-xs text-neutral-500 mt-1">
          Change the search or add a new product.
        </p>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-xl border border-neutral-200 overflow-hidden">
      {selectedIds.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 bg-neutral-900 text-white text-xs">
          <span className="font-semibold">{selectedIds.length} selected</span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={bulkPending}
              onClick={() => handleBulkPublish(true)}
              className="px-3 py-1 rounded bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-bold uppercase tracking-wider disabled:opacity-50"
            >
              Publish
            </button>
            <button
              type="button"
              disabled={bulkPending}
              onClick={() => handleBulkPublish(false)}
              className="px-3 py-1 rounded bg-neutral-700 hover:bg-neutral-600 text-white text-[11px] font-bold uppercase tracking-wider disabled:opacity-50"
            >
              Unpublish
            </button>
            <button
              type="button"
              onClick={() => setSelectedIds([])}
              className="px-2.5 py-1 text-neutral-300 hover:text-white text-[11px]"
            >
              Clear
            </button>
          </div>
        </div>
      )}
      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="bg-neutral-50 text-[10px] uppercase tracking-wider text-neutral-500">
            <tr>
              <th className="pl-4 pr-2 py-3 w-8">
                <input
                  type="checkbox"
                  aria-label="Select all products"
                  checked={allSelected}
                  onChange={toggleSelectAll}
                  className="size-4 accent-neutral-900"
                />
              </th>
              <th className="px-3 py-3 font-bold">Image</th>
              <th className="px-3 py-3 font-bold">SKU</th>
              <th className="px-3 py-3 font-bold">Name</th>
              <th className="px-3 py-3 font-bold">Type</th>
              <th className="px-3 py-3 font-bold">Status</th>
              <th className="px-3 py-3 font-bold">From price</th>
              <th className="px-4 py-3 font-bold text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-neutral-100">
            {products.map((product) => (
              <tr key={product.id} className={product.is_active ? "bg-white" : "bg-neutral-50/60"}>
                <td className="pl-4 pr-2 py-3">
                  <input
                    type="checkbox"
                    aria-label={`Select ${product.sku}`}
                    checked={selectedIds.includes(product.id)}
                    onChange={() => toggleRow(product.id)}
                    className="size-4 accent-neutral-900"
                  />
                </td>
                <td className="px-3 py-3">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={adminImageUrl(product.main_image_url) ?? undefined}
                    alt=""
                    className="w-12 h-12 rounded-md object-cover border border-neutral-200 bg-neutral-100"
                  />
                </td>
                <td className="px-3 py-3 font-mono text-[11px] font-bold text-neutral-900">
                  {product.sku}
                </td>
                <td className="px-3 py-3">
                  <p className="font-semibold text-neutral-900 max-w-xs">{product.name}</p>
                  <p className="text-[10px] text-neutral-500 mt-0.5">{product.category}</p>
                </td>
                <td className="px-3 py-3 text-neutral-600">{product.product_type}</td>
                <td className="px-3 py-3">
                  <ActiveToggle product={product} />
                </td>
                <td className="px-3 py-3">
                  {product.from_price != null ? (
                    <span className="font-bold text-neutral-900">
                      ₹{formatINR(product.from_price)}
                    </span>
                  ) : (
                    <span className="text-neutral-400">—</span>
                  )}
                </td>
                <td className="px-4 py-3">
                  <div className="flex items-center justify-end gap-2">
                    <Link
                      href={product.is_active ? productPath(product.sku) : `/admin/products/${product.id}/preview`}
                      target={product.is_active ? "_blank" : undefined}
                      rel={product.is_active ? "noreferrer" : undefined}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-neutral-300 bg-white text-[10px] font-bold uppercase tracking-wider text-neutral-700 hover:bg-neutral-100"
                    >
                      <ExternalLink className="w-3 h-3" />
                      {product.is_active ? "View" : "Preview"}
                    </Link>
                    <Link
                      href={`/admin/products/${product.id}`}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-[#111111] text-white text-[10px] font-bold uppercase tracking-wider hover:bg-black"
                    >
                      <Pencil className="w-3 h-3" />
                      Edit
                    </Link>
                    <DuplicateButton
                      product={product}
                      onResult={(kind, message) => setToast({ kind, message })}
                    />
                    <ArchiveButton
                      product={product}
                      onResult={(kind, message) => setToast({ kind, message })}
                    />
                    <DeleteButton
                      product={product}
                      onResult={(kind, message) => setToast({ kind, message })}
                    />
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {totalPages > 1 && (
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-t border-neutral-100 bg-neutral-50 text-xs text-neutral-600">
          <span>
            Page {currentPage} of {totalPages}
            {typeof totalCount === "number" ? ` · ${totalCount} products` : ""}
          </span>
          <div className="flex items-center gap-2">
            {currentPage > 1 ? (
              <Link
                href={pageHref(currentPage - 1)}
                className="px-3 py-1.5 rounded-md border border-neutral-300 bg-white font-semibold text-neutral-800 hover:bg-neutral-100"
              >
                Previous
              </Link>
            ) : (
              <span className="px-3 py-1.5 rounded-md border border-neutral-200 bg-neutral-100 text-neutral-400">
                Previous
              </span>
            )}
            {currentPage < totalPages ? (
              <Link
                href={pageHref(currentPage + 1)}
                className="px-3 py-1.5 rounded-md border border-neutral-300 bg-white font-semibold text-neutral-800 hover:bg-neutral-100"
              >
                Next
              </Link>
            ) : (
              <span className="px-3 py-1.5 rounded-md border border-neutral-200 bg-neutral-100 text-neutral-400">
                Next
              </span>
            )}
          </div>
        </div>
      )}

      {toast && (
        <AdminToast
          kind={toast.kind}
          message={toast.message}
          onClose={() => setToast(null)}
        />
      )}
    </div>
  );
}
