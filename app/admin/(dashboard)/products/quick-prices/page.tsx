import "server-only";

import Link from "next/link";
import { connection } from "next/server";
import { ArrowLeft, Download, Search } from "lucide-react";
import { requireAdmin } from "@/lib/admin/auth";
import { createServerClient } from "@/lib/supabase/server";
import { canonicalizeCategoryName } from "@/lib/catalogCategories";
import { getCatalogCategories } from "@/lib/catalogCategoriesServer";
import QuickPriceEditorClient, {
  type QuickEditorProductGroup,
} from "./QuickPriceEditorClient";

export const metadata = {
  title: "Quick Price Editor | SANRA Internal",
  robots: { index: false, follow: false },
};

const PAGE_SIZE = 20;

export const instant = false;

export default async function QuickPriceEditorPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; page?: string }>;
}) {
  await connection();
  await requireAdmin();
  const db = createServerClient();
  const { q, page: pageParam } = await searchParams;

  const trimmedQuery = (q ?? "").trim();
  const safePattern = trimmedQuery.replace(/[,%()]/g, "").slice(0, 80);
  const currentPage = Math.max(1, Math.trunc(Number(pageParam) || 1));
  const from = (currentPage - 1) * PAGE_SIZE;
  const to = from + PAGE_SIZE - 1;

  let query = db
    .from("products")
    .select("id, sku, name, category, product_type, is_active, sort_order", {
      count: "exact",
    })
    .order("sort_order")
    .order("sku")
    .range(from, to);

  if (safePattern) {
    query = query.or(
      `sku.ilike.%${safePattern}%,name.ilike.%${safePattern}%,category.ilike.%${safePattern}%`
    );
  }

  const [prodRes, categories, bulkRulesRes, surfacesRes] = await Promise.all([
    query,
    getCatalogCategories(),
    db.from("bulk_rules").select("product_type, min_qty").eq("is_active", true).order("product_type"),
    db.from("surface_options").select("id, label"),
  ]);

  if (prodRes.error) {
    throw new Error("Unable to load products for quick price editor.");
  }

  const products = prodRes.data ?? [];
  const productIds = products.map((p) => p.id as string);
  const totalCount = prodRes.count ?? 0;
  const totalPages = Math.max(1, Math.ceil(totalCount / PAGE_SIZE));

  const variantsRes =
    productIds.length > 0
      ? await db
          .from("product_variants")
          .select(
            "id, product_id, variant_code, frame_material, size_label, surface_option_id, availability, status"
          )
          .in("product_id", productIds)
          .eq("is_active", true)
          .order("variant_code")
      : { data: [] as Array<Record<string, unknown>> };

  const variantIds = (variantsRes.data ?? []).map((v) => String(v.id));
  const vpRows: Array<Record<string, unknown>> = [];
  for (let i = 0; i < variantIds.length; i += 100) {
    const chunk = variantIds.slice(i, i + 100);
    const { data: chunkRows } = await db
      .from("variant_pricing_private")
      .select("variant_id, price_override_ex_gst, manufacturing_cost")
      .in("variant_id", chunk);
    if (chunkRows) vpRows.push(...(chunkRows as Array<Record<string, unknown>>));
  }

  const vpById = new Map(vpRows.map((r) => [String(r.variant_id), r]));
  const surfById = new Map((surfacesRes.data ?? []).map((s) => [String(s.id), String(s.label)]));

  const variantsByProduct = new Map<string, QuickEditorProductGroup["variants"]>();
  for (const row of (variantsRes.data ?? []) as Array<Record<string, unknown>>) {
    const pid = String(row.product_id);
    const vp = vpById.get(String(row.id));
    if (!variantsByProduct.has(pid)) variantsByProduct.set(pid, []);
    variantsByProduct.get(pid)!.push({
      variant_id: String(row.id),
      product_id: pid,
      variant_code: String(row.variant_code),
      frame_material: row.frame_material === "SS" ? "SS" : "MS",
      size_label: String(row.size_label || "Standard"),
      surface_label: row.surface_option_id
        ? surfById.get(String(row.surface_option_id)) ?? null
        : null,
      price_override_ex_gst:
        vp?.price_override_ex_gst != null ? Number(vp.price_override_ex_gst) : null,
      manufacturing_cost:
        vp?.manufacturing_cost != null ? Number(vp.manufacturing_cost) : null,
      availability:
        (row.availability as QuickEditorProductGroup["variants"][number]["availability"]) ||
        "MADE_TO_ORDER",
      status: row.status === "PUBLISHED" ? "PUBLISHED" : "DRAFT",
    });
  }

  const groups: QuickEditorProductGroup[] = products.map((p) => ({
    product_id: String(p.id),
    sku: String(p.sku),
    name: String(p.name),
    category: canonicalizeCategoryName(String(p.category), categories),
    product_type: String(p.product_type),
    is_active: Boolean(p.is_active),
    variants: variantsByProduct.get(String(p.id)) ?? [],
  }));

  const moqRules = (bulkRulesRes.data ?? []).map((r) => ({
    product_type: String(r.product_type),
    min_qty: Number(r.min_qty),
  }));

  return (
    <div className="space-y-5 pb-12">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div>
          <Link
            href="/admin/products"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-neutral-600 hover:text-black mb-2"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back to Products
          </Link>
          <h1 className="text-2xl font-black text-[#111111] tracking-tight">
            Global Quick Price Editor
          </h1>
          <p className="text-xs text-neutral-500 mt-1">
            Bulk edit manual selling prices, private costs, stock availability, MOQ rules, and variant publish state across {totalCount} product(s).
          </p>
        </div>

        <a
          href="/api/admin/products/export-csv"
          className="inline-flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-lg border border-neutral-300 bg-white hover:bg-neutral-100 text-neutral-800 text-xs font-bold shrink-0"
        >
          <Download className="w-4 h-4" />
          Export Full Catalogue CSV
        </a>
      </div>

      <form method="get" className="flex items-center gap-2 max-w-md">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            name="q"
            defaultValue={q ?? ""}
            placeholder="Filter SKU, product name, or category..."
            className="w-full pl-9 pr-3 py-2 rounded-lg border border-neutral-300 bg-white text-xs"
          />
        </div>
        <button
          type="submit"
          className="px-4 py-2 rounded-lg border border-neutral-300 bg-white text-xs font-bold hover:bg-neutral-100"
        >
          Filter
        </button>
      </form>

      <QuickPriceEditorClient groups={groups} moqRules={moqRules} />

      {totalPages > 1 && (
        <div className="flex items-center justify-between text-xs pt-2">
          <span className="text-neutral-500">
            Page {currentPage} of {totalPages}
          </span>
          <div className="flex gap-2">
            {currentPage > 1 && (
              <Link
                href={`/admin/products/quick-prices?${new URLSearchParams({
                  ...(trimmedQuery ? { q: trimmedQuery } : {}),
                  page: String(currentPage - 1),
                })}`}
                className="px-3 py-1.5 rounded border border-neutral-300 bg-white font-semibold"
              >
                Previous
              </Link>
            )}
            {currentPage < totalPages && (
              <Link
                href={`/admin/products/quick-prices?${new URLSearchParams({
                  ...(trimmedQuery ? { q: trimmedQuery } : {}),
                  page: String(currentPage + 1),
                })}`}
                className="px-3 py-1.5 rounded border border-neutral-300 bg-white font-semibold"
              >
                Next
              </Link>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
