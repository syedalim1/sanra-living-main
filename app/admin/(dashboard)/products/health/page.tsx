import "server-only";

import Link from "next/link";
import { connection } from "next/server";
import { AlertTriangle, ArrowLeft, ArrowRight, CheckCircle2 } from "lucide-react";
import { requireAdmin } from "@/lib/admin/auth";
import { createServerClient } from "@/lib/supabase/server";
import { loadPricingManagerData } from "@/lib/admin/pricingManager";
import {
  AdminPageHeader,
  AdminSurface,
  StatusPill,
  adminBtnSecondary,
} from "@/components/admin/ui/AdminPrimitives";

export const metadata = {
  title: "Pricing Health Centre | SANRA Internal",
  robots: { index: false, follow: false },
};

export const instant = false;

export default async function PricingHealthPage({
  searchParams,
}: {
  searchParams: Promise<{ lowPrice?: string }>;
}) {
  await connection();
  await requireAdmin();
  const sp = await searchParams;
  const rawThreshold = Number(sp.lowPrice);
  const lowPriceThreshold =
    Number.isFinite(rawThreshold) && rawThreshold >= 50 && rawThreshold <= 100000
      ? Math.round(rawThreshold)
      : 500;

  const db = createServerClient();
  const [data, activeProductsRes, pubVariantsRes] = await Promise.all([
    loadPricingManagerData(db, {
      pageSize: 200,
      exportAll: true,
      lowPriceThreshold,
    }),
    db
      .from("products")
      .select("id, sku, name, available_frame_materials, ms_main_image_url, ss_main_image_url")
      .eq("is_active", true),
    db
      .from("product_variants")
      .select("product_id, frame_material")
      .eq("is_active", true)
      .eq("status", "PUBLISHED"),
  ]);

  const pubMatsByProd = new Map<string, Set<string>>();
  for (const v of pubVariantsRes.data ?? []) {
    const pid = String(v.product_id);
    if (!pubMatsByProd.has(pid)) pubMatsByProd.set(pid, new Set());
    pubMatsByProd.get(pid)!.add(String(v.frame_material));
  }

  const inconsistentProducts: Array<{ id: string; sku: string; name: string; reason: string }> = [];
  for (const p of activeProductsRes.data ?? []) {
    const pid = String(p.id);
    const pubMats = pubMatsByProd.get(pid);
    if (!pubMats || pubMats.size === 0) {
      inconsistentProducts.push({
        id: pid,
        sku: String(p.sku),
        name: String(p.name),
        reason: "Published product has zero published variants",
      });
      continue;
    }
    const avail = Array.isArray(p.available_frame_materials)
      ? (p.available_frame_materials as string[])
      : [];
    const missing = avail.filter((m) => !pubMats.has(m));
    if (missing.length > 0) {
      inconsistentProducts.push({
        id: pid,
        sku: String(p.sku),
        name: String(p.name),
        reason: `Listed as ${avail.join("/")} but missing published ${missing.join("/")} variant`,
      });
    }
  }

  const belowCostRows = data.rows.filter((r) => r.issues.includes("below_cost"));
  const lowPriceRows = data.rows.filter((r) => r.issues.includes("low_price"));
  const identicalRows = data.rows.filter((r) => r.issues.includes("identical_material_price"));
  const missingPriceRows = data.rows.filter(
    (r) =>
      r.issues.includes("missing_price") ||
      r.issues.includes("zero_price") ||
      r.issues.includes("negative_price")
  );

  const summaryTiles = [
    { label: "Missing / ₹0 / Neg.", count: data.counts.missingPrice + data.counts.zeroPrice + data.counts.negativePrice, href: "/admin/products/pricing-manager?issue=missing_price", tone: "danger" as const },
    { label: "Below Cost", count: data.counts.belowCost, href: "/admin/products/pricing-manager?issue=below_cost", tone: "danger" as const },
    { label: `Below ₹${lowPriceThreshold}`, count: data.counts.lowPrice, href: "/admin/products/pricing-manager?issue=low_price", tone: "warning" as const },
    { label: "Identical Mat. Price", count: data.counts.identicalMaterialPrice, href: "/admin/products/pricing-manager?issue=identical_material_price", tone: "warning" as const },
    { label: "Incomplete Config", count: data.counts.incompleteVariant, href: "/admin/products/pricing-manager?issue=incomplete_variant", tone: "warning" as const },
    { label: "Missing MS/SS Photo", count: data.counts.missingImage, href: "/admin/products?filter=missing_photo", tone: "info" as const },
    { label: "Duplicate Designs", count: data.duplicateGroups.length, href: "/admin/products/pricing-manager?issue=duplicate_design", tone: "neutral" as const },
    { label: "Material Mismatch", count: inconsistentProducts.length, href: "#material-mismatch", tone: "info" as const },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link
          href="/admin"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-neutral-600 hover:text-neutral-950"
        >
          <ArrowLeft className="w-3.5 h-3.5" /> Back to Home
        </Link>
        <Link href="/admin/products/pricing-manager" className={adminBtnSecondary}>
          Open Bulk Price Manager
        </Link>
      </div>

      <AdminPageHeader
        eyebrow="Read-Only Audit & Review"
        title="Pricing Health Centre"
        subtitle="Non-destructive protection checks across all products and variants. Nothing is automatically changed or deleted — review and approve any fix explicitly."
      />

      {/* Configurable Warning Threshold */}
      <AdminSurface className="p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs font-semibold text-neutral-950">Low Selling Price Review Floor</p>
          <p className="text-[11px] text-neutral-500">
            Adjust this warning threshold anytime to flag unusually low prices for manual review.
          </p>
        </div>
        <form method="get" className="flex items-center gap-2">
          <span className="text-xs font-semibold text-neutral-500">₹</span>
          <input
            type="number"
            name="lowPrice"
            min={50}
            max={100000}
            step={50}
            defaultValue={lowPriceThreshold}
            aria-label="Low price review threshold"
            className="w-28 h-9 px-2.5 rounded-lg border border-neutral-300 text-xs font-semibold"
          />
          <button
            type="submit"
            className="h-9 px-3.5 rounded-lg bg-neutral-950 text-white text-xs font-semibold cursor-pointer"
          >
            Update Floor
          </button>
        </form>
      </AdminSurface>

      {/* Summary Tiles */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {summaryTiles.map((t) => (
          <Link
            key={t.label}
            href={t.href}
            className="bg-white border border-neutral-200 rounded-xl p-3.5 hover:border-neutral-400 transition-colors"
          >
            <span className="block text-[11px] text-neutral-500">{t.label}</span>
            <div className="flex items-center justify-between mt-1">
              <span className="text-2xl font-semibold text-neutral-950">{t.count}</span>
              <StatusPill tone={t.count > 0 ? t.tone : "success"}>
                {t.count > 0 ? "Review" : "Clean"}
              </StatusPill>
            </div>
          </Link>
        ))}
      </div>

      {/* Identical Material Prices (Review Only) */}
      <AdminSurface className="overflow-hidden">
        <div className="px-4 py-3 border-b border-neutral-100 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-amber-600" />
            <h2 className="text-sm font-semibold text-neutral-950">
              Identical Prices Across Different Materials ({identicalRows.length})
            </h2>
          </div>
          <span className="text-[11px] text-neutral-500">Review only — may be intentional</span>
        </div>
        {identicalRows.length === 0 ? (
          <p className="px-4 py-5 text-xs text-neutral-500 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600" /> No identical material prices detected.
          </p>
        ) : (
          <ul className="divide-y divide-neutral-100 text-xs">
            {identicalRows.slice(0, 30).map((r) => (
              <li key={r.variant_id} className="px-4 py-2.5 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <Link href={`/admin/products/${r.product_id}`} className="font-semibold text-neutral-950 hover:underline">
                    {r.product_name}
                  </Link>
                  <span className="block font-mono text-[10px] text-neutral-500">
                    {r.variant_code} · {r.surface_label ?? "Default"} · {r.size_label}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <strong className="text-neutral-950">₹{r.calculated_selling_price}</strong>
                  <Link href={`/admin/products/${r.product_id}`} className="text-neutral-600 hover:text-black inline-flex items-center gap-0.5">
                    Edit <ArrowRight className="w-3 h-3" />
                  </Link>
                </div>
              </li>
            ))}
          </ul>
        )}
      </AdminSurface>

      {/* Below Cost & Low Price */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <AdminSurface className="overflow-hidden">
          <div className="px-4 py-3 border-b border-neutral-100">
            <h2 className="text-sm font-semibold text-neutral-950">
              Below Cost ({belowCostRows.length})
            </h2>
          </div>
          {belowCostRows.length === 0 ? (
            <p className="px-4 py-5 text-xs text-neutral-500">No variants priced below recorded manufacturing cost.</p>
          ) : (
            <ul className="divide-y divide-neutral-100 text-xs">
              {belowCostRows.slice(0, 20).map((r) => (
                <li key={r.variant_id} className="px-4 py-2.5 flex justify-between gap-2">
                  <Link href={`/admin/products/${r.product_id}`} className="truncate font-medium text-neutral-900 hover:underline">
                    {r.variant_code}
                  </Link>
                  <span className="text-red-700 font-semibold shrink-0">
                    Sell ₹{r.calculated_selling_price} vs Cost ₹{r.manufacturing_cost}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </AdminSurface>

        <AdminSurface className="overflow-hidden">
          <div className="px-4 py-3 border-b border-neutral-100">
            <h2 className="text-sm font-semibold text-neutral-950">
              Below ₹{lowPriceThreshold} Floor ({lowPriceRows.length})
            </h2>
          </div>
          {lowPriceRows.length === 0 ? (
            <p className="px-4 py-5 text-xs text-neutral-500">No variants priced below ₹{lowPriceThreshold}.</p>
          ) : (
            <ul className="divide-y divide-neutral-100 text-xs">
              {lowPriceRows.slice(0, 20).map((r) => (
                <li key={r.variant_id} className="px-4 py-2.5 flex justify-between gap-2">
                  <Link href={`/admin/products/${r.product_id}`} className="truncate font-medium text-neutral-900 hover:underline">
                    {r.variant_code}
                  </Link>
                  <span className="text-amber-800 font-semibold shrink-0">
                    ₹{r.calculated_selling_price}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </AdminSurface>
      </div>

      {/* Missing / Zero / Negative Prices */}
      <AdminSurface className="overflow-hidden">
        <div className="px-4 py-3 border-b border-neutral-100">
          <h2 className="text-sm font-semibold text-neutral-950">
            Missing, ₹0, or Negative Prices ({missingPriceRows.length})
          </h2>
        </div>
        {missingPriceRows.length === 0 ? (
          <p className="px-4 py-5 text-xs text-neutral-500">Every active non-quote variant has a valid price.</p>
        ) : (
          <ul className="divide-y divide-neutral-100 text-xs">
            {missingPriceRows.slice(0, 25).map((r) => (
              <li key={r.variant_id} className="px-4 py-2.5 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <Link href={`/admin/products/${r.product_id}`} className="font-semibold text-neutral-950 hover:underline">
                    {r.product_name}
                  </Link>
                  <span className="block font-mono text-[10px] text-neutral-500">{r.variant_code}</span>
                </div>
                <StatusPill tone="danger">{r.status === "PUBLISHED" ? "Published" : "Draft"} · Needs Price</StatusPill>
              </li>
            ))}
          </ul>
        )}
      </AdminSurface>

      {/* Material Mismatch & Duplicate Build Categories */}
      <div id="material-mismatch" className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <AdminSurface className="overflow-hidden">
          <div className="px-4 py-3 border-b border-neutral-100">
            <h2 className="text-sm font-semibold text-neutral-950">
              Inconsistent Material Availability ({inconsistentProducts.length})
            </h2>
          </div>
          {inconsistentProducts.length === 0 ? (
            <p className="px-4 py-5 text-xs text-neutral-500">All active products match their published variant materials.</p>
          ) : (
            <ul className="divide-y divide-neutral-100 text-xs">
              {inconsistentProducts.slice(0, 20).map((p) => (
                <li key={p.id} className="px-4 py-2.5">
                  <Link href={`/admin/products/${p.id}`} className="font-semibold text-neutral-950 hover:underline">
                    {p.sku} · {p.name}
                  </Link>
                  <p className="text-[11px] text-neutral-500">{p.reason}</p>
                </li>
              ))}
            </ul>
          )}
        </AdminSurface>

        <AdminSurface className="overflow-hidden">
          <div className="px-4 py-3 border-b border-neutral-100">
            <h2 className="text-sm font-semibold text-neutral-950">
              Duplicate Active Build Categories ({data.duplicateBuildGroups.length})
            </h2>
          </div>
          {data.duplicateBuildGroups.length === 0 ? (
            <p className="px-4 py-5 text-xs text-neutral-500">No duplicate active build category rows detected.</p>
          ) : (
            <ul className="divide-y divide-neutral-100 text-xs">
              {data.duplicateBuildGroups.map((g) => (
                <li key={`${g.frame_material}-${g.level}`} className="px-4 py-2.5 flex justify-between gap-2">
                  <span className="font-semibold text-neutral-950">
                    {g.frame_material} · {g.level}
                  </span>
                  <span className="text-amber-800 font-medium">
                    {g.count} active rows ({g.labels.join(", ")})
                  </span>
                </li>
              ))}
            </ul>
          )}
        </AdminSurface>
      </div>
    </div>
  );
}
