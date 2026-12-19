import "server-only";

import Link from "next/link";
import { connection } from "next/server";
import { ArrowRight } from "lucide-react";
import { requireAdmin } from "@/lib/admin/auth";
import { createServerClient } from "@/lib/supabase/server";
import { listMediaRegistry } from "@/lib/media/registry";

export const instant = false;

export default async function AdminDashboardPage() {
  await connection();
  await requireAdmin();
  const db = createServerClient();

  const todayIso = new Date().toISOString().slice(0, 10);

  const [
    productsRes,
    variantsRes,
    quotesRes,
    quotesCountRes,
    whatsappQuotesCountRes,
    quotationsSentQuotesCountRes,
    pendingQuotesCountRes,
    ordersRes,
    leadsRes,
    projectEnqRes,
    auditRes,
    mediaAssets,
  ] = await Promise.all([
    db.from("products").select("*", { count: "exact", head: true }).eq("is_active", true),
    db
      .from("product_variants")
      .select("*", { count: "exact", head: true })
      .eq("status", "PUBLISHED")
      .eq("is_active", true),
    db
      .from("quotes")
      .select("id, reference, customer_name, lead_source, status, whatsapp_clicked_at, total_amount, created_at")
      .in("status", ["NEW_ENQUIRY", "QUOTATION_SENT", "NEGOTIATION"])
      .order("created_at", { ascending: false })
      .limit(10),
    db.from("quotes").select("*", { count: "exact", head: true }),
    db
      .from("quotes")
      .select("*", { count: "exact", head: true })
      .or("lead_source.eq.WHATSAPP_ENQUIRY,whatsapp_clicked_at.not.is.null"),
    db
      .from("quotes")
      .select("*", { count: "exact", head: true })
      .in("status", ["QUOTATION_SENT", "NEGOTIATION"]),
    db
      .from("quotes")
      .select("*", { count: "exact", head: true })
      .in("status", ["NEW_ENQUIRY", "QUOTATION_SENT", "NEGOTIATION"]),
    db
      .from("orders")
      .select("*", { count: "exact", head: true })
      .eq("archived", false),
    db
      .from("leads")
      .select("id, kind, status, details_json, created_at")
      .eq("archived", false)
      .order("created_at", { ascending: false })
      .limit(500),
    db
      .from("project_enquiries")
      .select(
        "id, enquiry_ref, name, customer_type, project_name, lead_status, follow_up_date, lead_source, utm_source, estimated_value, created_at"
      )
      .eq("archived", false)
      .order("created_at", { ascending: false })
      .limit(500),
    db
      .from("admin_audit_log")
      .select("id, action, target_table, summary, actor_email, created_at")
      .order("created_at", { ascending: false })
      .limit(8),
    listMediaRegistry(),
  ]);

  const legacyLeads = leadsRes.data ?? [];
  const projectEnquiries = projectEnqRes.error ? [] : (projectEnqRes.data ?? []);
  const pendingQuotes = quotesRes.data ?? [];

  const totalEnquiries = legacyLeads.length + projectEnquiries.length;
  const qualifiedLeads = projectEnquiries.filter((e) =>
    ["Requirement Review", "Quotation Preparation", "Quotation Sent", "Negotiation"].includes(
      String(e.lead_status)
    )
  ).length;
  const quotationsSent =
    projectEnquiries.filter((e) => e.lead_status === "Quotation Sent").length +
    (quotationsSentQuotesCountRes.count ?? 0);
  const whatsappClicksCount = whatsappQuotesCountRes.count ?? 0;
  const totalQuotesCount = quotesCountRes.count ?? 0;
  const submittedEnquiriesCount =
    Math.max(0, totalQuotesCount - whatsappClicksCount) + totalEnquiries;
  const pendingQuotesCount = pendingQuotesCountRes.count ?? pendingQuotes.length;
  const confirmedProjects = projectEnquiries.filter((e) =>
    ["Confirmed", "In Production", "Completed"].includes(String(e.lead_status))
  ).length;

  const conversionRate =
    projectEnquiries.length > 0
      ? `${((confirmedProjects / projectEnquiries.length) * 100).toFixed(1)}%`
      : "N/A";

  // Enquiry sources breakdown
  const sourceCounts = new Map<string, number>();
  for (const e of projectEnquiries) {
    const src = String(e.utm_source || e.lead_source || "Direct / Website");
    sourceCounts.set(src, (sourceCounts.get(src) ?? 0) + 1);
  }
  for (const l of legacyLeads) {
    const src = String(l.kind || "B2B Lead");
    sourceCounts.set(src, (sourceCounts.get(src) ?? 0) + 1);
  }

  // Upcoming follow-ups
  const upcomingFollowUps = projectEnquiries
    .filter((e) => e.follow_up_date && String(e.follow_up_date) >= todayIso)
    .sort((a, b) => String(a.follow_up_date).localeCompare(String(b.follow_up_date)))
    .slice(0, 6);

  // Media replacement summary
  const mediaNeedsReplacement = mediaAssets.filter((m) =>
    ["TEMPORARY_STOCK", "AI_CONCEPT", "REPLACEMENT_REQUIRED"].includes(m.replacement_status)
  ).length;
  const mediaOriginal = mediaAssets.filter((m) =>
    ["ORIGINAL_COMPANY_MEDIA", "VERIFIED_PROJECT_MEDIA"].includes(m.replacement_status)
  ).length;

  const b2bMetricCards = [
    { label: "Total Enquiries", value: submittedEnquiriesCount, href: "/admin/leads" },
    { label: "WhatsApp Enquiries", value: whatsappClicksCount, href: "/admin/leads" },
    { label: "Pending Quotes", value: pendingQuotesCount, href: "/admin/leads" },
    { label: "Quotations Sent", value: quotationsSent, href: "/admin/leads" },
    { label: "Confirmed Projects", value: confirmedProjects, href: "/admin/pipeline" },
    { label: "Active Orders", value: ordersRes.count ?? 0, href: "/admin/orders" },
    { label: "Qualified Leads", value: qualifiedLeads, href: "/admin/pipeline" },
    { label: "Project Conversion Rate", value: conversionRate, href: "/admin/pipeline" },
  ];

  const catalogCards = [
    { label: "Active Products", value: productsRes.count ?? 0, href: "/admin/products" },
    { label: "Published Variants", value: variantsRes.count ?? 0, href: "/admin/products" },
    {
      label: "Media Slots Needing Original",
      value: mediaNeedsReplacement,
      href: "/admin/media",
    },
    { label: "Verified / Original Media", value: mediaOriginal, href: "/admin/media" },
  ];

  return (
    <div className="space-y-6 pb-12">
      <div>
        <h1 className="text-2xl font-black text-[#111111] tracking-tight">
          Factory Console &amp; Manufacturing CMS
        </h1>
        <p className="text-xs text-neutral-500 mt-1">
          Live metrics computed from actual Supabase database records.
        </p>
      </div>

      {/* B2B Lead & Enquiry Metrics */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {b2bMetricCards.map((c) => (
          <Link
            key={c.label}
            href={c.href}
            className="bg-white rounded-xl border border-neutral-200 p-5 hover:border-neutral-400 transition-colors"
          >
            <p className="text-[10px] font-bold uppercase tracking-wider text-neutral-500">
              {c.label}
            </p>
            <p className="text-2xl font-black text-[#111111] mt-1">{c.value}</p>
          </Link>
        ))}
      </div>

      {/* Catalog & Media Replacement Summary */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {catalogCards.map((c) => (
          <Link
            key={c.label}
            href={c.href}
            className="bg-neutral-50 rounded-xl border border-neutral-200 p-4 hover:border-neutral-400 transition-colors"
          >
            <p className="text-[10px] font-bold uppercase tracking-wider text-neutral-500">
              {c.label}
            </p>
            <p className="text-xl font-black text-[#111111] mt-1">{c.value}</p>
          </Link>
        ))}
      </div>

      {/* Sources, Upcoming Follow-Ups & Recent Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white rounded-xl border border-neutral-200 p-5 space-y-3">
          <h2 className="text-sm font-bold text-[#111111]">Enquiry Sources</h2>
          {sourceCounts.size === 0 ? (
            <p className="text-xs text-neutral-500">No enquiry source data recorded yet.</p>
          ) : (
            <ul className="divide-y divide-neutral-100 text-xs">
              {Array.from(sourceCounts.entries()).map(([src, count]) => (
                <li key={src} className="py-2 flex justify-between gap-2">
                  <span className="truncate text-neutral-700">{src}</span>
                  <strong className="font-bold text-[#111111]">{count}</strong>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="bg-white rounded-xl border border-neutral-200 p-5 space-y-3">
          <h2 className="text-sm font-bold text-[#111111]">Pending Quotations</h2>
          {pendingQuotes.length === 0 ? (
            <p className="text-xs text-neutral-500">No pending quotations awaiting follow-up.</p>
          ) : (
            <ul className="divide-y divide-neutral-100 text-xs">
              {pendingQuotes.slice(0, 6).map((q) => (
                <li key={q.id} className="py-2 flex items-center justify-between gap-2">
                  <Link href={`/admin/quotes/${q.id}`} className="truncate font-medium hover:underline">
                    <strong className="font-mono">{String(q.reference ?? q.id.slice(0, 8))}</strong>{" "}
                    · {String(q.customer_name || "Customer")}
                  </Link>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-neutral-100 text-neutral-700 shrink-0">
                    {q.total_amount != null ? `₹${Number(q.total_amount).toLocaleString("en-IN")}` : String(q.status)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="bg-white rounded-xl border border-neutral-200 p-5 space-y-3">
          <h2 className="text-sm font-bold text-[#111111]">Upcoming Follow-Ups</h2>
          {upcomingFollowUps.length === 0 ? (
            <p className="text-xs text-neutral-500">No upcoming follow-up dates scheduled.</p>
          ) : (
            <ul className="divide-y divide-neutral-100 text-xs">
              {upcomingFollowUps.map((f) => (
                <li key={f.id} className="py-2 flex justify-between gap-2">
                  <span className="truncate">
                    <strong className="font-mono">{f.enquiry_ref}</strong> · {f.project_name}
                  </span>
                  <span className="text-neutral-500 shrink-0">{f.follow_up_date}</span>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="bg-white rounded-xl border border-neutral-200 p-5 space-y-3">
          <h2 className="text-sm font-bold text-[#111111]">Recent Admin Activity</h2>
          {(auditRes.data ?? []).length === 0 ? (
            <p className="text-xs text-neutral-500">No audit entries yet.</p>
          ) : (
            <ul className="divide-y divide-neutral-100 text-xs">
              {(auditRes.data ?? []).map((log) => (
                <li key={log.id} className="py-2">
                  <p className="font-medium text-neutral-800 truncate">{log.summary}</p>
                  <p className="text-[10px] text-neutral-500">
                    {log.actor_email || "System"} · {String(log.created_at).slice(0, 10)}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      {/* Quick Actions */}
      <div className="bg-white rounded-xl border border-neutral-200 p-5 space-y-3">
        <h2 className="text-sm font-bold text-[#111111]">Quick Actions</h2>
        <div className="flex flex-wrap gap-3 text-xs">
          <Link
            href="/admin/products/quick-prices"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#111111] text-white font-bold"
          >
            Quick Price Editor <ArrowRight className="w-3.5 h-3.5" />
          </Link>
          <Link
            href="/admin/products/quick-add"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-neutral-300 font-bold text-neutral-800"
          >
            Quick Add Product
          </Link>
          <Link
            href="/admin/leads"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-neutral-300 font-bold text-neutral-800"
          >
            Manage Enquiries
          </Link>
          <a
            href="/api/admin/products/export-csv"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-neutral-300 font-bold text-neutral-800"
          >
            Export Catalogue CSV
          </a>
          <Link
            href="/admin/pipeline"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-neutral-300 font-bold text-neutral-800"
          >
            Lead Pipeline
          </Link>
          <Link
            href="/admin/cms"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-neutral-300 font-bold text-neutral-800"
          >
            Website CMS
          </Link>
          <Link
            href="/admin/media"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-neutral-300 font-bold text-neutral-800"
          >
            Media Replacement Dashboard
          </Link>
          <Link
            href="/admin/knowledge"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-neutral-300 font-bold text-neutral-800"
          >
            Knowledge Centre
          </Link>
          <Link
            href="/admin/products/new"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-neutral-300 font-bold text-neutral-800"
          >
            New Product
          </Link>
        </div>
      </div>
    </div>
  );
}
