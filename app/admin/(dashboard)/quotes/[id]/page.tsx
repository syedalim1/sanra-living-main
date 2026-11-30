import "server-only";

import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import type { QuotePricingSummary } from "@/lib/admin/quote-pricing";
import { z } from "zod";
import { ArrowLeft } from "lucide-react";
import { requireAdmin } from "@/lib/admin/auth";
import { createServerClient } from "@/lib/supabase/server";
import QuoteDetailClient from "./QuoteDetailClient";

export const instant = false;

export default async function AdminQuoteDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await connection();
  await requireAdmin();
  const db = createServerClient();
  const { id } = await params;
  if (!z.string().uuid().safeParse(id).success) notFound();

  const [quoteResult, itemResult, totalsResult] = await Promise.all([
    db.from("quotes").select("*").eq("id", id).maybeSingle(),
    db
      .from("quote_items")
      .select(
        "id, product_id, variant_id, sku, product_name, public_snapshot_json, quantity, unit_price, negotiated_unit_price, line_total, price_basis, gst_rate, requires_quote"
      )
      .eq("quote_id", id)
      .order("created_at"),
    db.rpc("admin_quote_totals", { p_quote_id: id }).single<QuotePricingSummary>(),
  ]);

  if (quoteResult.error || itemResult.error || totalsResult.error) {
    throw new Error("Unable to load quotation details.");
  }
  const quote = quoteResult.data;
  if (!quote) notFound();
  const totals = totalsResult.data;

  const itemsData = itemResult.data ?? [];
  const variantIds = [...new Set(itemsData.map((i) => i.variant_id).filter(Boolean) as string[])];
  const productIds = [...new Set(itemsData.map((i) => i.product_id).filter(Boolean) as string[])];

  const [variantsRes, productsRes, buildCatsRes] = await Promise.all([
    variantIds.length
      ? db.from("product_variants").select("id, product_id, frame_material, build_category_id").in("id", variantIds)
      : Promise.resolve({ data: [] as Array<{ id: string; product_id: string; frame_material: string; build_category_id: string }> }),
    productIds.length
      ? db.from("products").select("id, frame_material, warranty_years, warranty_terms, warranty_text").in("id", productIds)
      : Promise.resolve({ data: [] as Array<{ id: string; frame_material: string; warranty_years: number | null; warranty_terms: string | null; warranty_text: string | null }> }),
    db.from("build_categories").select("id, warranty_years, warranty_terms"),
  ]);

  const variantMap = new Map((variantsRes.data ?? []).map((v) => [v.id, v]));
  const productMap = new Map((productsRes.data ?? []).map((p) => [p.id, p]));
  const buildMap = new Map((buildCatsRes.data ?? []).map((b) => [b.id, b]));

  const resolvedYears: number[] = [];
  const resolvedTerms = new Set<string>();
  let hasUnconfiguredItem = false;
  for (const item of itemsData) {
    const variant = item.variant_id ? variantMap.get(item.variant_id) : undefined;
    const product = item.product_id
      ? productMap.get(item.product_id)
      : variant?.product_id
      ? productMap.get(variant.product_id)
      : undefined;
    const build = variant?.build_category_id ? buildMap.get(variant.build_category_id) : undefined;
    const years = product?.warranty_years ?? build?.warranty_years ?? null;
    if (years != null) {
      resolvedYears.push(years);
    } else {
      hasUnconfiguredItem = true;
    }
    const terms = product?.warranty_terms?.trim() || build?.warranty_terms?.trim() || product?.warranty_text?.trim();
    if (terms) resolvedTerms.add(terms);
  }
  const distinctYears = [...new Set(resolvedYears)].sort((a, b) => a - b);
  const suggestedWarrantyYears = distinctYears.length === 1 && !hasUnconfiguredItem ? distinctYears[0] : null;
  const warrantySummaryHint =
    distinctYears.length > 1
      ? `Mixed per-item warranty (${distinctYears.map((y) => `${y} yr`).join(", ")}). Leave blank to preserve each item's warranty.`
      : distinctYears.length === 1 && !hasUnconfiguredItem
      ? `Auto-resolved from items: ${distinctYears[0]} year${distinctYears[0] === 1 ? "" : "s"}.`
      : "No uniform warranty configured on all items — enter years here or configure on products/materials before handover.";
  const suggestedWarrantyTerms = resolvedTerms.size > 0 ? [...resolvedTerms].join(" ") : null;

  return (
    <div className="space-y-6 pb-12">
      <Link
        href="/admin/leads"
        className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-neutral-500 hover:text-black"
      >
        <ArrowLeft className="w-3.5 h-3.5" />
        Back to Enquiries &amp; Quotations
      </Link>

      <QuoteDetailClient
        quote={quote}
        items={itemsData}
        totals={{
          item_count: totals.item_count,
          priced_count: totals.priced_count,
          subtotal: totals.subtotal,
          gst_amount: totals.gst_amount,
          total_amount: totals.total_amount,
        }}
        suggestedWarrantyYears={suggestedWarrantyYears}
        suggestedWarrantyTerms={suggestedWarrantyTerms}
        warrantySummaryHint={warrantySummaryHint}
      />
    </div>
  );
}
