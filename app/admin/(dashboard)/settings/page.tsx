import "server-only";

import Link from "next/link";
import { connection } from "next/server";
import { ArrowRight, ShieldCheck } from "lucide-react";
import { requireAdmin } from "@/lib/admin/auth";
import { createServerClient } from "@/lib/supabase/server";
import { company, GST_NOTE, SOCIAL, WARRANTY_TERMS, WORKING_HOURS } from "@/lib/company";
import {
  AdminPageHeader,
  AdminSurface,
  StatusPill,
} from "@/components/admin/ui/AdminPrimitives";

export const metadata = {
  title: "Business Settings | SANRA Internal",
  robots: { index: false, follow: false },
};

export const instant = false;

export default async function AdminBusinessSettingsPage() {
  await connection();
  await requireAdmin();
  const db = createServerClient();

  const [profilesRes, bulkRulesRes, surfacesRes] = await Promise.all([
    db
      .from("pricing_profiles")
      .select("code, name, margin_type, default_margin_pct, rounding_rule, gst_rate, gst_mode, is_active")
      .order("code"),
    db
      .from("bulk_rules")
      .select("category_group, min_order_qty, special_order_min_qty, adjustment_type, is_active")
      .order("category_group"),
    db
      .from("surface_options")
      .select("code, label, is_active")
      .order("sort_order"),
  ]);

  const companyRows = [
    { label: "Brand Name", value: company.brand },
    { label: "Manufacturer", value: company.manufacturer },
    { label: "Factory Address", value: company.address },
    { label: "Primary Phone", value: company.phone },
    { label: "Secondary Phone", value: company.secondaryPhone },
    { label: "WhatsApp Number", value: company.whatsappDisplayNumber || "Not configured" },
    { label: "Business Email", value: company.email },
    { label: "Working Hours", value: WORKING_HOURS },
    { label: "Currency", value: "INR (₹)" },
    { label: "GST Display Rule", value: GST_NOTE },
    { label: "GSTIN", value: company.gstin || "Configured via COMPANY_GSTIN env var" },
    { label: "Instagram", value: SOCIAL.instagram },
  ];

  return (
    <div className="space-y-5">
      <AdminPageHeader
        eyebrow="Approved Factory Defaults"
        title="Business Settings"
        subtitle="Verified company identity, GST notes, MOQ rules, and pricing defaults. Changes to defaults never silently overwrite product-specific settings."
      />

      <AdminSurface className="p-4 sm:p-5 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-neutral-950">Company &amp; Contact Details</h2>
          <StatusPill tone="success">
            <ShieldCheck className="w-3 h-3" /> Read-only verified env
          </StatusPill>
        </div>
        <dl className="divide-y divide-neutral-100 text-xs">
          {companyRows.map((row) => (
            <div key={row.label} className="py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-1">
              <dt className="text-neutral-500 font-medium">{row.label}</dt>
              <dd className="text-neutral-950 font-medium sm:text-right break-all">{row.value}</dd>
            </div>
          ))}
        </dl>
        <p className="text-[11px] text-neutral-500 pt-1">
          Company contact fields are sourced safely from verified defaults / server environment variables (`COMPANY_*`, `NEXT_PUBLIC_WHATSAPP_NUMBER`).
        </p>
      </AdminSurface>

      <AdminSurface className="p-4 sm:p-5 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-neutral-950">Warranty &amp; Policy Defaults</h2>
        </div>
        <p className="text-xs text-neutral-700 leading-relaxed">{WARRANTY_TERMS}</p>
        <p className="text-[11px] text-neutral-500">
          Warranty periods and lead times are applied only when explicitly configured on a product or certificate.
        </p>
      </AdminSurface>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <AdminSurface className="p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-neutral-950">Category MOQ Rules</h2>
            <Link
              href="/admin/pricing-rules"
              className="text-xs font-medium text-neutral-700 hover:text-black inline-flex items-center gap-1"
            >
              Manage <ArrowRight className="w-3 h-3" />
            </Link>
          </div>
          {(bulkRulesRes.data ?? []).length === 0 ? (
            <p className="text-xs text-neutral-500">No bulk MOQ rules configured.</p>
          ) : (
            <ul className="divide-y divide-neutral-100 text-xs">
              {(bulkRulesRes.data ?? []).map((r) => (
                <li key={String(r.category_group)} className="py-2 flex justify-between gap-2">
                  <span className="font-semibold text-neutral-900">{String(r.category_group)}</span>
                  <span className="text-neutral-600">
                    MOQ {String(r.min_order_qty ?? 1)} · Special {String(r.special_order_min_qty ?? "—")}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </AdminSurface>

        <AdminSurface className="p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-neutral-950">Pricing Profiles (Auto Costing)</h2>
            <Link
              href="/admin/pricing-rules"
              className="text-xs font-medium text-neutral-700 hover:text-black inline-flex items-center gap-1"
            >
              Manage <ArrowRight className="w-3 h-3" />
            </Link>
          </div>
          {(profilesRes.data ?? []).length === 0 ? (
            <p className="text-xs text-neutral-500">No pricing profiles found.</p>
          ) : (
            <ul className="divide-y divide-neutral-100 text-xs">
              {(profilesRes.data ?? []).map((p) => (
                <li key={String(p.code)} className="py-2 flex justify-between gap-2">
                  <span className="font-semibold text-neutral-900">{String(p.name)}</span>
                  <span className="text-neutral-600">
                    {String(p.default_margin_pct ?? 0)}% {String(p.margin_type ?? "")} · GST {String(p.gst_rate ?? 18)}% {String(p.gst_mode ?? "EXCLUSIVE")}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </AdminSurface>
      </div>

      <AdminSurface className="p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-neutral-950">Configured Surface Materials</h2>
          <Link
            href="/admin/options"
            className="text-xs font-medium text-neutral-700 hover:text-black inline-flex items-center gap-1"
          >
            Edit Materials <ArrowRight className="w-3 h-3" />
          </Link>
        </div>
        <div className="flex flex-wrap gap-2">
          {(surfacesRes.data ?? []).map((s) => (
            <StatusPill key={String(s.code)} tone={s.is_active ? "neutral" : "warning"}>
              {String(s.label)}
            </StatusPill>
          ))}
        </div>
      </AdminSurface>
    </div>
  );
}
