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
        "id, sku, product_name, public_snapshot_json, quantity, unit_price, negotiated_unit_price, line_total, price_basis, gst_rate, requires_quote"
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

  return (
    <div className="space-y-6 pb-12">
      <Link
        href="/admin/leads"
        className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-neutral-500 hover:text-black"
      >
        <ArrowLeft className="w-3.5 h-3.5" />
        Back to Enquiries &amp; Quotations
      </Link>

      <QuoteDetailClient quote={quote} items={itemResult.data ?? []} totals={{
        item_count: totals.item_count,
        priced_count: totals.priced_count,
        subtotal: totals.subtotal,
        gst_amount: totals.gst_amount,
        total_amount: totals.total_amount,
      }} />
    </div>
  );
}
