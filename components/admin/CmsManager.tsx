"use client";

import { useActionState, useMemo, useState } from "react";
import type { CmsSectionKind, CmsSectionRow } from "@/lib/cms/contentService";
import {
  saveCmsSectionAction,
  seedCmsSectionsAction,
  type CmsActionState,
} from "@/app/admin/(dashboard)/cms/actions";

const KIND_TABS: Array<{ kind: CmsSectionKind | "ALL"; label: string }> = [
  { kind: "ALL", label: "All Sections" },
  { kind: "HOMEPAGE", label: "Homepage" },
  { kind: "SERVICE", label: "Services" },
  { kind: "DESIGN_CONCEPT", label: "Design Concepts" },
  { kind: "PAGE", label: "Website Pages" },
  { kind: "MATERIAL_FINISH", label: "Materials & Finishes" },
  { kind: "FAQ", label: "FAQs" },
  { kind: "COMPANY_PROFILE", label: "Company Profile" },
  { kind: "WEBSITE_SETTINGS", label: "Settings" },
];

function CmsSectionEditor({ row }: { row: CmsSectionRow }) {
  const [state, action, pending] = useActionState<CmsActionState, FormData>(
    saveCmsSectionAction,
    {}
  );

  return (
    <details className="border border-neutral-200 bg-white rounded-lg p-4">
      <summary className="cursor-pointer flex flex-wrap items-center justify-between gap-2 text-xs">
        <span className="font-bold text-[#111111]">
          {row.title}{" "}
          <span className="font-mono font-normal text-neutral-500">
            ({row.section_key})
          </span>
        </span>
        <span className="px-2 py-0.5 rounded bg-neutral-100 border border-neutral-200 text-[10px] font-bold uppercase">
          {row.section_kind} · {row.status} · Order {row.sort_order}
        </span>
      </summary>

      <form action={action} className="mt-4 grid gap-3 sm:grid-cols-2 text-xs">
        <input type="hidden" name="section_key" value={row.section_key} />
        <input type="hidden" name="section_kind" value={row.section_kind} />

        <label className="space-y-1">
          <span className="font-semibold">Section Title</span>
          <input
            name="title"
            defaultValue={row.title}
            required
            className="w-full border border-neutral-300 p-2 rounded"
          />
        </label>

        <label className="space-y-1">
          <span className="font-semibold">Section Order</span>
          <input
            type="number"
            name="sort_order"
            defaultValue={row.sort_order}
            className="w-full border border-neutral-300 p-2 rounded"
          />
        </label>

        <label className="space-y-1">
          <span className="font-semibold">SEO Title</span>
          <input
            name="seo_title"
            defaultValue={row.seo_title ?? ""}
            className="w-full border border-neutral-300 p-2 rounded"
          />
        </label>

        <label className="space-y-1">
          <span className="font-semibold">Open Graph Image URL</span>
          <input
            name="og_image_url"
            defaultValue={row.og_image_url ?? ""}
            className="w-full border border-neutral-300 p-2 rounded"
          />
        </label>

        <label className="space-y-1 sm:col-span-2">
          <span className="font-semibold">Meta Description</span>
          <input
            name="meta_description"
            defaultValue={row.meta_description ?? ""}
            className="w-full border border-neutral-300 p-2 rounded"
          />
        </label>

        <label className="space-y-1 sm:col-span-2">
          <span className="font-semibold">Content Payload (JSON — Draft &amp; Publish)</span>
          <textarea
            name="draft_json_raw"
            rows={7}
            defaultValue={JSON.stringify(row.draft_json, null, 2)}
            className="w-full border border-neutral-300 p-2 rounded font-mono text-[11px]"
          />
        </label>

        <div className="sm:col-span-2 flex flex-wrap items-center gap-3 pt-1">
          <button
            type="submit"
            name="publish_mode"
            value="DRAFT"
            disabled={pending}
            className="border border-neutral-300 bg-white px-4 py-2 rounded font-bold text-[11px] hover:bg-neutral-50 disabled:opacity-50"
          >
            Save Draft
          </button>
          <button
            type="submit"
            name="publish_mode"
            value="PUBLISHED"
            disabled={pending}
            className="bg-[#111111] text-white px-4 py-2 rounded font-bold text-[11px] hover:bg-black disabled:opacity-50"
          >
            Publish Live
          </button>
          {state.error && <span className="text-red-700">{state.error}</span>}
          {state.message && <span className="text-emerald-700">{state.message}</span>}
        </div>
      </form>
    </details>
  );
}

export default function CmsManager({
  rows,
  migrationMissing,
}: {
  rows: CmsSectionRow[];
  migrationMissing: boolean;
}) {
  const [activeKind, setActiveKind] = useState<CmsSectionKind | "ALL">("ALL");
  const [seedState, seedAction, seeding] = useActionState<CmsActionState, FormData>(
    seedCmsSectionsAction,
    {}
  );

  const filtered = useMemo(() => {
    if (activeKind === "ALL") return rows;
    return rows.filter((r) => r.section_kind === activeKind);
  }, [rows, activeKind]);

  return (
    <div className="space-y-4">
      {migrationMissing && (
        <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 p-4 rounded-lg">
          Apply <code>supabase/migrations/20261207150000_cms_and_knowledge_centre.sql</code> to persist CMS edits in Supabase. Showing default read-only preview below.
        </p>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3 bg-white border border-neutral-200 rounded-xl p-4">
        <div className="flex flex-wrap gap-1.5">
          {KIND_TABS.map((tab) => (
            <button
              key={tab.kind}
              type="button"
              onClick={() => setActiveKind(tab.kind)}
              className={`px-3 py-1.5 rounded text-xs font-semibold ${
                activeKind === tab.kind
                  ? "bg-[#111111] text-white"
                  : "bg-neutral-100 text-neutral-700 hover:bg-neutral-200"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <form action={seedAction} className="flex items-center gap-2">
          <button
            type="submit"
            disabled={seeding}
            className="border border-neutral-300 bg-neutral-50 px-3 py-1.5 rounded text-xs font-semibold hover:bg-neutral-100"
          >
            {seeding ? "Syncing..." : "Sync Default CMS Sections"}
          </button>
          {seedState.error && <span className="text-xs text-red-700">{seedState.error}</span>}
          {seedState.message && <span className="text-xs text-emerald-700">{seedState.message}</span>}
        </form>
      </div>

      <div className="space-y-2">
        {filtered.length === 0 ? (
          <p className="text-xs text-neutral-500 p-4 bg-white border border-neutral-200 rounded-lg">
            No CMS entries in this category yet. Click &ldquo;Sync Default CMS Sections&rdquo; above to populate Homepage, Services, and Design Concepts.
          </p>
        ) : (
          filtered.map((row) => <CmsSectionEditor key={row.section_key} row={row} />)
        )}
      </div>
    </div>
  );
}
