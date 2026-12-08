"use client";

import { useActionState, useMemo, useState } from "react";
import {
  PROVENANCE_LABELS,
  type MediaAssetRecord,
  type MediaProvenanceType,
} from "@/lib/media/registry-types";
import {
  restorePreviousMediaAssetAction,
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
  "HOMEPAGE_SERVICES",
  "ARCHITECTURAL_APPLICATIONS",
  "CONCEPT_GALLERY",
  "ARCHITECTS_PAGE",
  "MANUFACTURING_PAGE",
  "MATERIALS_PAGE",
  "ABOUT_PAGE",
  "SERVICES",
  "INDUSTRY_PAGES",
  "KNOWLEDGE_CENTRE",
  "SOCIAL_OG",
  "GENERAL",
];

function AssetRowEditor({ asset }: { asset: MediaAssetRecord }) {
  const [state, action, pending] = useActionState<RegistryActionState, FormData>(
    saveMediaAssetAction,
    {}
  );
  const [restoreState, restoreAction, restoring] = useActionState<
    RegistryActionState,
    FormData
  >(restorePreviousMediaAssetAction, {});

  return (
    <details className="border border-neutral-200 bg-white rounded-lg p-4">
      <summary className="cursor-pointer flex flex-wrap items-center justify-between gap-2 text-xs">
        <span className="font-bold text-[#111111]">
          {asset.title}{" "}
          <span className="font-normal text-neutral-500">
            ({asset.slot_key} · {asset.media_type})
          </span>
        </span>
        <span className="text-[10px] uppercase tracking-wider px-2 py-0.5 rounded border border-neutral-300 bg-neutral-50 font-semibold">
          {PROVENANCE_LABELS[asset.provenance_type]} ·{" "}
          {asset.published ? "Published" : "Hidden"}
        </span>
      </summary>

      <div className="mt-4 grid gap-4 md:grid-cols-[240px_1fr] border-t border-neutral-100 pt-4">
        {/* Live Preview Panel */}
        <div className="space-y-3 text-[11px]">
          <p className="font-bold uppercase tracking-wider text-neutral-500">
            Current Preview
          </p>
          {asset.media_type === "VIDEO" ? (
            asset.asset_url ? (
              <video
                controls
                muted
                preload="metadata"
                poster={asset.poster_url ?? undefined}
                className="w-full aspect-video bg-black border border-neutral-200"
              >
                <source src={asset.asset_url} />
              </video>
            ) : (
              <div className="aspect-video bg-neutral-100 border border-dashed border-neutral-300 flex items-center justify-center text-neutral-500 p-3 text-center">
                No video uploaded yet
              </div>
            )
          ) : asset.asset_url ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={asset.asset_url}
              alt={asset.alt_text}
              className="w-full aspect-[4/3] object-cover border border-neutral-200 bg-neutral-100"
              style={{ objectPosition: asset.focal_point }}
            />
          ) : null}

          {asset.mobile_asset_url && (
            <div>
              <p className="font-semibold text-neutral-600 mb-1">Mobile Override</p>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={asset.mobile_asset_url}
                alt={`${asset.alt_text} (mobile)`}
                className="w-32 aspect-[4/3] object-cover border border-neutral-200"
              />
            </div>
          )}

          {asset.previous_asset_url && (
            <form action={restoreAction} className="pt-2">
              <input type="hidden" name="slot_key" value={asset.slot_key} />
              <button
                type="submit"
                disabled={restoring}
                className="w-full border border-neutral-300 bg-neutral-50 px-3 py-1.5 rounded font-semibold text-neutral-800 hover:bg-neutral-100"
              >
                {restoring ? "Restoring..." : "Restore Previous Version"}
              </button>
              {restoreState.error && (
                <p className="text-red-700 mt-1">{restoreState.error}</p>
              )}
              {restoreState.message && (
                <p className="text-emerald-700 mt-1">{restoreState.message}</p>
              )}
            </form>
          )}
        </div>

        {/* Editor Form */}
        <form action={action} className="grid gap-3 sm:grid-cols-2 text-xs">
          <input type="hidden" name="slot_key" value={asset.slot_key} />

          <label className="space-y-1">
            <span className="font-semibold">Title</span>
            <input
              name="title"
              defaultValue={asset.title}
              required
              className="w-full border border-neutral-300 p-2 rounded"
            />
          </label>

          <label className="space-y-1">
            <span className="font-semibold">Media Type</span>
            <select
              name="media_type"
              defaultValue={asset.media_type}
              className="w-full border border-neutral-300 p-2 rounded"
            >
              <option value="IMAGE">IMAGE</option>
              <option value="VIDEO">VIDEO</option>
            </select>
          </label>

          <label className="space-y-1">
            <span className="font-semibold">Upload New Desktop Image / Video</span>
            <input
              type="file"
              name="desktop_file"
              accept="image/jpeg,image/png,image/webp,image/avif,video/mp4,video/webm"
              className="w-full border border-neutral-300 p-1.5 rounded bg-neutral-50"
            />
          </label>

          <label className="space-y-1">
            <span className="font-semibold">Upload Mobile Image (Optional)</span>
            <input
              type="file"
              name="mobile_file"
              accept="image/jpeg,image/png,image/webp,image/avif"
              className="w-full border border-neutral-300 p-1.5 rounded bg-neutral-50"
            />
          </label>

          <label className="space-y-1 sm:col-span-2">
            <span className="font-semibold">Desktop Asset URL</span>
            <input
              name="asset_url"
              defaultValue={asset.asset_url}
              className="w-full border border-neutral-300 p-2 rounded font-mono text-[11px]"
            />
          </label>

          <label className="space-y-1">
            <span className="font-semibold">Mobile Asset URL (Optional)</span>
            <input
              name="mobile_asset_url"
              defaultValue={asset.mobile_asset_url ?? ""}
              className="w-full border border-neutral-300 p-2 rounded font-mono text-[11px]"
            />
          </label>

          <label className="space-y-1">
            <span className="font-semibold">Video Poster URL / Upload</span>
            <input
              name="poster_url"
              defaultValue={asset.poster_url ?? ""}
              className="w-full border border-neutral-300 p-2 rounded font-mono text-[11px]"
            />
            <input
              type="file"
              name="poster_file"
              accept="image/jpeg,image/png,image/webp,image/avif"
              className="w-full border border-neutral-300 p-1 rounded bg-neutral-50 mt-1"
            />
          </label>

          <label className="space-y-1 sm:col-span-2">
            <span className="font-semibold">Alt Text</span>
            <input
              name="alt_text"
              defaultValue={asset.alt_text}
              required
              className="w-full border border-neutral-300 p-2 rounded"
            />
          </label>

          <label className="space-y-1">
            <span className="font-semibold">Caption / Provenance Note</span>
            <input
              name="caption"
              defaultValue={asset.caption ?? ""}
              className="w-full border border-neutral-300 p-2 rounded"
            />
          </label>

          <label className="space-y-1">
            <span className="font-semibold">Focal Point (object-position)</span>
            <input
              name="focal_point"
              defaultValue={asset.focal_point}
              className="w-full border border-neutral-300 p-2 rounded"
            />
          </label>

          <label className="space-y-1">
            <span className="font-semibold">Media Provenance</span>
            <select
              name="provenance_type"
              defaultValue={asset.provenance_type}
              className="w-full border border-neutral-300 p-2 rounded"
            >
              {(Object.keys(PROVENANCE_LABELS) as MediaProvenanceType[]).map((key) => (
                <option key={key} value={key}>
                  {PROVENANCE_LABELS[key]}
                </option>
              ))}
            </select>
          </label>

          <label className="space-y-1">
            <span className="font-semibold">Replacement Status</span>
            <select
              name="replacement_status"
              defaultValue={asset.replacement_status}
              className="w-full border border-neutral-300 p-2 rounded"
            >
              {STATUS_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </label>

          <label className="space-y-1">
            <span className="font-semibold">Section Slot</span>
            <select
              name="section_target"
              defaultValue={asset.section_target}
              className="w-full border border-neutral-300 p-2 rounded"
            >
              {SECTION_OPTIONS.map((sec) => (
                <option key={sec} value={sec}>
                  {sec}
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
            <span className="font-semibold">Published on website</span>
          </label>

          <div className="sm:col-span-2 flex flex-wrap items-center gap-3 pt-2">
            <button
              type="submit"
              disabled={pending}
              className="bg-[#111111] text-white px-4 py-2 rounded font-bold uppercase text-[10px] tracking-wider hover:bg-black disabled:opacity-50"
            >
              {pending ? "Uploading & Saving..." : "Save & Publish Visual"}
            </button>
            {state.error && <span className="text-red-700">{state.error}</span>}
            {state.message && <span className="text-emerald-700">{state.message}</span>}
          </div>
        </form>
      </div>
    </details>
  );
}

export default function MediaRegistryManager({
  assets,
}: {
  assets: MediaAssetRecord[];
}) {
  const [filterMode, setFilterMode] = useState<
    "ALL" | "TEMPORARY" | "ORIGINAL" | "REPLACEMENT_REQUIRED" | "RECENTLY_REPLACED"
  >("ALL");

  const [seedState, seedAction, seeding] = useActionState<RegistryActionState, FormData>(
    seedDefaultMediaRegistryAction,
    {}
  );

  const temporaryAssets = useMemo(
    () =>
      assets.filter((a) =>
        ["AI_CONCEPT", "LICENSED_STOCK", "REPRESENTATIVE_FACTORY"].includes(
          a.provenance_type
        )
      ),
    [assets]
  );

  const originalAssets = useMemo(
    () =>
      assets.filter((a) =>
        [
          "ORIGINAL_SANRA_FACTORY",
          "VERIFIED_SANRA_PROJECT",
          "ORIGINAL_PRODUCT_PHOTO",
        ].includes(a.provenance_type)
      ),
    [assets]
  );

  const needsReplacement = useMemo(
    () =>
      assets.filter((a) =>
        ["TEMPORARY_STOCK", "AI_CONCEPT", "REPLACEMENT_REQUIRED"].includes(
          a.replacement_status
        )
      ),
    [assets]
  );

  const recentlyReplaced = useMemo(
    () => assets.filter((a) => Boolean(a.replaced_at)),
    [assets]
  );

  const visibleAssets = useMemo(() => {
    if (filterMode === "TEMPORARY") return temporaryAssets;
    if (filterMode === "ORIGINAL") return originalAssets;
    if (filterMode === "REPLACEMENT_REQUIRED") return needsReplacement;
    if (filterMode === "RECENTLY_REPLACED") return recentlyReplaced;
    return assets;
  }, [
    filterMode,
    assets,
    temporaryAssets,
    originalAssets,
    needsReplacement,
    recentlyReplaced,
  ]);

  return (
    <section id="replacement-dashboard" className="space-y-4">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <button
          type="button"
          onClick={() => setFilterMode("TEMPORARY")}
          className="text-left border border-neutral-200 bg-white p-4 rounded-xl hover:border-neutral-400"
        >
          <p className="text-[10px] font-bold uppercase tracking-wider text-neutral-500">
            Total Temporary Assets
          </p>
          <p className="text-2xl font-black text-[#111111] mt-1">
            {temporaryAssets.length}
          </p>
        </button>
        <button
          type="button"
          onClick={() => setFilterMode("ORIGINAL")}
          className="text-left border border-emerald-200 bg-emerald-50 p-4 rounded-xl hover:border-emerald-400"
        >
          <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-800">
            Original Company Assets
          </p>
          <p className="text-2xl font-black text-emerald-900 mt-1">
            {originalAssets.length}
          </p>
        </button>
        <button
          type="button"
          onClick={() => setFilterMode("REPLACEMENT_REQUIRED")}
          className="text-left border border-amber-200 bg-amber-50 p-4 rounded-xl hover:border-amber-400"
        >
          <p className="text-[10px] font-bold uppercase tracking-wider text-amber-800">
            Assets Requiring Replacement
          </p>
          <p className="text-2xl font-black text-amber-900 mt-1">
            {needsReplacement.length}
          </p>
        </button>
        <button
          type="button"
          onClick={() => setFilterMode("RECENTLY_REPLACED")}
          className="text-left border border-neutral-200 bg-white p-4 rounded-xl hover:border-neutral-400"
        >
          <p className="text-[10px] font-bold uppercase tracking-wider text-neutral-500">
            Recently Replaced Assets
          </p>
          <p className="text-2xl font-black text-[#111111] mt-1">
            {recentlyReplaced.length}
          </p>
        </button>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 border border-neutral-200 bg-white rounded-xl p-4">
        <div className="flex flex-wrap gap-1.5 text-xs">
          {(
            [
              ["ALL", `All (${assets.length})`],
              ["TEMPORARY", "Temporary"],
              ["REPLACEMENT_REQUIRED", "Needs Replacement"],
              ["ORIGINAL", "Original"],
              ["RECENTLY_REPLACED", "Recently Replaced"],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setFilterMode(key)}
              className={`px-3 py-1.5 rounded font-semibold ${
                filterMode === key
                  ? "bg-[#111111] text-white"
                  : "bg-neutral-100 text-neutral-700 hover:bg-neutral-200"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <form action={seedAction} className="flex items-center gap-3">
          <button
            type="submit"
            disabled={seeding}
            className="border border-neutral-300 bg-neutral-50 px-3 py-1.5 rounded text-xs font-semibold hover:bg-neutral-100"
          >
            {seeding ? "Syncing..." : "Sync All Visual Slots to DB"}
          </button>
          {seedState.error && <span className="text-xs text-red-700">{seedState.error}</span>}
          {seedState.message && <span className="text-xs text-emerald-700">{seedState.message}</span>}
        </form>
      </div>

      <div className="space-y-2">
        {visibleAssets.map((asset) => (
          <AssetRowEditor key={asset.slot_key} asset={asset} />
        ))}
      </div>
    </section>
  );
}
