import "server-only";

import Link from "next/link";
import { connection } from "next/server";
import {
  AlertTriangle,
  ArrowRight,
  Camera,
  ChevronDown,
  IndianRupee,
  MessageSquare,
  Package,
  Plus,
} from "lucide-react";
import { requireAdmin } from "@/lib/admin/auth";
import { createServerClient } from "@/lib/supabase/server";
import { loadPricingManagerData } from "@/lib/admin/pricingManager";
import { listMediaRegistry } from "@/lib/media/registry";
import {
  AdminPageHeader,
  AdminSurface,
  StatusPill,
  adminBtnPrimary,
  adminBtnSecondary,
} from "@/components/admin/ui/AdminPrimitives";

export const instant = false;

export default async function AdminDashboardPage() {
  await connection();
  await requireAdmin();
  const db = createServerClient();

  const todayIso = new Date().toISOString().slice(0, 10);

  const [
    activeProductsCountRes,
    draftProductsCountRes,
    pendingQuotesCountRes,
    whatsappQuotesCountRes,
    activeOrdersCountRes,
    newLeadsCountRes,
    projectEnqRes,
    auditRes,
    pricingData,
    mediaAssets,
    productsListRes,
    publishedVarsRes,
  ] = await Promise.all([
    db.from("products").select("*", { count: "exact", head: true }).eq("is_active", true),
    db.from("products").select("*", { count: "exact", head: true }).eq("is_active", false),
    db
      .from("quotes")
      .select("*", { count: "exact", head: true })
      .in("status", ["NEW_ENQUIRY", "QUOTATION_SENT", "NEGOTIATION"]),
    db
      .from("quotes")
      .select("*", { count: "exact", head: true })
      .or("lead_source.eq.WHATSAPP_ENQUIRY,whatsapp_clicked_at.not.is.null"),
    db.from("orders").select("*", { count: "exact", head: true }).eq("archived", false),
    db
      .from("leads")
      .select("*", { count: "exact", head: true })
      .eq("archived", false)
      .eq("status", "NEW"),
    db
      .from("project_enquiries")
      .select("id, enquiry_ref, project_name, lead_status, follow_up_date, utm_source, lead_source")
      .eq("archived", false)
      .order("created_at", { ascending: false })
      .limit(200),
    db
      .from("admin_audit_log")
      .select("id, summary, actor_email, created_at")
      .order("created_at", { ascending: false })
      .limit(8),
    loadPricingManagerData(db, { pageSize: 10, lowPriceThreshold: 500 }),
    listMediaRegistry(),
    db
      .from("products")
      .select("id, is_active, available_frame_materials")
      .eq("is_active", true),
    db
      .from("product_variants")
      .select("product_id, frame_material")
      .eq("is_active", true)
      .eq("status", "PUBLISHED"),
  ]);

  const projectEnquiries = projectEnqRes.error ? [] : (projectEnqRes.data ?? []);
  const pendingProjectEnqCount = projectEnquiries.filter((e) =>
    ["New", "Contacted", "Requirement Review", "Quotation Preparation"].includes(
      String(e.lead_status)
    )
  ).length;
  const confirmedProjects = projectEnquiries.filter((e) =>
    ["Confirmed", "In Production", "Completed"].includes(String(e.lead_status))
  ).length;

  const activeProducts = activeProductsCountRes.count ?? 0;
  const draftProducts = draftProductsCountRes.count ?? 0;
  const pendingEnquiries = (newLeadsCountRes.count ?? 0) + pendingProjectEnqCount;
  const pendingQuotations = pendingQuotesCountRes.count ?? 0;
  const activeOrders = activeOrdersCountRes.count ?? 0;

  // Products with zero published variants & inconsistent frame material availability
  const pubMatsByProd = new Map<string, Set<string>>();
  for (const v of publishedVarsRes.data ?? []) {
    const pid = String(v.product_id);
    if (!pubMatsByProd.has(pid)) pubMatsByProd.set(pid, new Set());
    pubMatsByProd.get(pid)!.add(String(v.frame_material));
  }
  let noPublishedVariantsCount = 0;
  let inconsistentMaterialCount = 0;
  for (const p of productsListRes.data ?? []) {
    const pid = String(p.id);
    const pubMats = pubMatsByProd.get(pid);
    if (!pubMats || pubMats.size === 0) {
      noPublishedVariantsCount += 1;
      continue;
    }
    const avail = Array.isArray(p.available_frame_materials)
      ? (p.available_frame_materials as string[])
      : [];
    if (avail.some((m) => !pubMats.has(m))) {
      inconsistentMaterialCount += 1;
    }
  }

  // Accurate fleet-wide counts computed across all variants in loadPricingManagerData
  const lowPriceThreshold = pricingData.lowPriceThreshold;
  const lowPriceCount = pricingData.counts.lowPrice;
  const belowCostCount = pricingData.counts.belowCost;

  const attentionItems = [
    {
      label: "Products missing required MS/SS photos",
      count: pricingData.counts.missingImage,
      href: "/admin/products?filter=missing_photo",
      tone: "warning" as const,
    },
    {
      label: "Published products with no published variants",
      count: noPublishedVariantsCount,
      href: "/admin/products?filter=pricing_issues",
      tone: "danger" as const,
    },
    {
      label: "Variants missing selling prices",
      count: pricingData.counts.missingPrice + pricingData.counts.zeroPrice,
      href: "/admin/products/pricing-manager?issue=missing_price",
      tone: "danger" as const,
    },
    {
      label: "Identical prices across different materials",
      count: pricingData.counts.identicalMaterialPrice,
      href: "/admin/products/pricing-manager?issue=identical_material_price",
      tone: "warning" as const,
    },
    {
      label: "Incomplete or invalid variant configurations",
      count: pricingData.counts.incompleteVariant,
      href: "/admin/products/pricing-manager?issue=incomplete_variant",
      tone: "warning" as const,
    },
    {
      label: "Inconsistent material availability",
      count: inconsistentMaterialCount,
      href: "/admin/products/health",
      tone: "info" as const,
    },
    {
      label: "Unpublished draft products",
      count: draftProducts,
      href: "/admin/products?status=draft",
      tone: "neutral" as const,
    },
    ...(belowCostCount > 0
      ? [
          {
            label: "Variants priced below manufacturing cost",
            count: belowCostCount,
            href: "/admin/products/pricing-manager?issue=below_cost",
            tone: "danger" as const,
          },
        ]
      : []),
    ...(lowPriceCount > 0
      ? [
          {
            label: `Variants priced below ₹${lowPriceThreshold} review floor`,
            count: lowPriceCount,
            href: `/admin/products/health?lowPrice=${lowPriceThreshold}`,
            tone: "warning" as const,
          },
        ]
      : []),
  ].filter((item) => item.count > 0);

  const upcomingFollowUps = projectEnquiries
    .filter((e) => e.follow_up_date && String(e.follow_up_date) >= todayIso)
    .sort((a, b) => String(a.follow_up_date).localeCompare(String(b.follow_up_date)))
    .slice(0, 5);

  const mediaNeedsReplacement = mediaAssets.filter((m) =>
    ["TEMPORARY_STOCK", "AI_CONCEPT", "REPLACEMENT_REQUIRED"].includes(m.replacement_status)
  ).length;

  const primaryMetrics = [
    { label: "Active Products", value: activeProducts, href: "/admin/products?status=published" },
    { label: "Pending Enquiries", value: pendingEnquiries, href: "/admin/leads" },
    { label: "Pending Quotations", value: pendingQuotations, href: "/admin/leads" },
    { label: "Active Orders", value: activeOrders, href: "/admin/orders" },
  ];

  return (
    <div className="space-y-5">
      <AdminPageHeader
        eyebrow="Indian Make Steel Industries"
        title="Home"
        subtitle="Live operational overview of your catalogue, pricing health, and customer enquiries."
        actions={
          <Link href="/admin/products/quick-add" className={adminBtnPrimary}>
            <Plus className="w-4 h-4" />
            Add Product
          </Link>
        }
      />

      {/* 4 Primary Operational Metrics */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {primaryMetrics.map((m) => (
          <Link
            key={m.label}
            href={m.href}
            className="bg-white border border-neutral-200 rounded-xl p-4 hover:border-neutral-400 transition-colors"
          >
            <p className="text-[11px] font-medium text-neutral-500">{m.label}</p>
            <p className="text-2xl sm:text-3xl font-semibold tracking-tight text-neutral-950 mt-1">
              {m.value}
            </p>
          </Link>
        ))}
      </div>

      {/* 5 Quick Actions */}
      <AdminSurface className="p-4">
        <p className="text-[11px] font-semibold uppercase tracking-wider text-neutral-400 mb-3">
          Quick Actions
        </p>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5">
          <Link href="/admin/products/quick-add" className={adminBtnPrimary}>
            <Plus className="w-3.5 h-3.5" /> Add Product
          </Link>
          <Link href="/admin/products" className={adminBtnSecondary}>
            <Package className="w-3.5 h-3.5" /> Edit Products
          </Link>
          <Link href="/admin/products/pricing-manager" className={adminBtnSecondary}>
            <IndianRupee className="w-3.5 h-3.5" /> Change Prices
          </Link>
          <Link href="/admin/products?filter=missing_photo" className={adminBtnSecondary}>
            <Camera className="w-3.5 h-3.5" /> Upload Photos
          </Link>
          <Link href="/admin/leads" className={`${adminBtnSecondary} col-span-2 sm:col-span-1`}>
            <MessageSquare className="w-3.5 h-3.5" /> Review Enquiries
          </Link>
        </div>
      </AdminSurface>

      {/* Needs Attention (Actionable Live Issues) */}
      <AdminSurface className="overflow-hidden">
        <div className="px-4 py-3.5 border-b border-neutral-100 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
            <h2 className="text-sm font-semibold text-neutral-950">Needs Attention</h2>
          </div>
          <Link
            href="/admin/products/health"
            className="text-xs font-medium text-neutral-600 hover:text-neutral-950 inline-flex items-center gap-1"
          >
            Pricing Health <ArrowRight className="w-3 h-3" />
          </Link>
        </div>

        {attentionItems.length === 0 ? (
          <div className="px-4 py-6 text-center text-xs text-neutral-500">
            All active products and published variants look healthy.
          </div>
        ) : (
          <ul className="divide-y divide-neutral-100">
            {attentionItems.map((item) => (
              <li key={item.label}>
                <Link
                  href={item.href}
                  className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-neutral-50 transition-colors"
                >
                  <span className="text-xs sm:text-sm text-neutral-800">{item.label}</span>
                  <div className="flex items-center gap-2 shrink-0">
                    <StatusPill tone={item.tone}>{item.count}</StatusPill>
                    <ArrowRight className="w-3.5 h-3.5 text-neutral-400" />
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </AdminSurface>

      {/* Secondary Business Reports (Collapsible) */}
      <details className="bg-white border border-neutral-200 rounded-xl group">
        <summary className="px-4 py-3.5 flex items-center justify-between cursor-pointer list-none text-sm font-semibold text-neutral-900">
          <span>Secondary Reports &amp; Activity</span>
          <ChevronDown className="w-4 h-4 text-neutral-500 transition-transform group-open:rotate-180" />
        </summary>
        <div className="px-4 pb-4 pt-2 border-t border-neutral-100 grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
          <div className="space-y-2">
            <p className="font-semibold text-neutral-900">Snapshot</p>
            <div className="flex justify-between py-1 border-b border-neutral-100">
              <span className="text-neutral-500">WhatsApp Click Enquiries</span>
              <strong className="text-neutral-950">{whatsappQuotesCountRes.count ?? 0}</strong>
            </div>
            <div className="flex justify-between py-1 border-b border-neutral-100">
              <span className="text-neutral-500">Confirmed B2B Projects</span>
              <strong className="text-neutral-950">{confirmedProjects}</strong>
            </div>
            <div className="flex justify-between py-1 border-b border-neutral-100">
              <span className="text-neutral-500">Published Variants</span>
              <strong className="text-neutral-950">{pricingData.counts.totalVariants}</strong>
            </div>
            <div className="flex justify-between py-1">
              <span className="text-neutral-500">Media Slots Pending Original</span>
              <strong className="text-neutral-950">{mediaNeedsReplacement}</strong>
            </div>
          </div>

          <div className="space-y-2">
            <p className="font-semibold text-neutral-900">Upcoming Follow-Ups</p>
            {upcomingFollowUps.length === 0 ? (
              <p className="text-neutral-500">No upcoming follow-ups scheduled.</p>
            ) : (
              <ul className="divide-y divide-neutral-100">
                {upcomingFollowUps.map((f) => (
                  <li key={f.id} className="py-1.5 flex justify-between gap-2">
                    <span className="truncate">{f.project_name}</span>
                    <span className="text-neutral-500 shrink-0">{f.follow_up_date}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="space-y-2">
            <p className="font-semibold text-neutral-900">Recent Admin Activity</p>
            {(auditRes.data ?? []).length === 0 ? (
              <p className="text-neutral-500">No audit entries recorded yet.</p>
            ) : (
              <ul className="divide-y divide-neutral-100">
                {(auditRes.data ?? []).slice(0, 5).map((log) => (
                  <li key={log.id} className="py-1.5">
                    <p className="text-neutral-800 truncate">{log.summary}</p>
                    <p className="text-[10px] text-neutral-400">
                      {log.actor_email || "System"} · {String(log.created_at).slice(0, 10)}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </details>
    </div>
  );
}
