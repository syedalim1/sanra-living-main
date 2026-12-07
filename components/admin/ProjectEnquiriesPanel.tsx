"use client";

import { useActionState } from "react";
import { PROJECT_LEAD_STATUSES } from "@/lib/b2b/projectEnquiry";
import {
  updateProjectEnquiryAction,
  type ProjectEnquiryActionState,
} from "@/app/admin/(dashboard)/leads/project-actions";

export interface AdminProjectEnquiry {
  id: string;
  enquiry_ref: string;
  name: string;
  company: string | null;
  phone: string;
  email: string | null;
  customer_type: string;
  project_name: string;
  project_location: string;
  project_type: string;
  fabrication_service: string;
  material: string;
  dimensions: string | null;
  quantity: string | null;
  finish_requirements: string | null;
  budget_range: string | null;
  delivery_date: string | null;
  additional_instructions: string | null;
  uploaded_files: Array<{ name: string; path: string; size?: number }>;
  lead_source: string | null;
  utm_source: string | null;
  utm_medium: string | null;
  utm_campaign: string | null;
  lead_status: string;
  assigned_staff: string | null;
  follow_up_date: string | null;
  admin_notes: string | null;
  estimated_value: number | null;
  quotation_status: string;
  created_at: string;
}

function ProjectEnquiryRow({ item }: { item: AdminProjectEnquiry }) {
  const [state, action, pending] = useActionState<ProjectEnquiryActionState, FormData>(
    updateProjectEnquiryAction,
    {}
  );

  return (
    <details className="border border-neutral-200 bg-white rounded-lg p-4">
      <summary className="cursor-pointer flex flex-wrap items-center justify-between gap-2 text-xs">
        <span className="font-bold text-[#111111]">
          <span className="font-mono">{item.enquiry_ref}</span> · {item.project_name} ({item.name} / {item.customer_type})
        </span>
        <span className="px-2 py-0.5 rounded bg-neutral-100 border border-neutral-200 text-[10px] font-bold uppercase">
          {item.lead_status}
        </span>
      </summary>

      <div className="mt-4 grid gap-4 md:grid-cols-2 text-xs border-t border-neutral-100 pt-4">
        <div className="space-y-1.5 text-neutral-700">
          <p><strong>Contact:</strong> {item.name} · {item.phone}{item.email ? ` · ${item.email}` : ""}</p>
          <p><strong>Company:</strong> {item.company || "N/A"} · <strong>Role:</strong> {item.customer_type}</p>
          <p><strong>Location:</strong> {item.project_location} · <strong>Type:</strong> {item.project_type}</p>
          <p><strong>Service:</strong> {item.fabrication_service} ({item.material})</p>
          {item.dimensions && <p><strong>Dimensions:</strong> {item.dimensions}</p>}
          {item.quantity && <p><strong>Quantity:</strong> {item.quantity}</p>}
          {item.finish_requirements && <p><strong>Finishes:</strong> {item.finish_requirements}</p>}
          {item.budget_range && <p><strong>Budget:</strong> {item.budget_range}</p>}
          {item.delivery_date && <p><strong>Required By:</strong> {item.delivery_date}</p>}
          {item.additional_instructions && (
            <p><strong>Notes:</strong> {item.additional_instructions}</p>
          )}
          <p className="text-[11px] text-neutral-500">
            <strong>Source:</strong> {item.lead_source || "Direct"}
            {item.utm_source ? ` · UTM: ${item.utm_source}/${item.utm_medium || "-"}/${item.utm_campaign || "-"}` : ""}
          </p>

          {item.uploaded_files.length > 0 && (
            <div className="pt-2">
              <p className="font-bold text-[#111111] mb-1">Uploaded Documents:</p>
              <ul className="space-y-1">
                {item.uploaded_files.map((f) => (
                  <li key={f.path}>
                    <a
                      href={`/api/admin/project-enquiries/${item.id}/file?path=${encodeURIComponent(f.path)}`}
                      className="underline text-emerald-700 font-semibold"
                    >
                      Download {f.name}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>

        <form action={action} className="grid gap-2.5 sm:grid-cols-2">
          <input type="hidden" name="id" value={item.id} />

          <label className="space-y-1">
            <span className="font-semibold">Lead Status</span>
            <select
              name="lead_status"
              defaultValue={item.lead_status}
              className="w-full border border-neutral-300 p-2 rounded"
            >
              {PROJECT_LEAD_STATUSES.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
          </label>

          <label className="space-y-1">
            <span className="font-semibold">Quotation Status</span>
            <input
              name="quotation_status"
              defaultValue={item.quotation_status}
              className="w-full border border-neutral-300 p-2 rounded"
            />
          </label>

          <label className="space-y-1">
            <span className="font-semibold">Assigned Staff</span>
            <input
              name="assigned_staff"
              defaultValue={item.assigned_staff ?? ""}
              placeholder="Staff name"
              className="w-full border border-neutral-300 p-2 rounded"
            />
          </label>

          <label className="space-y-1">
            <span className="font-semibold">Follow-up Date</span>
            <input
              type="date"
              name="follow_up_date"
              defaultValue={item.follow_up_date ?? ""}
              className="w-full border border-neutral-300 p-2 rounded"
            />
          </label>

          <label className="space-y-1 sm:col-span-2">
            <span className="font-semibold">Estimated Project Value (INR)</span>
            <input
              type="number"
              step="0.01"
              name="estimated_value"
              defaultValue={item.estimated_value ?? ""}
              className="w-full border border-neutral-300 p-2 rounded"
            />
          </label>

          <label className="space-y-1 sm:col-span-2">
            <span className="font-semibold">Internal Admin Notes</span>
            <textarea
              name="admin_notes"
              rows={2}
              defaultValue={item.admin_notes ?? ""}
              className="w-full border border-neutral-300 p-2 rounded"
            />
          </label>

          <div className="sm:col-span-2 flex items-center gap-3">
            <button
              type="submit"
              disabled={pending}
              className="bg-[#111111] text-white px-4 py-2 rounded font-bold uppercase text-[10px] tracking-wider disabled:opacity-50"
            >
              {pending ? "Saving..." : "Update Enquiry"}
            </button>
            {state.error && <span className="text-red-700">{state.error}</span>}
            {state.message && <span className="text-emerald-700">{state.message}</span>}
          </div>
        </form>
      </div>
    </details>
  );
}

export default function ProjectEnquiriesPanel({
  enquiries,
  migrationMissing,
}: {
  enquiries: AdminProjectEnquiry[];
  migrationMissing: boolean;
}) {
  return (
    <div className="bg-white rounded-xl border border-neutral-200 p-5 space-y-3">
      <div>
        <h2 className="text-base font-bold text-[#111111]">
          B2B Project Quote Enquiries (/request-project-quote)
        </h2>
        <p className="text-xs text-neutral-500 mt-0.5">
          Custom fabrication, architectural metalwork, and drawing-based project leads with document access and status tracking.
        </p>
      </div>

      {migrationMissing ? (
        <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 p-3 rounded">
          The <code>project_enquiries</code> table is not yet provisioned in Supabase. Apply{" "}
          <code>supabase/migrations/20261207140000_project_enquiries_and_leads.sql</code> to enable full multi-step project enquiry tracking; until then, submissions safely fall back into B2B Leads above.
        </p>
      ) : enquiries.length === 0 ? (
        <p className="text-xs text-neutral-500">No project quote enquiries recorded yet.</p>
      ) : (
        <div className="space-y-2">
          {enquiries.map((item) => (
            <ProjectEnquiryRow key={item.id} item={item} />
          ))}
        </div>
      )}
    </div>
  );
}
