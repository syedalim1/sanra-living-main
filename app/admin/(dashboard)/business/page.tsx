import "server-only";

import Link from "next/link";
import { connection } from "next/server";
import {
  Activity,
  ArrowRight,
  Building2,
  ClipboardList,
  Database,
  FileSpreadsheet,
  FolderKanban,
  Globe,
  History,
  Image as ImageIcon,
  Layers,
  MessageSquare,
  Package,
  Search,
  Settings,
  Sliders,
  Sparkles,
  Tag,
  TrendingUp,
  Users,
} from "lucide-react";
import { requireAdmin } from "@/lib/admin/auth";
import { createServerClient } from "@/lib/supabase/server";
import {
  AdminPageHeader,
  AdminSurface,
  StatusPill,
} from "@/components/admin/ui/AdminPrimitives";

export const metadata = {
  title: "Business Hub | SANRA Internal",
  robots: { index: false, follow: false },
};

export const instant = false;

export default async function AdminBusinessHubPage() {
  await connection();
  await requireAdmin();
  const db = createServerClient();

  const [
    leadsCountRes,
    quotesCountRes,
    ordersCountRes,
    projectsCountRes,
    recentQuotesRes,
    recentLeadsRes,
  ] = await Promise.all([
    db.from("leads").select("*", { count: "exact", head: true }).eq("archived", false),
    db
      .from("quotes")
      .select("*", { count: "exact", head: true })
      .in("status", ["NEW_ENQUIRY", "QUOTATION_SENT", "NEGOTIATION"]),
    db.from("orders").select("*", { count: "exact", head: true }).eq("archived", false),
    db.from("project_enquiries").select("*", { count: "exact", head: true }).eq("archived", false),
    db
      .from("quotes")
      .select("customer_name, customer_phone, customer_email, customer_city, status, created_at")
      .order("created_at", { ascending: false })
      .limit(100),
    db
      .from("leads")
      .select("name, phone, email, company, city, created_at")
      .eq("archived", false)
      .order("created_at", { ascending: false })
      .limit(100),
  ]);

  // Derive unique customer contacts read-only from existing quotes & leads (zero invented records)
  const customerMap = new Map<
    string,
    { name: string; contact: string; city: string; source: string; lastSeen: string }
  >();
  for (const q of recentQuotesRes.data ?? []) {
    const key = String(q.customer_phone || q.customer_email || q.customer_name || "")
      .trim()
      .toLowerCase();
    if (!key || customerMap.has(key)) continue;
    customerMap.set(key, {
      name: String(q.customer_name || "Unnamed Enquiry"),
      contact: String(q.customer_phone || q.customer_email || "—"),
      city: String(q.customer_city || "—"),
      source: "Quote",
      lastSeen: String(q.created_at || "").slice(0, 10),
    });
  }
  for (const l of recentLeadsRes.data ?? []) {
    const key = String(l.phone || l.email || l.name || "")
      .trim()
      .toLowerCase();
    if (!key || customerMap.has(key)) continue;
    customerMap.set(key, {
      name: String(l.company || l.name || "Unnamed Lead"),
      contact: String(l.phone || l.email || "—"),
      city: String(l.city || "—"),
      source: "Lead",
      lastSeen: String(l.created_at || "").slice(0, 10),
    });
  }
  const derivedCustomers = [...customerMap.values()];

  const operationsLinks = [
    {
      href: "/admin/leads",
      title: "Enquiries & Quotations",
      desc: "New enquiries, quotes sent, negotiations, and WhatsApp follow-ups",
      count: (leadsCountRes.count ?? 0) + (quotesCountRes.count ?? 0),
      icon: MessageSquare,
    },
    {
      href: "/admin/orders",
      title: "Orders",
      desc: "Confirmed orders, production status, and dispatch tracking",
      count: ordersCountRes.count ?? 0,
      icon: ClipboardList,
    },
    {
      href: "/admin/pipeline",
      title: "Lead Pipeline",
      desc: "Track B2B enquiries from initial review to confirmation",
      count: projectsCountRes.count ?? 0,
      icon: TrendingUp,
    },
    {
      href: "/admin/products/health",
      title: "Pricing Health Centre",
      desc: "Audit missing prices, low prices, identical prices, and photos",
      count: null,
      icon: Activity,
    },
    {
      href: "/admin/projects",
      title: "Portfolio & Projects",
      desc: "Manage verified fabrication project records and case studies",
      count: null,
      icon: FolderKanban,
    },
    {
      href: "/admin/audit",
      title: "Reports & Change History",
      desc: "Admin audit log and product revision traceability",
      count: null,
      icon: History,
    },
  ];

  const toolsLinks = [
    { href: "/admin/options", label: "Categories & Materials", icon: Layers },
    { href: "/admin/pricing-rules", label: "Pricing Rules & MOQ", icon: Tag },
    { href: "/admin/products/pricing-manager", label: "Universal Bulk Prices", icon: FileSpreadsheet },
    { href: "/admin/products/quick-prices", label: "Quick Price Editor", icon: Sliders },
    { href: "/admin/products/bulk", label: "Bulk CSV Import", icon: Database },
    { href: "/admin/cost-import", label: "Manufacturing Cost Import", icon: FileSpreadsheet },
    { href: "/admin/sets", label: "Dining Sets", icon: Package },
    { href: "/admin/media", label: "Media Library", icon: ImageIcon },
    { href: "/admin/seo", label: "SEO Metadata", icon: Search },
    { href: "/admin/cms", label: "Website CMS", icon: Globe },
    { href: "/admin/knowledge", label: "Knowledge Centre", icon: Sparkles },
    { href: "/admin/settings", label: "Business Settings", icon: Settings },
  ];

  return (
    <div className="space-y-5">
      <AdminPageHeader
        eyebrow="Operations & Tools"
        title="Business"
        subtitle="Manage enquiries, quotations, orders, pricing health, and factory defaults from one clean hub."
      />

      {/* Live Operations */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {operationsLinks.map((item) => {
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              className="bg-white border border-neutral-200 rounded-xl p-4 hover:border-neutral-400 transition-colors flex flex-col justify-between gap-3"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="w-9 h-9 rounded-lg bg-neutral-100 flex items-center justify-center shrink-0">
                  <Icon className="w-4 h-4 text-neutral-800" />
                </div>
                {item.count != null && <StatusPill tone="neutral">{item.count}</StatusPill>}
              </div>
              <div>
                <p className="text-sm font-semibold text-neutral-950 flex items-center gap-1">
                  {item.title}
                  <ArrowRight className="w-3.5 h-3.5 text-neutral-400" />
                </p>
                <p className="text-xs text-neutral-500 mt-1">{item.desc}</p>
              </div>
            </Link>
          );
        })}
      </div>

      {/* Derived Customers Directory (Read-only from existing enquiries/quotes) */}
      <AdminSurface className="overflow-hidden">
        <div className="px-4 py-3.5 border-b border-neutral-100 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Users className="w-4 h-4 text-neutral-700" />
            <h2 className="text-sm font-semibold text-neutral-950">
              Recent Customers (from Enquiries &amp; Quotes)
            </h2>
          </div>
          <StatusPill tone="neutral">{derivedCustomers.length} unique</StatusPill>
        </div>
        {derivedCustomers.length === 0 ? (
          <p className="px-4 py-6 text-xs text-neutral-500 text-center">
            No customer records found yet. Enquiries and quotations will appear here automatically.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-neutral-50 border-b border-neutral-100 text-[10px] uppercase tracking-wider text-neutral-500">
                <tr>
                  <th className="px-4 py-2.5">Name / Company</th>
                  <th className="px-4 py-2.5">Contact</th>
                  <th className="px-4 py-2.5">City</th>
                  <th className="px-4 py-2.5">Source</th>
                  <th className="px-4 py-2.5">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100">
                {derivedCustomers.slice(0, 10).map((c) => (
                  <tr key={`${c.name}-${c.contact}`} className="hover:bg-neutral-50">
                    <td className="px-4 py-2.5 font-medium text-neutral-950">{c.name}</td>
                    <td className="px-4 py-2.5 text-neutral-600">{c.contact}</td>
                    <td className="px-4 py-2.5 text-neutral-600">{c.city}</td>
                    <td className="px-4 py-2.5">
                      <StatusPill tone="neutral">{c.source}</StatusPill>
                    </td>
                    <td className="px-4 py-2.5 text-neutral-500">{c.lastSeen || "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </AdminSurface>

      {/* Secondary Admin Tools */}
      <AdminSurface className="p-4">
        <div className="flex items-center gap-2 mb-3">
          <Building2 className="w-4 h-4 text-neutral-700" />
          <h2 className="text-sm font-semibold text-neutral-950">Tools &amp; Settings</h2>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
          {toolsLinks.map((tool) => {
            const Icon = tool.icon;
            return (
              <Link
                key={tool.href}
                href={tool.href}
                className="flex items-center justify-between gap-2 px-3 py-2.5 rounded-lg border border-neutral-200 hover:border-neutral-400 text-xs font-medium text-neutral-800 transition-colors"
              >
                <span className="inline-flex items-center gap-2 truncate">
                  <Icon className="w-3.5 h-3.5 text-neutral-500 shrink-0" />
                  {tool.label}
                </span>
                <ArrowRight className="w-3 h-3 text-neutral-400 shrink-0" />
              </Link>
            );
          })}
        </div>
      </AdminSurface>
    </div>
  );
}
