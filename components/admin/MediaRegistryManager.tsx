"use client";

import { useActionState } from "react";
import type { MediaAssetRecord } from "@/lib/media/registry";
import {
  saveMediaAssetAction,
  seedDefaultMediaRegistryAction,
  type RegistryActionState,
} from "@/app/admin/(dashboard)/media/registry-actions";

const STATUS_OPTIONS = [
  { value: "ORIGINAL_COMPANY_MEDIA", label: "Original company media" },
  { value: "VERIFIED_PROJECT_MEDIA", label: "Verified project media" },
  { value: "AI_CONCEPT", label: "AI concept" },
  { value: "TEMPORARY_STOCK", label: "Temporary stock" },
  { value: "REPLACEMENT_REQUIRED", label: "Replacement required" },
];

const SECTION_OPTIONS = [
  "HOMEPAGE_HERO",
  "HOMEPAGE_COLLECTIONS",
  "CONCEPT_GALLERY",
  "MANUFACTURING_PROCESS",
  "MATERIALS_FINISHES",
  "SERVICES",
  "PROJECTS",
  "GENERAL",
];

function AssetRowEditor({ asset }: { asset: MediaAssetRecord }) {
  const [state, action, pending] = useActionState<RegistryActionState, FormData>(
    saveMediaAssetAction,
    {}
  );

  return (
    <details className="border border-neutral-200 bg-white p-4">
      <summary className="cursor-pointer flex flex-wrap items-center justify-between gap-2 text-sm font-semibold">
        <span>
          {asset.title}{" "}
          <span className="text-xs font-normal text-neutral-500">
            ({asset.slot_key} · {asset.media_type})
          </span>
        </span>
        <span className="text-[11px] uppercase tracking-wider px-2 py-0.5 border border-neutral-300 bg-neutral-50">
          {asset.replacement_status.replaceAll("_", " ")} ·{" "}
          {asset.published ? "Published" : "Hidden"}
        </span>
      </summary>

      <form action={action} className="mt-4 grid gap-3 sm:grid-cols-2 text-xs">
        <input type="hidden" name="slot_key" value={asset.slot_key} />

        <label className="space-y-1">
          <span className="font-semibold">Title</span>
          <input
            name="title"
            defaultValue={asset.title}
            required
            className="w-full border border-neutral-300 p-2"
          />
        </label>

        <label className="space-y-1">
          <span className="font-semibold">Media Type</span>
          <select
            name="media_type"
            defaultValue={asset.media_type}
            className="w-full border border-neutral-300 p-2"
          >
            <option value="IMAGE">IMAGE</option>
            <option value="VIDEO">VIDEO</option>
          </select>
        </label>

        <label className="space-y-1 sm:col-span-2">
          <span className="font-semibold">Asset URL (Image / MP4 / WebM)</span>
          <input
            name="asset_url"
            defaultValue={asset.asset_url}
            required
            className="w-full border border-neutral-300 p-2"
          />
        </label>

        <label className="space-y-1">
          <span className="font-semibold">Poster URL (for Video)</span>
          <input
            name="poster_url"
            defaultValue={asset.poster_url ?? ""}
            className="w-full border border-neutral-300 p-2"
          />
        </label>

        <label className="space-y-1">
          <span className="font-semibold">Focal Point (CSS object-position)</span>
          <input
            name="focal_point"
            defaultValue={asset.focal_point}
            className="w-full border border-neutral-300 p-2"
          />
        </label>

        <label className="space-y-1 sm:col-span-2">
          <span className="font-semibold">Alt Text</span>
          <input
            name="alt_text"
            defaultValue={asset.alt_text}
            required
            className="w-full border border-neutral-300 p-2"
          />
        </label>

        <label className="space-y-1 sm:col-span-2">
          <span className="font-semibold">Caption / Provenance Note</span>
          <input
            name="caption"
            defaultValue={asset.caption ?? ""}
            className="w-full border border-neutral-300 p-2"
          />
        </label>

        <label className="space-y-1">
          <span className="font-semibold">Section Assignment</span>
          <select
            name="section_target"
            defaultValue={asset.section_target}
            className="w-full border border-neutral-300 p-2"
          >
            {SECTION_OPTIONS.map((sec) => (
              <option key={sec} value={sec}>
                {sec}
              </option>
            ))}
          </select>
        </label>

        <label className="space-y-1">
          <span className="font-semibold">Service Slug (Optional)</span>
          <input
            name="service_slug"
            defaultValue={asset.service_slug ?? ""}
            className="w-full border border-neutral-300 p-2"
          />
        </label>

        <label className="space-y-1">
          <span className="font-semibold">Replacement Status</span>
          <select
            name="replacement_status"
            defaultValue={asset.replacement_status}
            className="w-full border border-neutral-300 p-2"
          >
            {STATUS_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </label>

        <label className="flex items-center gap-2 pt-5">
          <input
            type="checkbox"
            name="published"
            defaultChecked={asset.published}
          />
          <span className="font-semibold">Published on site</span>
        </label>

        <div className="sm:col-span-2 flex items-center gap-4 pt-2">
          <button
            type="submit"
            disabled={pending}
            className="bg-neutral-900 text-white px-4 py-2 font-semibold disabled:opacity-50"
          >
            {pending ? "Saving..." : "Save Media Slot"}
          </button>
          {state.error && <span className="text-red-700">{state.error}</span>}
          {state.message && <span className="text-emerald-700">{state.message}</span>}
        </div>
      </form>
    </details>
  );
}

export default function MediaRegistryManager({
  assets,
}: {
  assets: MediaAssetRecord[];
}) {
  const [seedState, seedAction, seeding] = useActionState<RegistryActionState, FormData>(
    seedDefaultMediaRegistryAction,
    {}
  );

  const needsReplacement = assets.filter((a) =>
    ["TEMPORARY_STOCK", "AI_CONCEPT", "REPLACEMENT_REQUIRED"].includes(
      a.replacement_status
    )
  );
  const originalCount = assets.filter(
    (a) =>
      a.replacement_status === "ORIGINAL_COMPANY_MEDIA" ||
      a.replacement_status === "VERIFIED_PROJECT_MEDIA"
  ).length;

  return (
    <section id="replacement-dashboard" className="space-y-4">
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="border border-neutral-200 bg-white p-3.5 rounded-lg">
          <p className="text-[10px] font-bold uppercase tracking-wider text-neutral-500">
            Total Registry Slots
          </p>
          <p className="text-xl font-black text-[#111111] mt-1">{assets.length}</p>
        </div>
        <div className="border border-amber-200 bg-amber-50 p-3.5 rounded-lg">
          <p className="text-[10px] font-bold uppercase tracking-wider text-amber-800">
            Temporary / Needs Original
          </p>
          <p className="text-xl font-black text-amber-900 mt-1">
            {needsReplacement.length}
          </p>
        </div>
        <div className="border border-emerald-200 bg-emerald-50 p-3.5 rounded-lg">
          <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-800">
            Original / Verified Media
          </p>
          <p className="text-xl font-black text-emerald-900 mt-1">{originalCount}</p>
        </div>
        <div className="border border-neutral-200 bg-white p-3.5 rounded-lg">
          <p className="text-[10px] font-bold uppercase tracking-wider text-neutral-500">
            Published Slots
          </p>
          <p className="text-xl font-black text-[#111111] mt-1">
            {assets.filter((a) => a.published).length}
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 border border-neutral-200 bg-white p-4">
        <div>
          <h2 className="font-bold text-base">Centralised Media Asset Registry</h2>
          <p className="text-xs text-neutral-600">
            Replace temporary stock or AI concept visuals with authentic company or verified project media without editing code.
          </p>
        </div>
        <form action={seedAction} className="flex items-center gap-3">
          <button
            type="submit"
            disabled={seeding}
            className="border border-neutral-300 bg-neutral-50 px-3 py-2 text-xs font-semibold hover:bg-neutral-100"
          >
            {seeding ? "Syncing..." : "Sync Default Slots to DB"}
          </button>
          {seedState.error && <span className="text-xs text-red-700">{seedState.error}</span>}
          {seedState.message && <span className="text-xs text-emerald-700">{seedState.message}</span>}
        </form>
      </div>

      <div className="space-y-2">
        {assets.map((asset) => (
          <AssetRowEditor key={asset.slot_key} asset={asset} />
        ))}
      </div>
    </section>
  );
}
