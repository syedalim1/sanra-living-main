import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import type { QuotePricingLine, QuotePricingSummary } from "@/lib/admin/quote-pricing";
import { requireAdminApi } from "@/lib/admin/auth";
import { createServerClient } from "@/lib/supabase/server";
import { buildBulkQuotePdf, type BulkQuoteLine } from "@/lib/pdf/bulkQuotePdf";

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await requireAdminApi();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;
  if (!z.string().uuid().safeParse(id).success) {
    return NextResponse.json({ error: "Quotation not found" }, { status: 404 });
  }
  const db = createServerClient();

  const [quoteResult, totalsResult] = await Promise.all([
    db.from("quotes").select("reference, created_at, valid_until").eq("id", id).maybeSingle(),
    db.rpc("admin_quote_totals", { p_quote_id: id }).single<QuotePricingSummary & { items: QuotePricingLine[] }>(),
  ]);

  if (quoteResult.error || totalsResult.error) {
    return NextResponse.json({ error: "Unable to load the quotation." }, { status: 500 });
  }
  const quote = quoteResult.data;
  if (!quote) {
    return NextResponse.json({ error: "Quotation not found" }, { status: 404 });
  }
  const pricing = totalsResult.data;
  const lines: BulkQuoteLine[] = pricing.items.map((item) => ({
    item: `${item.name} (${item.sku})`,
    configuration: [item.configuration, item.size, item.line_total != null
      ? `${item.price_basis === "GST_INCLUSIVE" ? "Incl." : "Excl."} ${item.gst_rate}% GST`
      : null].filter(Boolean).join(" · "),
    quantity: item.quantity,
    unitPrice: item.line_total != null ? item.unit_price : null,
    lineTotal: item.line_total,
  }));

  const pdfBytes = await buildBulkQuotePdf({
    reference: quote.reference as string,
    issueDate: new Date(quote.created_at as string),
    validUntil: new Date(quote.valid_until as string),
    lines,
    grandTotal: pricing.total_amount,
    hasQuoteRows: pricing.priced_count < pricing.item_count,
  });

  return new NextResponse(Buffer.from(pdfBytes), {
    status: 200,
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="SANRA-Quote-${quote.reference}.pdf"`,
      "Cache-Control": "no-store",
    },
  });
}
