import "server-only";

import Link from "next/link";
import { connection } from "next/server";
import { ArrowLeft, Search } from "lucide-react";
import { requireAdmin } from "@/lib/admin/auth";
import { createServerClient } from "@/lib/supabase/server";
import { loadPricingManagerData } from "@/lib/admin/pricingManager";
import PricingManagerClient from "./PricingManagerClient";

export const metadata = {
  title: "Universal Variant & Pricing Manager | SANRA Internal",
  robots: { index: false, follow: false },
};

export const instant = false;

export default async function UniversalPricingManagerPage({
  searchParams,
}: {
  searchParams: Promise<{
    q?: string;
    category?: string;
    material?: string;
    surface?: string;
    size?: string;
    build?: string;
    issue?: string;
    page?: string;
  }>;
}) {
  await connection();
  await requireAdmin();
  const sp = await searchParams;
  const db = createServerClient();

  const data = await loadPricingManagerData(db, {
    q: sp.q,
    category: sp.category,
    material: sp.material,
    surface: sp.surface,
    size: sp.size,
    build: sp.build,
    issue: sp.issue,
    page: Number(sp.page) || 1,
    pageSize: 50,
  });

  const buildUrl = (overrides: Record<string, string | undefined>) => {
    const params = new URLSearchParams();
    const merged: Record<string, string | undefined> = {
      q: sp.q,
      category: sp.category,
      material: sp.material,
      surface: sp.surface,
      size: sp.size,
      build: sp.build,
      issue: sp.issue,
      ...overrides,
    };
    for (const [k, v] of Object.entries(merged)) {
      if (v) params.set(k, v);
    }
    const qs = params.toString();
    return qs ? `/admin/products/pricing-manager?${qs}` : "/admin/products/pricing-manager";
  };

  const exportParams = new URLSearchParams();
  for (const [k, v] of Object.entries(sp)) {
    if (k !== "page" && v) exportParams.set(k, v);
  }

  const issueCards = [
    { key: "", label: "All Variants", count: data.counts.totalVariants },
    { key: "missing_price", label: "Missing Price", count: data.counts.missingPrice },
    { key: "zero_price", label: "₹0 Price", count: data.counts.zeroPrice },
    { key: "below_cost", label: "Below Cost", count: data.counts.belowCost },
    { key: "low_price", label: `Below ₹${data.lowPriceThreshold}`, count: data.counts.lowPrice },
    { key: "identical_material_price", label: "Identical Mat. Price", count: data.counts.identicalMaterialPrice },
    { key: "incomplete_variant", label: "Incomplete", count: data.counts.incompleteVariant },
    { key: "missing_image", label: "Missing MS/SS Photo", count: data.counts.missingImage },
    { key: "duplicate_design", label: "Duplicate Designs", count: data.counts.duplicateDesign },
  ];

  return (
    <div className="space-y-5 pb-12">
      <div>
        <Link
          href="/admin/products"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-neutral-600 hover:text-black mb-2"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Back to Products
        </Link>
        <h1 className="text-2xl font-black text-[#111111] tracking-tight">
          Universal Variant &amp; Pricing Manager
        </h1>
        <p className="text-xs text-neutral-500 mt-1">
          Excel-style bulk editor to compare Standard vs Premium prices, catch missing or identical material prices, manage publishing, and import/export CSVs with preview validation.
        </p>
      </div>

      {/* Clickable Issue Summary Filters */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 xl:grid-cols-9 gap-2.5">
        {issueCards.map((c) => {
          const active = (sp.issue ?? "") === c.key;
          return (
            <Link
              key={c.label}
              href={buildUrl({ issue: c.key || undefined, page: undefined })}
              className={`rounded-xl border p-3 transition-colors ${
                active
                  ? "border-[#111111] bg-[#111111] text-white"
                  : "border-neutral-200 bg-white text-[#111111] hover:border-neutral-400"
              }`}
            >
              <span className={`block text-[10px] font-bold uppercase tracking-wider ${active ? "text-neutral-300" : "text-neutral-500"}`}>
                {c.label}
              </span>
              <span className="block text-xl font-black mt-0.5">{c.count}</span>
            </Link>
          );
        })}
      </div>

      {/* Filter Form */}
      <form method="get" className="bg-white rounded-xl border border-neutral-200 p-3.5 grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-7 gap-2.5 text-xs">
        {sp.issue && <input type="hidden" name="issue" value={sp.issue} />}
        <div className="relative sm:col-span-2 lg:col-span-2">
          <Search className="w-3.5 h-3.5 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            name="q"
            defaultValue={sp.q ?? ""}
            placeholder="Search SKU or product name..."
            className="w-full pl-8 pr-3 py-2 rounded-lg border border-neutral-300"
          />
        </div>
        <select name="category" defaultValue={sp.category ?? ""} className="px-2.5 py-2 rounded-lg border border-neutral-300 bg-white">
          <option value="">All Categories</option>
          {data.filterOptions.categories.map((cat) => (
            <option key={cat} value={cat}>{cat}</option>
          ))}
        </select>
        <select name="material" defaultValue={sp.material ?? ""} className="px-2.5 py-2 rounded-lg border border-neutral-300 bg-white">
          <option value="">MS &amp; SS</option>
          <option value="MS">Mild Steel (MS)</option>
          <option value="SS">Stainless Steel (SS)</option>
        </select>
        <select name="surface" defaultValue={sp.surface ?? ""} className="px-2.5 py-2 rounded-lg border border-neutral-300 bg-white">
          <option value="">All Materials</option>
          {data.filterOptions.surfaces.map((s) => (
            <option key={s.code} value={s.code}>{s.label}</option>
          ))}
        </select>
        <select name="size" defaultValue={sp.size ?? ""} className="px-2.5 py-2 rounded-lg border border-neutral-300 bg-white">
          <option value="">All Sizes</option>
          {data.filterOptions.sizes.map((sz) => (
            <option key={sz} value={sz}>{sz}</option>
          ))}
        </select>
        <div className="flex gap-2">
          <select name="build" defaultValue={sp.build ?? ""} className="flex-1 min-w-0 px-2.5 py-2 rounded-lg border border-neutral-300 bg-white">
            <option value="">All Builds</option>
            {data.filterOptions.builds.map((b) => (
              <option key={b.level} value={b.level}>{b.label}</option>
            ))}
          </select>
          <button type="submit" className="px-3.5 py-2 rounded-lg bg-[#111111] text-white font-bold">
            Go
          </button>
        </div>
      </form>

      <PricingManagerClient
        rows={data.rows}
        recentHistory={data.recentHistory}
        exportQuery={exportParams.toString()}
      />

      {data.totalPages > 1 && (
        <div className="flex items-center justify-between text-xs pt-2">
          <span className="text-neutral-500">
            Page {data.page} of {data.totalPages} · {data.totalMatching} matching variants
          </span>
          <div className="flex gap-2">
            {data.page > 1 && (
              <Link
                href={buildUrl({ page: String(data.page - 1) })}
                className="px-3 py-1.5 rounded border border-neutral-300 bg-white font-semibold"
              >
                Previous
              </Link>
            )}
            {data.page < data.totalPages && (
              <Link
                href={buildUrl({ page: String(data.page + 1) })}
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
