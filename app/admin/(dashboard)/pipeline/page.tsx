import "server-only";

import Link from "next/link";
import { connection } from "next/server";
import { requireAdmin } from "@/lib/admin/auth";
import { createServerClient } from "@/lib/supabase/server";
import { PROJECT_LEAD_STATUSES } from "@/lib/b2b/projectEnquiry";

export const instant = false;

export default async function AdminPipelinePage() {
  await connection();
  await requireAdmin();
  const db = createServerClient();

  const { data, error } = await db
    .from("project_enquiries")
    .select(
      "id, enquiry_ref, name, company, customer_type, project_name, project_location, lead_status, estimated_value, follow_up_date, created_at"
    )
    .eq("archived", false)
    .order("created_at", { ascending: false })
    .limit(300);

  const items = error ? [] : (data ?? []);

  return (
    <div className="space-y-6 pb-12">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-[#111111] tracking-tight">
            B2B Lead Pipeline
          </h1>
          <p className="text-xs text-neutral-500 mt-1">
            Stage-by-stage view of custom fabrication and architectural project enquiries.
          </p>
        </div>
        <Link
          href="/admin/leads"
          className="px-4 py-2 rounded-lg bg-[#111111] text-white text-xs font-bold uppercase tracking-wider"
        >
          Open Full Leads Desk
        </Link>
      </header>

      {error ? (
        <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 p-4 rounded-lg">
          Apply <code>supabase/migrations/20261207140000_project_enquiries_and_leads.sql</code> to populate the 10-stage project lead pipeline.
        </p>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-5 gap-4">
          {PROJECT_LEAD_STATUSES.map((status) => {
            const stageItems = items.filter((i) => i.lead_status === status);
            return (
              <div
                key={status}
                className="bg-white rounded-xl border border-neutral-200 p-4 space-y-3"
              >
                <div className="flex items-center justify-between border-b border-neutral-100 pb-2">
                  <h2 className="text-xs font-bold uppercase tracking-wider text-[#111111]">
                    {status}
                  </h2>
                  <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-neutral-100">
                    {stageItems.length}
                  </span>
                </div>
                {stageItems.length === 0 ? (
                  <p className="text-[11px] text-neutral-400">No leads in this stage.</p>
                ) : (
                  <ul className="space-y-2">
                    {stageItems.map((lead) => (
                      <li
                        key={lead.id}
                        className="border border-neutral-200 rounded-lg p-2.5 text-xs space-y-1 bg-neutral-50/50"
                      >
                        <p className="font-mono text-[10px] font-bold text-neutral-500">
                          {lead.enquiry_ref}
                        </p>
                        <p className="font-bold text-[#111111] truncate">
                          {lead.project_name}
                        </p>
                        <p className="text-[11px] text-neutral-600 truncate">
                          {lead.name} · {lead.customer_type}
                        </p>
                        {lead.estimated_value != null && (
                          <p className="text-[11px] font-semibold text-emerald-700">
                            Est. ₹{Number(lead.estimated_value).toLocaleString("en-IN")}
                          </p>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
