"use client";

import { useActionState, useEffect, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Archive,
  Camera,
  Copy,
  ExternalLink,
  IndianRupee,
  Loader2,
  MoreVertical,
  PackageOpen,
  Pencil,
  Search,
  Trash2,
} from "lucide-react";
import { adminImageUrl } from "@/lib/media/paths";
import { productPath } from "@/lib/site";
import AdminToast, { type ToastKind } from "@/components/admin/Toast";
import { StatusPill } from "@/components/admin/ui/AdminPrimitives";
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
const NAV_STATE_KEY = "sanra_admin_products_nav_v2";

function ProductActionsMenu({
  product,
  onResult,
}: {
  product: AdminProduct;
  onResult: (kind: ToastKind, message: string) => void;
}) {
  const router = useRouter();
  const [toggleState, toggleAction, toggling] = useActionState(
    async (prev: AdminActionResult, fd: FormData) => {
      const res = await toggleProductActiveAction(prev, fd);
      if (res.ok) {
        onResult("success", product.is_active ? "Moved to draft." : "Product published.");
        router.refresh();
      } else {
        onResult("error", res.error ?? "Unable to update status.");
      }
      return res;
    },
    initialState
  );
  const [, archiveAction, archiving] = useActionState(
    async (prev: AdminActionResult, fd: FormData) => {
      const res = await archiveProductAction(prev, fd);
      if (res.ok) {
        onResult("success", `${product.sku} archived.`);
        router.refresh();
      } else {
        onResult("error", res.error ?? "Unable to archive.");
      }
      return res;
    },
    initialState
  );
  const [, deleteAction, deleting] = useActionState(
    async (prev: AdminActionResult, fd: FormData) => {
      const res = await deleteProductAction(prev, fd);
      if (res.ok) {
        onResult("success", `${product.sku} deleted.`);
        router.refresh();
      } else {
        onResult("error", res.error ?? "Unable to delete.");
      }
      return res;
    },
    initialState
  );
  const [, dupAction, duplicating] = useActionState(
    async (prev: AdminActionResult, fd: FormData) => {
      const res = await duplicateProductAction(prev, fd);
      if (res && !res.ok) onResult("error", res.error ?? "Unable to duplicate.");
      return res ?? {};
    },
    initialState
  );

  return (
    <details className="relative">
      <summary
        aria-label={`More actions for ${product.sku}`}
        className="list-none inline-flex items-center justify-center w-9 h-9 rounded-lg border border-neutral-200 bg-white text-neutral-600 hover:bg-neutral-100 hover:text-neutral-950 cursor-pointer"
      >
        <MoreVertical className="w-4 h-4" />
      </summary>
      <div className="absolute right-0 mt-1 w-48 z-30 bg-white border border-neutral-200 rounded-xl shadow-lg py-1.5 text-xs">
        <Link
          href={product.is_active ? productPath(product.sku) : `/admin/products/${product.id}/preview`}
          target={product.is_active ? "_blank" : undefined}
          rel={product.is_active ? "noreferrer" : undefined}
          className="flex items-center gap-2 px-3 py-2 text-neutral-700 hover:bg-neutral-50"
        >
          <ExternalLink className="w-3.5 h-3.5" />
          {product.is_active ? "View Storefront" : "Preview Draft"}
        </Link>
        <Link
          href={`/admin/products/${product.id}#photos`}
          className="flex items-center gap-2 px-3 py-2 text-neutral-700 hover:bg-neutral-50"
        >
          <Camera className="w-3.5 h-3.5" />
          Replace Photo
        </Link>
        <Link
          href={`/admin/products/pricing-manager?q=${encodeURIComponent(product.sku)}`}
          className="flex items-center gap-2 px-3 py-2 text-neutral-700 hover:bg-neutral-50"
        >
          <IndianRupee className="w-3.5 h-3.5" />
          Quick Price Edit
        </Link>
        <form action={dupAction}>
          <input type="hidden" name="id" value={product.id} />
          <button
            type="submit"
            disabled={duplicating}
            className="w-full flex items-center gap-2 px-3 py-2 text-left text-neutral-700 hover:bg-neutral-50 cursor-pointer"
          >
            {duplicating ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Copy className="w-3.5 h-3.5" />}
            Duplicate as Draft
          </button>
        </form>
        <form action={toggleAction}>
          <input type="hidden" name="id" value={product.id} />
          <input type="hidden" name="is_active" value={String(product.is_active)} />
          <button
            type="submit"
            disabled={toggling}
            className="w-full flex items-center gap-2 px-3 py-2 text-left text-neutral-700 hover:bg-neutral-50 cursor-pointer"
          >
            {toggling ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : null}
            {product.is_active ? "Unpublish (Set Draft)" : "Publish Product"}
          </button>
        </form>
        {product.is_active && (
          <form
            action={archiveAction}
            onSubmit={(e) => {
              if (!window.confirm(`Archive ${product.sku}? It will be hidden from the storefront.`)) {
                e.preventDefault();
              }
            }}
          >
            <input type="hidden" name="id" value={product.id} />
            <button
              type="submit"
              disabled={archiving}
              className="w-full flex items-center gap-2 px-3 py-2 text-left text-neutral-700 hover:bg-neutral-50 cursor-pointer"
            >
              <Archive className="w-3.5 h-3.5" />
              Archive
            </button>
          </form>
        )}
        <div className="my-1 border-t border-neutral-100" />
        <form
          action={deleteAction}
          onSubmit={(e) => {
            if (!window.confirm(`Permanently delete ${product.sku} (${product.name})? This cannot be undone.`)) {
              e.preventDefault();
            }
          }}
        >
          <input type="hidden" name="id" value={product.id} />
          <button
            type="submit"
            disabled={deleting}
            className="w-full flex items-center gap-2 px-3 py-2 text-left text-red-700 hover:bg-red-50 cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Delete Product
          </button>
        </form>
        {toggleState.error && <p className="px-3 pb-1 text-[10px] text-red-600">{toggleState.error}</p>}
      </div>
    </details>
  );
}

export default function ProductsTable({
  products,
  categories = [],
  query = "",
  category = "",
  material = "",
  status = "",
  filter = "",
  sort = "recommended",
  currentPage = 1,
  totalPages = 1,
  totalCount,
}: {
  products: AdminProduct[];
  categories?: string[];
  query?: string;
  category?: string;
  material?: string;
  status?: string;
  filter?: string;
  sort?: string;
  currentPage?: number;
  totalPages?: number;
  totalCount?: number;
}) {
  const router = useRouter();
  const [toast, setToast] = useState<{ kind: ToastKind; message: string } | null>(null);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [bulkPending, startBulkTransition] = useTransition();
  const [searchInput, setSearchInput] = useState(query);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Restore scroll position when returning from an editor
  useEffect(() => {
    try {
      const raw = window.sessionStorage.getItem(NAV_STATE_KEY);
      if (!raw) return;
      const saved = JSON.parse(raw) as { url?: string; scrollY?: number };
      const cur = window.location.pathname + window.location.search;
      if (saved.url === cur && typeof saved.scrollY === "number" && saved.scrollY > 0) {
        requestAnimationFrame(() => window.scrollTo(0, saved.scrollY!));
      }
    } catch {
      // Ignore storage errors
    }
  }, []);

  const buildHref = (overrides: Record<string, string | undefined>) => {
    const params = new URLSearchParams();
    const merged: Record<string, string | undefined> = {
      q: query || undefined,
      category: category || undefined,
      material: material || undefined,
      status: status || undefined,
      filter: filter || undefined,
      sort: sort && sort !== "recommended" ? sort : undefined,
      ...overrides,
    };
    for (const [k, v] of Object.entries(merged)) {
      if (v) params.set(k, v);
    }
    const qs = params.toString();
    return qs ? `/admin/products?${qs}` : "/admin/products";
  };

  function pushFilter(overrides: Record<string, string | undefined>) {
    router.push(buildHref({ ...overrides, page: undefined }));
  }

  function rememberScroll() {
    try {
      window.sessionStorage.setItem(
        NAV_STATE_KEY,
        JSON.stringify({
          url: window.location.pathname + window.location.search,
          scrollY: window.scrollY,
        })
      );
    } catch {
      // Ignore
    }
  }

  const allSelected = products.length > 0 && selectedIds.length === products.length;
  const toggleRow = (id: string) =>
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );

  function handleBulkPublish(active: boolean) {
    if (
      !window.confirm(
        `${active ? "Publish" : "Unpublish"} ${selectedIds.length} selected product(s)?`
      )
    ) {
      return;
    }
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

  const matLabel = (p: AdminProduct) => {
    const mats = p.available_frame_materials?.length
      ? p.available_frame_materials
      : p.frame_material
        ? [p.frame_material]
        : [];
    return mats.length > 0 ? mats.join(" / ") : "—";
  };

  return (
    <div className="space-y-3">
      {/* Compact Filter Bar */}
      <div className="bg-white border border-neutral-200 rounded-xl p-3 space-y-2.5">
        <div className="flex flex-col sm:flex-row gap-2">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={searchInput}
              onChange={(e) => {
                const val = e.target.value;
                setSearchInput(val);
                if (debounceRef.current) clearTimeout(debounceRef.current);
                debounceRef.current = setTimeout(() => {
                  pushFilter({ q: val.trim() || undefined });
                }, 260);
              }}
              placeholder="Search product name or SKU..."
              className="w-full min-h-[40px] pl-9 pr-3 py-2 rounded-lg border border-neutral-300 bg-white text-sm focus:outline-none focus:border-neutral-900"
            />
          </div>
          <div className="grid grid-cols-2 sm:flex gap-2">
            <select
              aria-label="Category filter"
              value={category}
              onChange={(e) => pushFilter({ category: e.target.value || undefined })}
              className="min-h-[40px] px-2.5 rounded-lg border border-neutral-300 bg-white text-xs font-medium"
            >
              <option value="">All Categories</option>
              {categories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
            <select
              aria-label="Sort products"
              value={sort}
              onChange={(e) =>
                pushFilter({ sort: e.target.value !== "recommended" ? e.target.value : undefined })
              }
              className="min-h-[40px] px-2.5 rounded-lg border border-neutral-300 bg-white text-xs font-medium"
            >
              <option value="recommended">Default order</option>
              <option value="recent">Recently added</option>
              <option value="name">Name A–Z</option>
              <option value="price_asc">Price low–high</option>
              <option value="price_desc">Price high–low</option>
            </select>
          </div>
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 text-xs">
          {[
            { label: "All", active: !status && !material && !filter, patch: { status: undefined, material: undefined, filter: undefined } },
            { label: "Published", active: status === "published", patch: { status: status === "published" ? undefined : "published" } },
            { label: "Draft", active: status === "draft", patch: { status: status === "draft" ? undefined : "draft" } },
            { label: "MS", active: material === "MS", patch: { material: material === "MS" ? undefined : "MS" } },
            { label: "SS", active: material === "SS", patch: { material: material === "SS" ? undefined : "SS" } },
            { label: "Missing Photo", active: filter === "missing_photo", patch: { filter: filter === "missing_photo" ? undefined : "missing_photo" } },
            { label: "Missing Price", active: filter === "missing_price", patch: { filter: filter === "missing_price" ? undefined : "missing_price" } },
            { label: "Pricing Issues", active: filter === "pricing_issues", patch: { filter: filter === "pricing_issues" ? undefined : "pricing_issues" } },
          ].map((chip) => (
            <button
              key={chip.label}
              type="button"
              onClick={() => pushFilter(chip.patch)}
              className={`shrink-0 px-3 py-1.5 rounded-full border text-xs font-medium transition-colors cursor-pointer ${
                chip.active
                  ? "border-neutral-950 bg-neutral-950 text-white"
                  : "border-neutral-200 bg-neutral-50 text-neutral-700 hover:border-neutral-400"
              }`}
            >
              {chip.label}
            </button>
          ))}
        </div>
      </div>

      {/* Bulk Action Bar */}
      {selectedIds.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 rounded-xl bg-neutral-950 text-white text-xs">
          <span className="font-semibold">{selectedIds.length} product(s) selected</span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={bulkPending}
              onClick={() => handleBulkPublish(true)}
              className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-semibold disabled:opacity-50 cursor-pointer"
            >
              Publish ({selectedIds.length})
            </button>
            <button
              type="button"
              disabled={bulkPending}
              onClick={() => handleBulkPublish(false)}
              className="px-3 py-1.5 rounded-lg bg-neutral-700 hover:bg-neutral-600 text-white font-semibold disabled:opacity-50 cursor-pointer"
            >
              Unpublish ({selectedIds.length})
            </button>
            <button
              type="button"
              onClick={() => setSelectedIds([])}
              className="px-2 py-1 text-neutral-300 hover:text-white cursor-pointer"
            >
              Clear
            </button>
          </div>
        </div>
      )}

      {products.length === 0 ? (
        <div className="p-10 text-center rounded-xl bg-white border border-neutral-200">
          <PackageOpen className="w-8 h-8 text-neutral-400 mx-auto mb-3" />
          <p className="text-sm font-semibold text-neutral-900">No products match these filters</p>
          <p className="text-xs text-neutral-500 mt-1">Clear filters or add a new product.</p>
        </div>
      ) : (
        <div className="bg-white rounded-xl border border-neutral-200 overflow-hidden">
          {/* Mobile Compact List View */}
          <div className="md:hidden divide-y divide-neutral-100">
            {products.map((product) => (
              <div key={product.id} className="p-3.5 flex items-start gap-3">
                <input
                  type="checkbox"
                  aria-label={`Select ${product.sku}`}
                  checked={selectedIds.includes(product.id)}
                  onChange={() => toggleRow(product.id)}
                  className="mt-1 size-4 accent-neutral-950 shrink-0"
                />
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={adminImageUrl(product.ms_main_image_url ?? product.ss_main_image_url ?? product.main_image_url) ?? undefined}
                  alt=""
                  className="w-14 h-14 rounded-lg object-contain border border-neutral-200 bg-neutral-50 shrink-0"
                />
                <div className="flex-1 min-w-0 space-y-1">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-neutral-950 truncate">
                        {product.name}
                      </p>
                      <p className="text-[11px] font-mono text-neutral-500 truncate">
                        {product.sku} · {product.category}
                      </p>
                    </div>
                    <ProductActionsMenu
                      product={product}
                      onResult={(kind, message) => setToast({ kind, message })}
                    />
                  </div>
                  <div className="flex flex-wrap items-center gap-2 pt-0.5">
                    <StatusPill tone={product.is_active ? "success" : "neutral"}>
                      {product.is_active ? "Published" : "Draft"}
                    </StatusPill>
                    <span className="text-[11px] text-neutral-500">{matLabel(product)}</span>
                    <span className="text-xs font-semibold text-neutral-950 ml-auto">
                      {product.from_price != null && product.from_price > 0
                        ? `₹${formatINR(product.from_price)}`
                        : "Unpriced"}
                    </span>
                  </div>
                  <div className="pt-1.5">
                    <Link
                      href={`/admin/products/${product.id}`}
                      onClick={rememberScroll}
                      className="inline-flex items-center justify-center gap-1.5 w-full min-h-[38px] rounded-lg bg-neutral-950 text-white text-xs font-semibold"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                      Edit Product
                    </Link>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Desktop Clean Table View */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-neutral-50 border-b border-neutral-200 text-[10px] uppercase tracking-wider text-neutral-500">
                <tr>
                  <th className="pl-4 pr-2 py-3 w-8">
                    <input
                      type="checkbox"
                      aria-label="Select all products"
                      checked={allSelected}
                      onChange={() =>
                        setSelectedIds(allSelected ? [] : products.map((p) => p.id))
                      }
                      className="size-4 accent-neutral-950"
                    />
                  </th>
                  <th className="px-3 py-3 font-semibold">Product</th>
                  <th className="px-3 py-3 font-semibold">Category</th>
                  <th className="px-3 py-3 font-semibold">Materials</th>
                  <th className="px-3 py-3 font-semibold">From Price</th>
                  <th className="px-3 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100">
                {products.map((product) => (
                  <tr
                    key={product.id}
                    className={product.is_active ? "bg-white hover:bg-neutral-50/60" : "bg-neutral-50/50 hover:bg-neutral-50"}
                  >
                    <td className="pl-4 pr-2 py-3">
                      <input
                        type="checkbox"
                        aria-label={`Select ${product.sku}`}
                        checked={selectedIds.includes(product.id)}
                        onChange={() => toggleRow(product.id)}
                        className="size-4 accent-neutral-950"
                      />
                    </td>
                    <td className="px-3 py-3">
                      <div className="flex items-center gap-3 min-w-0">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={adminImageUrl(product.ms_main_image_url ?? product.ss_main_image_url ?? product.main_image_url) ?? undefined}
                          alt=""
                          className="w-11 h-11 rounded-lg object-contain border border-neutral-200 bg-neutral-50 shrink-0"
                        />
                        <div className="min-w-0">
                          <p className="font-semibold text-neutral-950 truncate max-w-xs">
                            {product.name}
                          </p>
                          <p className="font-mono text-[11px] text-neutral-500">{product.sku}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-3 py-3 text-neutral-700 whitespace-nowrap">
                      {product.category}
                    </td>
                    <td className="px-3 py-3 text-neutral-700 whitespace-nowrap">
                      {matLabel(product)}
                    </td>
                    <td className="px-3 py-3 whitespace-nowrap">
                      {product.from_price != null && product.from_price > 0 ? (
                        <span className="font-semibold text-neutral-950">
                          ₹{formatINR(product.from_price)}
                        </span>
                      ) : (
                        <span className="text-neutral-400">Unpriced</span>
                      )}
                    </td>
                    <td className="px-3 py-3 whitespace-nowrap">
                      <StatusPill tone={product.is_active ? "success" : "neutral"}>
                        {product.is_active ? "Published" : "Draft"}
                      </StatusPill>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-2">
                        <Link
                          href={`/admin/products/${product.id}`}
                          onClick={rememberScroll}
                          className="inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1.5 rounded-lg bg-neutral-950 hover:bg-neutral-800 text-white text-xs font-semibold"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                          Edit Product
                        </Link>
                        <ProductActionsMenu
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
                    href={buildHref({ page: String(currentPage - 1) })}
                    className="px-3 py-1.5 rounded-lg border border-neutral-300 bg-white font-semibold text-neutral-800 hover:bg-neutral-100"
                  >
                    Previous
                  </Link>
                ) : (
                  <span className="px-3 py-1.5 rounded-lg border border-neutral-200 bg-neutral-100 text-neutral-400">
                    Previous
                  </span>
                )}
                {currentPage < totalPages ? (
                  <Link
                    href={buildHref({ page: String(currentPage + 1) })}
                    className="px-3 py-1.5 rounded-lg border border-neutral-300 bg-white font-semibold text-neutral-800 hover:bg-neutral-100"
                  >
                    Next
                  </Link>
                ) : (
                  <span className="px-3 py-1.5 rounded-lg border border-neutral-200 bg-neutral-100 text-neutral-400">
                    Next
                  </span>
                )}
              </div>
            </div>
          )}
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
