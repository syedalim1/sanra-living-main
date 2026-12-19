"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, Loader2, Plus, AlertTriangle } from "lucide-react";
import type {
  BuildCategoryLevel,
  FrameMaterialCode,
  VariantAvailability,
  VariantStatus,
} from "@/lib/variants/types";
import { formatFriendlySizeLabel } from "@/lib/materialDisplay";
import type { AdminVariantRowView, ProfileOption } from "./VariantCostingPanel";
import {
  addSingleConfigurationAction,
  saveBatchVariantPricesAction,
} from "./variant-actions";

type SurfaceOpt = {
  id: string;
  code: string;
  label: string;
  kind: string;
};

const BUILD_ORDER: Array<{ level: BuildCategoryLevel; label: string }> = [
  { level: "ECONOMY", label: "Economy" },
  { level: "STANDARD", label: "Standard" },
  { level: "HEAVY_DUTY", label: "Heavy Duty" },
];

export default function PricingMatrixEditor({
  productId,
  productType,
  availableMaterials,
  defaultDimensionUnit = "ft",
  variants,
  surfaces,
  profiles,
}: {
  productId: string;
  productType: string;
  availableMaterials: FrameMaterialCode[];
  defaultDimensionUnit?: "ft" | "in" | "cm" | "mm";
  variants: AdminVariantRowView[];
  surfaces: SurfaceOpt[];
  profiles: ProfileOption[];
}) {
  const router = useRouter();
  const [saving, startSave] = useTransition();
  const [addingKey, setAddingKey] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ kind: "ok" | "err"; text: string } | null>(null);

  const isTableLike =
    productType === "TABLE" ||
    productType === "CHAIR_TABLE_SET" ||
    productType === "BENCH_DESK";
  const isDiningSet = productType === "CHAIR_TABLE_SET";

  // Determine actual configured build categories and default to the product's primary build
  const configuredBuilds = useMemo(() => {
    const counts = new Map<BuildCategoryLevel, number>();
    for (const v of variants) {
      counts.set(v.build_level, (counts.get(v.build_level) ?? 0) + 1);
    }
    const list = BUILD_ORDER.filter((b) => counts.has(b.level));
    const primary =
      [...counts.entries()].sort((a, b) => {
        if (b[1] !== a[1]) return b[1] - a[1];
        if (a[0] === "STANDARD") return -1;
        if (b[0] === "STANDARD") return 1;
        return 0;
      })[0]?.[0] ?? "STANDARD";
    return { list: list.length > 0 ? list : [BUILD_ORDER[1]], primary };
  }, [variants]);

  const [selectedBuild, setSelectedBuild] = useState<BuildCategoryLevel>(configuredBuilds.primary);
  const activeBuild = configuredBuilds.list.some((b) => b.level === selectedBuild)
    ? selectedBuild
    : configuredBuilds.primary;

  const frames: FrameMaterialCode[] = useMemo(() => {
    const seen = new Set<FrameMaterialCode>(availableMaterials);
    for (const v of variants) seen.add(v.frame_material);
    return (["MS", "SS"] as const).filter((m) => seen.has(m));
  }, [availableMaterials, variants]);

  const [tableFrameTab, setTableFrameTab] = useState<FrameMaterialCode>(frames[0] ?? "MS");
  const activeTableFrame = frames.includes(tableFrameTab) ? tableFrameTab : (frames[0] ?? "MS");

  // Pending inline price edits keyed by exact variant ID
  const [priceEdits, setPriceEdits] = useState<Record<string, string>>({});
  const [statusEdits, setStatusEdits] = useState<Record<string, VariantStatus>>({});
  const dirtyIds = [...new Set([...Object.keys(priceEdits), ...Object.keys(statusEdits)])];

  function notifyDirty(nextCount: number) {
    if (typeof window !== "undefined") {
      window.dispatchEvent(
        new CustomEvent("sanra:editor-dirty", { detail: { matrixDirtyCount: nextCount } })
      );
    }
  }

  function updateCellPrice(variantId: string, val: string) {
    setFeedback(null);
    setPriceEdits((prev) => {
      const next = { ...prev, [variantId]: val };
      notifyDirty(new Set([...Object.keys(next), ...Object.keys(statusEdits)]).size);
      return next;
    });
  }

  function toggleCellStatus(variant: AdminVariantRowView) {
    setFeedback(null);
    setStatusEdits((prev) => {
      const cur = prev[variant.id] ?? variant.status;
      const nextStatus: VariantStatus = cur === "PUBLISHED" ? "DRAFT" : "PUBLISHED";
      const next = { ...prev, [variant.id]: nextStatus };
      notifyDirty(new Set([...Object.keys(priceEdits), ...Object.keys(next)]).size);
      return next;
    });
  }

  const buildVariants = useMemo(
    () => variants.filter((v) => v.build_level === activeBuild),
    [variants, activeBuild]
  );

  // Relevant surface rows (exclude null/default only if real material rows exist)
  const matrixSurfaces = useMemo(() => {
    const usedIds = new Set(buildVariants.map((v) => v.surface_option_id).filter(Boolean));
    const hasReal = usedIds.size > 0;
    const rows: Array<{ id: string | null; label: string; code: string }> = [];
    for (const s of surfaces) {
      if (usedIds.has(s.id)) rows.push({ id: s.id, label: s.label, code: s.code });
    }
    if (!hasReal || buildVariants.some((v) => !v.surface_option_id)) {
      rows.push({ id: null, label: "Standard (Default)", code: "STD" });
    }
    return rows;
  }, [buildVariants, surfaces]);

  // Sizes configured for active table frame
  const tableSizes = useMemo(() => {
    const seen = new Map<string, string>();
    for (const v of buildVariants) {
      if (v.frame_material !== activeTableFrame) continue;
      if (!seen.has(v.size_code)) {
        seen.set(v.size_code, formatFriendlySizeLabel(v.size_code, v.size_label));
      }
    }
    return [...seen.entries()].map(([code, label]) => ({ code, label }));
  }, [buildVariants, activeTableFrame]);

  function findExactVariant(
    frame: FrameMaterialCode,
    surfaceId: string | null,
    sizeCode?: string
  ): AdminVariantRowView | undefined {
    return buildVariants.find(
      (v) =>
        v.frame_material === frame &&
        (v.surface_option_id ?? null) === surfaceId &&
        (sizeCode ? v.size_code === sizeCode : true)
    );
  }

  function handleSaveMatrix() {
    if (dirtyIds.length === 0) {
      window.dispatchEvent(
        new CustomEvent("sanra:variants-save-result", {
          detail: { ok: true, message: "No matrix price changes pending." },
        })
      );
      return;
    }

    const items = dirtyIds.flatMap((vid) => {
      const v = variants.find((x) => x.id === vid);
      if (!v) return [];
      const hasPriceEdit = vid in priceEdits;
      const rawPrice = hasPriceEdit ? priceEdits[vid].trim() : "";
      const nextOverride = hasPriceEdit
        ? rawPrice === ""
          ? null
          : Number(rawPrice)
        : v.price_override_ex_gst;
      const isAutoOnly = !hasPriceEdit && v.price_override_ex_gst == null && v.manufacturing_cost != null;

      return [
        {
          variant_id: v.id,
          pricing_mode: (isAutoOnly ? "AUTO" : "MANUAL") as "MANUAL" | "AUTO",
          manufacturing_cost: v.manufacturing_cost,
          pricing_profile_id: v.pricing_profile_id,
          price_override_ex_gst: nextOverride != null && Number.isFinite(nextOverride) ? nextOverride : null,
          status: statusEdits[vid] ?? v.status,
          availability: v.availability as VariantAvailability,
          variant_revision: v.variant_revision,
          pricing_revision: v.pricing_revision,
        },
      ];
    });

    if (items.some((i) => i.price_override_ex_gst != null && i.price_override_ex_gst < 0)) {
      const err = "Selling prices cannot be negative.";
      setFeedback({ kind: "err", text: err });
      window.dispatchEvent(
        new CustomEvent("sanra:variants-save-result", { detail: { ok: false, error: err } })
      );
      return;
    }

    startSave(async () => {
      const res = await saveBatchVariantPricesAction(productId, items);
      setFeedback({
        kind: res.ok ? "ok" : "err",
        text: res.ok ? (res.message ?? "Prices saved.") : (res.error ?? "Unable to save prices."),
      });
      window.dispatchEvent(
        new CustomEvent("sanra:variants-save-result", {
          detail: { ok: Boolean(res.ok), error: res.error, message: res.message },
        })
      );
      if (res.ok) {
        setPriceEdits({});
        setStatusEdits({});
        notifyDirty(0);
        router.refresh();
      }
    });
  }

  async function handleQuickAddCell(
    frame: FrameMaterialCode,
    surfaceId: string | null,
    sizeCode: string
  ) {
    const raw = window.prompt(
      `Enter Ex-GST selling price (₹) for ${frame} · ${activeBuild} · ${sizeCode}:`,
      ""
    );
    if (raw == null) return;
    const priceNum = Number(raw.trim());
    if (!Number.isFinite(priceNum) || priceNum <= 0) {
      setFeedback({ kind: "err", text: "Enter a valid positive selling price to create the variant." });
      return;
    }
    const key = `${frame}:${surfaceId ?? "STD"}:${sizeCode}`;
    setAddingKey(key);
    setFeedback(null);
    try {
      const res = await addSingleConfigurationAction({
        product_id: productId,
        frame_material: frame,
        build_level: activeBuild,
        surface_option_id: surfaceId,
        size_code: sizeCode,
        size_unit: defaultDimensionUnit,
        pricing_mode: "MANUAL",
        manufacturing_cost: null,
        pricing_profile_id: profiles[0]?.id ?? null,
        manual_selling_price: priceNum,
        availability: "MADE_TO_ORDER",
        status: "DRAFT",
      });
      setFeedback({
        kind: res.ok ? "ok" : "err",
        text: res.ok
          ? `${res.message ?? "Variant added."} Saved as Draft — publish when ready.`
          : (res.error ?? "Unable to add variant."),
      });
      if (res.ok) router.refresh();
    } finally {
      setAddingKey(null);
    }
  }

  function renderCell(
    frame: FrameMaterialCode,
    surfaceId: string | null,
    sizeCode: string
  ) {
    const v = findExactVariant(frame, surfaceId, sizeCode);
    const addKey = `${frame}:${surfaceId ?? "STD"}:${sizeCode}`;

    if (!v) {
      return (
        <button
          type="button"
          disabled={addingKey === addKey}
          onClick={() => void handleQuickAddCell(frame, surfaceId, sizeCode)}
          className="w-full min-h-[42px] px-2.5 py-2 rounded-lg border border-dashed border-neutral-300 bg-neutral-50 hover:border-neutral-900 hover:bg-white text-[11px] font-medium text-neutral-500 hover:text-neutral-900 inline-flex items-center justify-center gap-1 cursor-pointer"
        >
          {addingKey === addKey ? <Loader2 className="w-3 h-3 animate-spin" /> : <Plus className="w-3 h-3" />}
          Add
        </button>
      );
    }

    const isAutoMode = v.price_override_ex_gst == null && v.manufacturing_cost != null;
    const effectiveDisplay =
      v.price_override_ex_gst != null
        ? String(v.price_override_ex_gst)
        : v.calculated_selling_price != null
          ? String(v.calculated_selling_price)
          : "";
    const inputVal = v.id in priceEdits ? priceEdits[v.id] : effectiveDisplay;
    const statusVal = statusEdits[v.id] ?? v.status;
    const isDirty = v.id in priceEdits || v.id in statusEdits;
    const isMissing = !inputVal.trim() && v.availability !== "QUOTE_ONLY";

    return (
      <div className={`space-y-1 p-2 rounded-lg border ${isDirty ? "border-amber-400 bg-amber-50/40" : isMissing ? "border-red-200 bg-red-50/30" : "border-neutral-200 bg-white"}`}>
        <div className="relative">
          <span className="absolute left-2 top-1/2 -translate-y-1/2 text-xs text-neutral-400">₹</span>
          <input
            type="number"
            min={0}
            step="1"
            aria-label={`${v.variant_code} selling price ex GST`}
            value={inputVal}
            placeholder={v.availability === "QUOTE_ONLY" ? "Quote" : "Set ₹"}
            onChange={(e) => updateCellPrice(v.id, e.target.value)}
            className="w-full pl-5 pr-2 py-1.5 rounded-md border border-neutral-300 bg-white text-sm font-semibold text-neutral-950 focus:outline-none focus:border-neutral-950"
          />
        </div>
        <div className="flex items-center justify-between gap-1 text-[10px]">
          <span className="text-neutral-400 truncate">
            {isAutoMode && !(v.id in priceEdits) ? "Auto" : "Manual"}
            {v.availability === "QUOTE_ONLY" ? " · Quote" : ""}
          </span>
          <button
            type="button"
            onClick={() => toggleCellStatus(v)}
            className={`px-1.5 py-0.5 rounded font-semibold cursor-pointer ${
              statusVal === "PUBLISHED"
                ? "bg-emerald-50 text-emerald-700"
                : "bg-neutral-100 text-neutral-600"
            }`}
          >
            {statusVal === "PUBLISHED" ? "Live" : "Draft"}
          </button>
        </div>
      </div>
    );
  }

  return (
    <section id="configurations" className="bg-white border border-neutral-200 rounded-xl p-4 sm:p-5 space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-sm sm:text-base font-semibold text-neutral-950">
            3. Available Materials &amp; Prices
          </h2>
          <p className="text-xs text-neutral-500 mt-0.5">
            {isDiningSet
              ? "Total set selling prices (Ex-GST ₹). Edit any cell and press Save Changes once."
              : "Direct selling prices (Ex-GST ₹). Manufacturing costs and pricing profiles are kept safe in Advanced Settings."}
          </p>
        </div>
        <button
          id="admin-save-matrix-btn"
          type="button"
          disabled={saving || dirtyIds.length === 0}
          onClick={handleSaveMatrix}
          className="inline-flex items-center gap-1.5 min-h-[38px] px-3.5 py-1.5 rounded-lg bg-neutral-950 text-white text-xs font-semibold disabled:opacity-40 cursor-pointer"
        >
          {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
          {dirtyIds.length > 0 ? `Save ${dirtyIds.length} Price(s)` : "All Prices Saved"}
        </button>
      </div>

      {/* Build Category Selector */}
      {configuredBuilds.list.length > 1 && (
        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
          <span className="text-[11px] font-medium text-neutral-500 mr-1 shrink-0">Build:</span>
          {configuredBuilds.list.map((b) => (
            <button
              key={b.level}
              type="button"
              onClick={() => setSelectedBuild(b.level)}
              className={`shrink-0 px-3 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer ${
                activeBuild === b.level
                  ? "border-neutral-950 bg-neutral-950 text-white"
                  : "border-neutral-200 bg-neutral-50 text-neutral-700 hover:border-neutral-400"
              }`}
            >
              {b.label}
            </button>
          ))}
        </div>
      )}

      {feedback && (
        <div
          className={`p-3 rounded-lg border text-xs flex items-center gap-2 ${
            feedback.kind === "ok"
              ? "bg-emerald-50 border-emerald-200 text-emerald-900"
              : "bg-red-50 border-red-200 text-red-800"
          }`}
        >
          {feedback.kind === "ok" ? (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          ) : (
            <AlertTriangle className="w-4 h-4 shrink-0" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}

      {/* TABLE / DINING SET MATRIX (Frame Material Tabs -> Tabletop × Size) */}
      {isTableLike ? (
        <div className="space-y-3">
          {frames.length > 1 && (
            <div className="grid grid-cols-2 gap-2 max-w-xs">
              {frames.map((frame) => (
                <button
                  key={frame}
                  type="button"
                  onClick={() => setTableFrameTab(frame)}
                  className={`min-h-[40px] rounded-lg border text-xs font-semibold cursor-pointer ${
                    activeTableFrame === frame
                      ? "border-neutral-950 bg-neutral-950 text-white"
                      : "border-neutral-200 bg-white text-neutral-700"
                  }`}
                >
                  {frame === "MS" ? "Mild Steel (MS)" : "Stainless Steel (SS)"}
                </button>
              ))}
            </div>
          )}

          {tableSizes.length === 0 ? (
            <p className="text-xs text-neutral-500 py-3">
              No {activeTableFrame} variants configured yet for {activeBuild} build. Use Advanced Settings to generate combinations.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-neutral-200 text-[10px] uppercase tracking-wider text-neutral-500">
                    <th className="py-2 pr-3 min-w-[130px]">Tabletop</th>
                    {tableSizes.map((sz) => (
                      <th key={sz.code} className="py-2 px-2 min-w-[135px]">
                        {sz.label}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-100">
                  {matrixSurfaces.map((surf) => (
                    <tr key={surf.code}>
                      <td className="py-2.5 pr-3 font-semibold text-neutral-900 align-middle">
                        {surf.label}
                      </td>
                      {tableSizes.map((sz) => (
                        <td key={sz.code} className="py-2 px-2 align-top">
                          {renderCell(activeTableFrame, surf.id, sz.code)}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      ) : (
        /* CHAIR / STOOL / BENCH MATRIX (Seat Material × [Mild Steel | Stainless Steel]) */
        <div className="space-y-2.5">
          {matrixSurfaces.map((surf) => (
            <div
              key={surf.code}
              className="rounded-xl border border-neutral-200 bg-neutral-50/50 p-3 grid grid-cols-1 sm:grid-cols-12 gap-3 items-center"
            >
              <div className="sm:col-span-4">
                <p className="text-sm font-semibold text-neutral-950">{surf.label}</p>
                <p className="text-[11px] text-neutral-500">Build: {activeBuild}</p>
              </div>
              <div className={`sm:col-span-8 grid gap-2.5 ${frames.length > 1 ? "grid-cols-2" : "grid-cols-1 max-w-xs"}`}>
                {frames.map((frame) => (
                  <div key={frame} className="space-y-1">
                    <span className="block text-[10px] font-semibold uppercase tracking-wider text-neutral-500">
                      {frame === "MS" ? "Mild Steel (MS)" : "Stainless Steel (SS)"}
                    </span>
                    {renderCell(frame, surf.id, "STANDARD")}
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
