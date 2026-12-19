"use client";

import { startTransition, useActionState, useEffect, useMemo, useRef, useState, useTransition, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Copy, Loader2, Plus, PowerOff, Save, WandSparkles } from "lucide-react";
import type {
  BuildCategoryLevel,
  FrameMaterialCode,
  MarginType,
  RoundingRule,
  SurfaceKind,
  VariantAvailability,
  VariantStatus,
} from "@/lib/variants/types";
import { getAdminSurfaceSectionTitle, surfaceAppliesToModel } from "@/lib/admin/variantSetup";
import { DIMENSION_UNITS, type DimensionUnit } from "@/lib/dimensions";
import { EditorSection, editorInput, editorPrimary, editorSecondary } from "./EditorSection";
import {
  addSingleConfigurationAction,
  bulkUpdateVariantsAction,
  generateProductVariantsAction,
  saveBatchVariantPricesAction,
  saveVariantCostingRowAction,
  toggleConfigurationEnabledAction,
  type VariantAdminActionState,
} from "./variant-actions";

export interface AdminVariantRowView {
  id: string;
  variant_code: string;
  frame_material: FrameMaterialCode;
  build_level: BuildCategoryLevel;
  build_category_label: string;
  size_code: string;
  size_label: string;
  surface_label: string | null;
  surface_option_id: string | null;
  manufacturing_cost: number | null;
  pricing_profile_id: string | null;
  suggested_profile_id: string | null;
  calculated_selling_price: number | null;
  price_basis: "GST_INCLUSIVE" | "GST_EXCLUSIVE" | null;
  price_override_ex_gst: number | null;
  min_selling_price: number | null;
  lead_time_days: number | null;
  availability: VariantAvailability;
  status: VariantStatus;
  variant_revision: string;
  pricing_revision: string | null;
}

export type ProfileOption = {
  id: string;
  name: string;
  default_margin_pct?: number | null;
  margin_type?: MarginType;
  rounding_rule?: RoundingRule;
};

type SurfaceOption = {
  id: string;
  code: string;
  kind: SurfaceKind;
  label: string;
  material_family: string | null;
  applicable_product_types: string[];
};

const initialState: VariantAdminActionState = {};
const MATERIALS = [["MS", "MS · Mild steel"], ["SS", "SS · Stainless steel"]] as const;
const BUILDS = [["ECONOMY", "Economy"], ["STANDARD", "Standard"], ["HEAVY_DUTY", "Heavy Duty"]] as const;
const TABLE_SIZES = ["2x2", "3x2", "4x2", "4x2.5", "4x3", "6x3"];
const priceFormat = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", minimumFractionDigits: 0, maximumFractionDigits: 2 });
const AVAILABILITY = {
  IN_STOCK: "In stock",
  MADE_TO_ORDER: "Made to order",
  QUOTE_ONLY: "Quote only",
  UNAVAILABLE: "Unavailable",
};
const COMPACT_INPUT = `${editorInput} @min-[760px]:mt-0 @min-[760px]:min-h-9 @min-[760px]:px-2 @min-[760px]:py-1`;
const FIELD_LABEL = "text-sm font-medium text-neutral-800";
const CHECKBOX = "size-4 shrink-0 accent-neutral-900";

function computeLiveAutoPrice(cost: number | null, profile: ProfileOption | undefined): number | null {
  if (cost == null || !Number.isFinite(cost) || cost <= 0 || !profile || profile.default_margin_pct == null) {
    return null;
  }
  const pct = profile.default_margin_pct;
  const raw =
    profile.margin_type === "GROSS_MARGIN" && pct < 100
      ? (cost * 100) / (100 - pct)
      : (cost * (100 + pct)) / 100;
  const ceil = Math.ceil(raw);
  switch (profile.rounding_rule) {
    case "NONE":
      return Math.round(raw * 100) / 100;
    case "UP_9":
      return ceil <= 9 ? 9 : Math.ceil((ceil - 9) / 10) * 10 + 9;
    case "UP_99":
      return ceil <= 99 ? 99 : Math.ceil((ceil - 99) / 100) * 100 + 99;
    case "UP_10":
      return Math.ceil(ceil / 10) * 10;
    case "UP_50":
      return Math.ceil(ceil / 50) * 50;
    case "UP_100":
      return Math.ceil(ceil / 100) * 100;
    case "NEAREST_99": {
      if (raw <= 99) return 99;
      const lower = Math.floor((raw - 99) / 100) * 100 + 99;
      const upper = lower + 100;
      return upper - raw <= raw - lower ? upper : lower;
    }
    default:
      return Math.round(raw);
  }
}

function submitWithoutReset(event: FormEvent<HTMLFormElement>, action: (data: FormData) => void) {
  event.preventDefault();
  const data = new FormData(event.currentTarget);
  startTransition(() => action(data));
}

function ActionFeedback({ state }: { state: VariantAdminActionState }) {
  if (!state.error && !state.message) return null;
  return (
    <p role={state.error ? "alert" : "status"} className={`text-sm ${state.error ? "text-red-700 font-medium" : "text-emerald-700 font-medium"}`}>
      {state.error ?? state.message}
    </p>
  );
}

function GeneratorChoices({ name, title, options, defaults }: {
  name: string;
  title: string;
  options: ReadonlyArray<readonly [string, string]>;
  defaults: string[];
}) {
  return (
    <fieldset className="min-w-0">
      <legend className="mb-2 text-sm font-semibold text-neutral-800">{title}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map(([value, label]) => (
          <label key={value} className="inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-lg border border-neutral-200 bg-white px-3 py-1.5 text-sm has-checked:border-neutral-500 has-checked:bg-neutral-100">
            <input type="checkbox" name={name} value={value} defaultChecked={defaults.includes(value)} className={CHECKBOX} />
            {label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

function VariantGenerator({ productId, category, productType, allowedTopCategories, primaryMaterial, availableMaterials, materialTags, dimensions, defaultDimensionUnit, variants, surfaces }: {
  productId: string;
  category: string;
  productType: string;
  allowedTopCategories: string[];
  primaryMaterial: FrameMaterialCode;
  availableMaterials: FrameMaterialCode[];
  materialTags: string[];
  dimensions: string;
  defaultDimensionUnit: DimensionUnit;
  variants: AdminVariantRowView[];
  surfaces: SurfaceOption[];
}) {
  const [state, action, pending] = useActionState(generateProductVariantsAction, initialState);
  const [sizeUnit, setSizeUnit] = useState<DimensionUnit>(defaultDimensionUnit);
  const [editorOverride, setEditorOverride] = useState<{
    category?: string;
    productType?: string;
    allowedTopCategories?: string[];
  } | null>(null);

  const liveCategory = editorOverride?.category ?? category;
  const liveProductType = editorOverride?.productType ?? productType;
  const liveTopCategories = editorOverride?.allowedTopCategories ?? allowedTopCategories;

  const sizeOptions = liveProductType === "TABLE" || liveProductType === "CHAIR_TABLE_SET"
    ? TABLE_SIZES.map((size) => [size, `${size.replace("x", " × ")} ft`] as const)
    : [];
  const enabledMaterials = MATERIALS.filter(([code]) => availableMaterials.includes(code));
  const preferredMaterials = enabledMaterials.map(([code]) => code);
  const generated = useMemo(
    () => variants.filter((variant) => !variant.variant_code.endsWith("-DEFAULT")),
    [variants]
  );
  const generatedAllowedMaterials = generated
    .map((variant) => variant.frame_material)
    .filter((mat) => availableMaterials.includes(mat));
  const expandableSizes = generated.map((variant) => variant.size_code).filter((code) =>
    !["STANDARD", "CUSTOM", ...sizeOptions.map(([value]) => value)].includes(code));

  const surfaceSectionTitle = getAdminSurfaceSectionTitle(liveProductType, liveCategory);
  const applicableSurfaces = useMemo(
    () =>
      surfaces.filter((surface) =>
        surfaceAppliesToModel(surface, liveProductType, liveTopCategories, liveCategory)
      ),
    [surfaces, liveProductType, liveTopCategories, liveCategory]
  );
  const applicableSurfaceIds = useMemo(
    () => new Set(applicableSurfaces.map((s) => s.id)),
    [applicableSurfaces]
  );

  const [selectedSurfaceIds, setSelectedSurfaceIds] = useState<string[]>(() => [
    ...new Set(
      generated.flatMap(({ surface_option_id }) =>
        surface_option_id && applicableSurfaceIds.has(surface_option_id)
          ? [surface_option_id]
          : []
      )
    ),
  ]);

  useEffect(() => {
    const handler = (event: Event) => {
      const detail = (event as CustomEvent<{
        category?: string;
        productType?: string;
        allowedTopCategories?: string[];
      }>).detail;
      if (!detail) return;
      setEditorOverride(detail);
      const nextCategory = detail.category ?? category;
      const nextType = detail.productType ?? productType;
      const nextTopCats = detail.allowedTopCategories ?? allowedTopCategories;
      const nextApplicable = new Set(
        surfaces
          .filter((surface) =>
            surfaceAppliesToModel(surface, nextType, nextTopCats, nextCategory)
          )
          .map((s) => s.id)
      );
      setSelectedSurfaceIds((prev) => prev.filter((id) => nextApplicable.has(id)));
    };
    window.addEventListener("sanra:product-editor-context", handler);
    return () => window.removeEventListener("sanra:product-editor-context", handler);
  }, [category, productType, allowedTopCategories, surfaces]);

  return (
    <form action={action} onSubmit={(event) => submitWithoutReset(event, action)} className="space-y-4">
      <input type="hidden" name="product_id" value={productId} />
      <div className="grid gap-4 sm:grid-cols-2">
        <GeneratorChoices
          name="materials"
          title="Frame materials"
          options={enabledMaterials.length > 0 ? enabledMaterials : MATERIALS.filter(([code]) => code === primaryMaterial || materialTags.includes(code))}
          defaults={generatedAllowedMaterials.length > 0 ? generatedAllowedMaterials : preferredMaterials}
        />
        <GeneratorChoices name="levels" title="Build grades" options={BUILDS} defaults={generated.length ? generated.map((variant) => variant.build_level) : ["STANDARD"]} />
        {surfaceSectionTitle && applicableSurfaces.length > 0 && (
          <div className="space-y-2 sm:col-span-2">
            <fieldset className="min-w-0">
              <legend className="mb-2 text-sm font-semibold text-neutral-800">{surfaceSectionTitle}</legend>
              <div className="flex flex-wrap gap-2">
                {applicableSurfaces.map(({ id, label }) => (
                  <label key={id} className="inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-lg border border-neutral-200 bg-white px-3 py-1.5 text-sm has-checked:border-neutral-500 has-checked:bg-neutral-100">
                    <input
                      type="checkbox"
                      name="surface_ids"
                      value={id}
                      checked={selectedSurfaceIds.includes(id)}
                      onChange={(event) => {
                        const checked = event.target.checked;
                        setSelectedSurfaceIds((prev) =>
                          checked ? [...new Set([...prev, id])] : prev.filter((item) => item !== id)
                        );
                      }}
                      className={CHECKBOX}
                    />
                    {label}
                  </label>
                ))}
              </div>
            </fieldset>
          </div>
        )}
      </div>
      {sizeOptions.length > 0 ? (
        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-sm font-semibold text-neutral-800">Sizes</span>
            <label className="inline-flex items-center gap-2 text-xs text-neutral-600">
              Size unit:
              <select
                name="size_unit"
                value={sizeUnit}
                onChange={(e) => setSizeUnit(e.target.value as DimensionUnit)}
                className="rounded-md border border-neutral-300 bg-white px-2 py-1 text-xs font-semibold text-neutral-800"
              >
                {DIMENSION_UNITS.map((u) => (
                  <option key={u.value} value={u.value}>{u.label}</option>
                ))}
              </select>
            </label>
          </div>
          <GeneratorChoices name="sizes" title="Preset sizes" options={[["STANDARD", `Standard (${dimensions})`], ...sizeOptions, ["CUSTOM", "Custom quote"]]} defaults={generated.length ? generated.map((variant) => variant.size_code) : ["STANDARD"]} />
          <label className="block max-w-md text-sm font-medium text-neutral-800">
            Extra sizes in {sizeUnit} (optional)
            <input name="additional_sizes" defaultValue={expandableSizes.join(", ")} placeholder={`e.g. 3.5x2`} className={editorInput} />
          </label>
        </div>
      ) : (
        <input type="hidden" name="sizes" value="STANDARD" />
      )}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-neutral-100 pt-3">
        <label className="inline-flex min-h-10 items-center gap-2 text-sm text-neutral-700">
          <input type="checkbox" name="replace_variants" value="true" className={CHECKBOX} />
          Disable unselected combinations
        </label>
        <button type="submit" disabled={pending} className={editorSecondary}>
          {pending ? <Loader2 className="size-4 animate-spin" /> : <WandSparkles className="size-4" />}
          {pending ? "Generating…" : "Bulk generate combinations"}
        </button>
      </div>
      <ActionFeedback state={state} />
    </form>
  );
}

function AvailabilityOptions() {
  return Object.entries(AVAILABILITY).map(([value, label]) => (
    <option key={value} value={value}>{label}</option>
  ));
}

function ConfigRow({
  variant: v,
  productId,
  profiles,
  selected,
  onSelect,
  onDuplicate,
  onToggleDisable,
  disabling,
}: {
  variant: AdminVariantRowView;
  productId: string;
  profiles: ProfileOption[];
  selected: boolean;
  onSelect: () => void;
  onDuplicate: () => void;
  onToggleDisable: () => void;
  disabling: boolean;
}) {
  const [state, action, pending] = useActionState(saveVariantCostingRowAction, initialState);
  const initialMode: "MANUAL" | "AUTO" =
    v.price_override_ex_gst != null ? "MANUAL" : v.manufacturing_cost != null ? "AUTO" : "MANUAL";

  const [pricingMode, setPricingMode] = useState<"MANUAL" | "AUTO">(initialMode);
  const [costVal, setCostVal] = useState<string>(v.manufacturing_cost != null ? String(v.manufacturing_cost) : "");
  const [manualPriceVal, setManualPriceVal] = useState<string>(
    v.price_override_ex_gst != null
      ? String(v.price_override_ex_gst)
      : v.calculated_selling_price != null
        ? String(v.calculated_selling_price)
        : ""
  );
  const currentProfileId = v.pricing_profile_id ?? v.suggested_profile_id ?? profiles[0]?.id ?? "";
  const [profileId, setProfileId] = useState<string>(currentProfileId);

  const selectedProfile = profiles.find((p) => p.id === profileId);
  const parsedCost = costVal.trim() ? Number(costVal) : null;
  const autoPreview = computeLiveAutoPrice(parsedCost, selectedProfile);
  const displayAuto =
    autoPreview ??
    (v.price_override_ex_gst == null ? v.calculated_selling_price : null);

  return (
    <form
      action={action}
      data-costing-row={v.id}
      aria-label={`Configuration ${v.variant_code}`}
      onSubmit={(event) => submitWithoutReset(event, action)}
      className="rounded-xl border border-neutral-200 bg-white p-3.5 space-y-2.5"
    >
      <input type="hidden" name="product_id" value={productId} />
      <input type="hidden" name="variant_id" value={v.id} />
      <input type="hidden" name="variant_revision" value={v.variant_revision} />
      <input type="hidden" name="pricing_revision" value={v.pricing_revision ?? ""} />
      <input type="hidden" name="pricing_mode" value={pricingMode} />

      <div className="grid grid-cols-1 gap-3 @min-[760px]:grid-cols-[1.2rem_minmax(10rem,1.4fr)_8.5rem_7.5rem_8.5rem_7.5rem_auto] @min-[760px]:items-center">
        <input
          type="checkbox"
          checked={selected}
          onChange={onSelect}
          aria-label={`Select ${v.variant_code}`}
          className={CHECKBOX}
        />

        <div className="min-w-0">
          <p className="text-sm font-semibold text-neutral-900">
            {v.frame_material === "SS" ? "Stainless Steel" : "Mild Steel"} · {v.build_category_label}
          </p>
          <p className="text-xs text-neutral-600">
            {v.surface_label ?? "Standard"}
            {v.size_code !== "STANDARD" ? ` · ${v.size_label}` : ""}
          </p>
          <p className="text-[11px] font-mono text-neutral-400 truncate" title={v.variant_code}>
            {v.variant_code}
          </p>
        </div>

        {/* Pricing Method */}
        <div>
          <span className="block text-[10px] font-bold uppercase tracking-wider text-neutral-500 @min-[760px]:sr-only mb-1">
            Pricing Method
          </span>
          <select
            aria-label="Pricing method"
            value={pricingMode}
            onChange={(e) => setPricingMode(e.target.value as "MANUAL" | "AUTO")}
            className={COMPACT_INPUT}
          >
            <option value="MANUAL">Manual Price</option>
            <option value="AUTO">Auto from Cost</option>
          </select>
        </div>

        {/* Optional Cost */}
        <div>
          <span className="block text-[10px] font-bold uppercase tracking-wider text-neutral-500 @min-[760px]:sr-only mb-1">
            Cost (₹, {pricingMode === "MANUAL" ? "optional" : "required"})
          </span>
          <input
            name="manufacturing_cost"
            type="number"
            min="0"
            max="10000000"
            step="0.01"
            value={costVal}
            onChange={(e) => setCostVal(e.target.value)}
            placeholder={pricingMode === "MANUAL" ? "Optional cost" : "Enter cost ₹"}
            className={COMPACT_INPUT}
          />
        </div>

        {/* Selling Price */}
        <div>
          <span className="block text-[10px] font-bold uppercase tracking-wider text-neutral-500 @min-[760px]:sr-only mb-1">
            Final Price (₹ ex. GST)
          </span>
          {pricingMode === "MANUAL" ? (
            <input
              name="price_override_ex_gst"
              type="number"
              min="1"
              max="10000000"
              step="0.01"
              value={manualPriceVal}
              onChange={(e) => setManualPriceVal(e.target.value)}
              placeholder="Final ₹"
              className={`${COMPACT_INPUT} font-semibold`}
            />
          ) : (
            <div className="px-2 py-1.5 rounded-lg bg-neutral-50 border border-neutral-200 text-sm font-bold text-neutral-900 tabular-nums">
              <input type="hidden" name="price_override_ex_gst" value="" />
              {displayAuto != null ? priceFormat.format(displayAuto) : "Enter cost"}
            </div>
          )}
        </div>

        {/* Status */}
        <div>
          <span className="block text-[10px] font-bold uppercase tracking-wider text-neutral-500 @min-[760px]:sr-only mb-1">
            Status
          </span>
          <select name="status" defaultValue={v.status} className={COMPACT_INPUT}>
            <option value="PUBLISHED">Published</option>
            <option value="DRAFT">Draft</option>
          </select>
        </div>

        {/* Actions */}
        <div className="flex flex-wrap items-center gap-1.5 justify-end">
          <button
            type="submit"
            disabled={pending}
            title="Save this configuration"
            className={`${editorPrimary} min-h-9 px-2.5 text-xs`}
          >
            {pending ? <Loader2 className="size-3.5 animate-spin" /> : <Save className="size-3.5" />}
            Save
          </button>
          <button
            type="button"
            onClick={onDuplicate}
            title="Duplicate configuration"
            className="inline-flex items-center justify-center min-h-9 px-2 rounded-lg border border-neutral-300 bg-white text-neutral-700 hover:bg-neutral-100"
          >
            <Copy className="size-3.5" />
          </button>
          <button
            type="button"
            disabled={disabling}
            onClick={onToggleDisable}
            title="Disable configuration"
            className="inline-flex items-center justify-center min-h-9 px-2 rounded-lg border border-red-200 bg-red-50 text-red-700 hover:bg-red-100 disabled:opacity-40"
          >
            <PowerOff className="size-3.5" />
          </button>
        </div>
      </div>

      {/* Pricing profile & availability (shown cleanly when Auto mode is active, or inside Details) */}
      <details className="border-t border-neutral-100 pt-2" open={pricingMode === "AUTO"}>
        <summary className="cursor-pointer text-xs font-medium text-neutral-600">
          {pricingMode === "AUTO" ? "Pricing profile & availability" : `Availability (${AVAILABILITY[v.availability]}) · Profile`}
        </summary>
        <div className="grid gap-3 pt-2 sm:grid-cols-4">
          <label className="text-xs font-medium text-neutral-700">
            Pricing profile {pricingMode === "MANUAL" && "(optional)"}
            <select
              name="pricing_profile_id"
              value={profileId}
              onChange={(e) => setProfileId(e.target.value)}
              className={editorInput}
            >
              <option value="">None / Default</option>
              {profiles.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                  {p.default_margin_pct != null ? ` (${p.default_margin_pct}%)` : ""}
                </option>
              ))}
            </select>
          </label>
          <label className="text-xs font-medium text-neutral-700">
            Availability
            <select name="availability" defaultValue={v.availability} className={editorInput}>
              <AvailabilityOptions />
            </select>
          </label>
          <label className="text-xs font-medium text-neutral-700">
            Lead time (days)
            <input name="lead_time_days" type="number" min="0" max="365" defaultValue={v.lead_time_days ?? ""} className={editorInput} />
          </label>
          <label className="text-xs font-medium text-neutral-700">
            Min selling price (₹)
            <input name="min_selling_price" type="number" min="0" max="10000000" step="0.01" defaultValue={v.min_selling_price ?? ""} className={editorInput} />
          </label>
        </div>
      </details>

      <ActionFeedback state={state} />
    </form>
  );
}

export default function VariantCostingPanel({
  productId,
  category,
  productType,
  allowedTopCategories,
  variants,
  surfaces,
  profiles,
  primaryMaterial,
  availableMaterials,
  materialTags,
  dimensions,
  defaultDimensionUnit = "ft",
}: {
  productId: string;
  category: string;
  productType: string;
  allowedTopCategories: string[];
  variants: AdminVariantRowView[];
  surfaces: SurfaceOption[];
  profiles: ProfileOption[];
  primaryMaterial: FrameMaterialCode;
  availableMaterials: FrameMaterialCode[];
  materialTags: string[];
  dimensions: string;
  defaultDimensionUnit?: DimensionUnit;
}) {
  const router = useRouter();
  const [bulkState, bulkAction, pending] = useActionState(bulkUpdateVariantsAction, initialState);
  const [batchState, setBatchState] = useState<VariantAdminActionState>({});
  const [batchPending, startBatchTransition] = useTransition();
  const [addPending, startAddTransition] = useTransition();
  const matrixRef = useRef<HTMLDivElement>(null);
  const [showLegacyDefault, setShowLegacyDefault] = useState(false);

  const hasMaterialVariants = useMemo(
    () => variants.some((v) => v.surface_option_id != null),
    [variants]
  );
  const legacyDefaultCount = useMemo(
    () => variants.filter((v) => v.surface_option_id == null).length,
    [variants]
  );
  const visibleVariants = useMemo(
    () =>
      hasMaterialVariants && !showLegacyDefault
        ? variants.filter((v) => v.surface_option_id != null)
        : variants,
    [variants, hasMaterialVariants, showLegacyDefault]
  );

  const propsBaseKey = `${productId}:${category}:${productType}:${allowedTopCategories.join(",")}:${availableMaterials.join(",")}`;
  const [editorCtx, setEditorCtx] = useState<{
    baseKey: string;
    category?: string;
    productType?: string;
    allowedTopCategories?: string[];
    availableMaterials?: FrameMaterialCode[];
  } | null>(null);

  useEffect(() => {
    const handler = (event: Event) => {
      const detail = (
        event as CustomEvent<{
          category?: string;
          productType?: string;
          allowedTopCategories?: string[];
          availableMaterials?: FrameMaterialCode[];
        }>
      ).detail;
      if (!detail) return;
      setEditorCtx({
        baseKey: propsBaseKey,
        category: detail.category,
        productType: detail.productType,
        allowedTopCategories: detail.allowedTopCategories,
        availableMaterials: detail.availableMaterials,
      });
    };
    window.addEventListener("sanra:product-editor-context", handler);
    return () => window.removeEventListener("sanra:product-editor-context", handler);
  }, [propsBaseKey]);

  const activeCtx = editorCtx && editorCtx.baseKey === propsBaseKey ? editorCtx : null;
  const liveCategory = activeCtx?.category ?? category;
  const liveProductType = activeCtx?.productType ?? productType;
  const liveAllowedTopCategories = activeCtx?.allowedTopCategories ?? allowedTopCategories;
  const liveAvailableMaterials =
    activeCtx?.availableMaterials && activeCtx.availableMaterials.length > 0
      ? activeCtx.availableMaterials
      : availableMaterials;

  // Add Configuration form state
  const applicableSurfaces = useMemo(
    () =>
      surfaces.filter((s) =>
        surfaceAppliesToModel(s, liveProductType, liveAllowedTopCategories, liveCategory)
      ),
    [surfaces, liveProductType, liveAllowedTopCategories, liveCategory]
  );
  const isTableOrSet =
    liveProductType === "TABLE" ||
    liveProductType === "CHAIR_TABLE_SET" ||
    liveProductType === "BENCH_DESK" ||
    liveProductType === "CUSTOM";

  const [showAddForm, setShowAddForm] = useState(visibleVariants.length === 0);
  const [newFrame, setNewFrame] = useState<"MS" | "SS">(
    liveAvailableMaterials.includes(primaryMaterial) ? primaryMaterial : liveAvailableMaterials[0] ?? "MS"
  );
  const effectiveNewFrame = liveAvailableMaterials.includes(newFrame)
    ? newFrame
    : liveAvailableMaterials[0] ?? "MS";
  const [newBuild, setNewBuild] = useState<BuildCategoryLevel>("STANDARD");
  const [newSurfaceId, setNewSurfaceId] = useState<string>(applicableSurfaces[0]?.id ?? "");
  const [newSizeCode, setNewSizeCode] = useState<string>(isTableOrSet ? "3x2" : "STANDARD");
  const [newCustomSize, setNewCustomSize] = useState<string>("");
  const [newPricingMode, setNewPricingMode] = useState<"MANUAL" | "AUTO">("MANUAL");
  const [newManualPrice, setNewManualPrice] = useState<string>("");
  const [newCost, setNewCost] = useState<string>("");
  const [newProfileId, setNewProfileId] = useState<string>(profiles[0]?.id ?? "");
  const [addState, setAddState] = useState<VariantAdminActionState>({});

  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const selection = new Set(selectedIds);
  const selected = visibleVariants.filter((variant) => selection.has(variant.id));
  const allSelected = selected.length > 0 && selected.length === visibleVariants.length;

  const newAutoPreview = computeLiveAutoPrice(
    newCost.trim() ? Number(newCost) : null,
    profiles.find((p) => p.id === newProfileId)
  );

  function handleDuplicateIntoForm(v: AdminVariantRowView) {
    setNewFrame(v.frame_material);
    setNewBuild(v.build_level);
    if (v.surface_option_id) setNewSurfaceId(v.surface_option_id);
    if (TABLE_SIZES.includes(v.size_code) || v.size_code === "STANDARD") {
      setNewSizeCode(v.size_code);
      setNewCustomSize("");
    } else {
      setNewSizeCode("CUSTOM_INPUT");
      setNewCustomSize(v.size_code);
    }
    if (v.price_override_ex_gst != null) {
      setNewPricingMode("MANUAL");
      setNewManualPrice(String(v.price_override_ex_gst));
    } else if (v.manufacturing_cost != null) {
      setNewPricingMode("AUTO");
      setNewCost(String(v.manufacturing_cost));
      if (v.pricing_profile_id) setNewProfileId(v.pricing_profile_id);
    } else {
      setNewPricingMode("MANUAL");
      setNewManualPrice(v.calculated_selling_price != null ? String(v.calculated_selling_price) : "");
    }
    setAddState({});
    setShowAddForm(true);
  }

  function handleAddConfiguration() {
    setAddState({});
    const resolvedSize =
      !isTableOrSet
        ? "STANDARD"
        : newSizeCode === "CUSTOM_INPUT"
          ? newCustomSize.trim()
          : newSizeCode;

    startAddTransition(async () => {
      const res = await addSingleConfigurationAction({
        product_id: productId,
        frame_material: effectiveNewFrame,
        build_level: newBuild,
        surface_option_id: applicableSurfaces.length > 0 ? (newSurfaceId || null) : null,
        size_code: resolvedSize || "STANDARD",
        size_unit: defaultDimensionUnit,
        pricing_mode: newPricingMode,
        manufacturing_cost: newCost.trim() ? Number(newCost) : null,
        pricing_profile_id: newProfileId || null,
        manual_selling_price: newManualPrice.trim() ? Number(newManualPrice) : null,
        availability: "MADE_TO_ORDER",
        status: "PUBLISHED",
      });
      setAddState(res);
      if (res.ok) {
        setNewManualPrice("");
        setNewCost("");
        router.refresh();
      }
    });
  }

  function handleDisableConfiguration(variantId: string) {
    startBatchTransition(async () => {
      const res = await toggleConfigurationEnabledAction(productId, variantId, false);
      setBatchState(res);
      if (res.ok) router.refresh();
    });
  }

  function handleSaveAllPrices() {
    const container = matrixRef.current;
    if (!container) return;
    const forms = Array.from(container.querySelectorAll<HTMLFormElement>("form[data-costing-row]"));
    const items = forms.map((form) => {
      const fd = new FormData(form);
      const numOrNull = (val: FormDataEntryValue | null) => {
        const s = typeof val === "string" ? val.trim() : "";
        return s ? Number(s) : null;
      };
      const strOrNull = (val: FormDataEntryValue | null) => {
        const s = typeof val === "string" ? val.trim() : "";
        return s || null;
      };
      const mode = String(fd.get("pricing_mode") ?? "MANUAL") as "MANUAL" | "AUTO";
      return {
        variant_id: String(fd.get("variant_id") ?? ""),
        pricing_mode: mode,
        manufacturing_cost: numOrNull(fd.get("manufacturing_cost")),
        pricing_profile_id: strOrNull(fd.get("pricing_profile_id")),
        price_override_ex_gst: mode === "MANUAL" ? numOrNull(fd.get("price_override_ex_gst")) : null,
        status: (String(fd.get("status") ?? "DRAFT") as "DRAFT" | "PUBLISHED"),
        availability: (String(fd.get("availability") ?? "MADE_TO_ORDER") as VariantAvailability),
        variant_revision: String(fd.get("variant_revision") ?? ""),
        pricing_revision: strOrNull(fd.get("pricing_revision")),
      };
    });

    startBatchTransition(async () => {
      const res = await saveBatchVariantPricesAction(productId, items);
      setBatchState(res);
      if (typeof window !== "undefined") {
        window.dispatchEvent(
          new CustomEvent("sanra:variants-save-result", {
            detail: { ok: Boolean(res.ok), error: res.error, message: res.message },
          })
        );
      }
      if (res.ok) {
        router.refresh();
      }
    });
  }

  return (
    <EditorSection
      id="configurations"
      title="Available configurations and prices"
      description="Add only the material and size configurations you manufacture. Enter a Final Selling Price directly (Manual) or calculate from Manufacturing Cost (Auto)."
    >
      <div ref={matrixRef} className="@container min-w-0 space-y-4">
        {/* Top Action Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => setShowAddForm((v) => !v)}
              className={editorSecondary}
            >
              <Plus className="size-4" />
              {showAddForm ? "Hide Add Configuration" : "Add Configuration"}
            </button>
            {visibleVariants.length > 0 && (
              <label className="inline-flex min-h-10 items-center gap-2 text-sm font-medium text-neutral-700">
                <input
                  type="checkbox"
                  className={CHECKBOX}
                  checked={allSelected}
                  onChange={(event) => setSelectedIds(event.target.checked ? visibleVariants.map(({ id }) => id) : [])}
                />
                Select all ({visibleVariants.length})
              </label>
            )}
            {hasMaterialVariants && legacyDefaultCount > 0 && (
              <label className="inline-flex items-center gap-2 text-xs text-neutral-500 cursor-pointer">
                <input
                  type="checkbox"
                  checked={showLegacyDefault}
                  onChange={(e) => setShowLegacyDefault(e.target.checked)}
                  className={CHECKBOX}
                />
                Legacy Default/STD ({legacyDefaultCount})
              </label>
            )}
          </div>

          {visibleVariants.length > 0 && (
            <button
              id="admin-save-variants-btn"
              type="button"
              disabled={batchPending}
              onClick={handleSaveAllPrices}
              className={editorPrimary}
            >
              {batchPending ? <Loader2 className="size-4 animate-spin" /> : <Save className="size-4" />}
              {batchPending ? "Saving all…" : "Save All Changes"}
            </button>
          )}
        </div>

        <ActionFeedback state={batchState} />

        {/* Inline Add Configuration Box */}
        {showAddForm && (
          <div className="rounded-xl border border-neutral-300 bg-neutral-50 p-4 space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-neutral-800">
              Add Single Configuration
            </h3>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <label className="text-xs font-semibold text-neutral-700">
                Frame Material
                <select value={effectiveNewFrame} onChange={(e) => setNewFrame(e.target.value as "MS" | "SS")} className={editorInput}>
                  {liveAvailableMaterials.includes("MS") && <option value="MS">Mild Steel (MS)</option>}
                  {liveAvailableMaterials.includes("SS") && <option value="SS">Stainless Steel (SS)</option>}
                </select>
              </label>

              <label className="text-xs font-semibold text-neutral-700">
                Build Grade
                <select value={newBuild} onChange={(e) => setNewBuild(e.target.value as BuildCategoryLevel)} className={editorInput}>
                  <option value="STANDARD">Standard</option>
                  <option value="ECONOMY">Economy</option>
                  <option value="HEAVY_DUTY">Heavy Duty</option>
                </select>
              </label>

              {applicableSurfaces.length > 0 && (
                <label className="text-xs font-semibold text-neutral-700">
                  {liveProductType === "CHAIR" ? "Seat Material" : "Tabletop / Surface Material"}
                  <select value={newSurfaceId} onChange={(e) => setNewSurfaceId(e.target.value)} className={editorInput}>
                    {applicableSurfaces.map((s) => (
                      <option key={s.id} value={s.id}>{s.label}</option>
                    ))}
                  </select>
                </label>
              )}

              {isTableOrSet && (
                <label className="text-xs font-semibold text-neutral-700">
                  Size
                  <select value={newSizeCode} onChange={(e) => setNewSizeCode(e.target.value)} className={editorInput}>
                    {TABLE_SIZES.map((sz) => (
                      <option key={sz} value={sz}>{sz.replace("x", " × ")} ft</option>
                    ))}
                    <option value="STANDARD">Standard Size</option>
                    <option value="CUSTOM_INPUT">Enter custom size…</option>
                  </select>
                </label>
              )}

              {isTableOrSet && newSizeCode === "CUSTOM_INPUT" && (
                <label className="text-xs font-semibold text-neutral-700">
                  Custom size ({defaultDimensionUnit})
                  <input
                    type="text"
                    value={newCustomSize}
                    onChange={(e) => setNewCustomSize(e.target.value)}
                    placeholder="e.g. 3.5x2"
                    className={editorInput}
                  />
                </label>
              )}

              <label className="text-xs font-semibold text-neutral-700">
                Pricing Method
                <select value={newPricingMode} onChange={(e) => setNewPricingMode(e.target.value as "MANUAL" | "AUTO")} className={editorInput}>
                  <option value="MANUAL">Manual Final Selling Price</option>
                  <option value="AUTO">Automatic (from Mfg Cost)</option>
                </select>
              </label>

              {newPricingMode === "MANUAL" ? (
                <>
                  <label className="text-xs font-semibold text-neutral-700">
                    Final Selling Price (₹ ex. GST)
                    <input
                      type="number"
                      min="1"
                      step="0.01"
                      value={newManualPrice}
                      onChange={(e) => setNewManualPrice(e.target.value)}
                      placeholder="e.g. 2699"
                      className={editorInput}
                    />
                  </label>
                  <label className="text-xs font-semibold text-neutral-700">
                    Manufacturing Cost (Optional ₹)
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={newCost}
                      onChange={(e) => setNewCost(e.target.value)}
                      placeholder="Optional"
                      className={editorInput}
                    />
                  </label>
                </>
              ) : (
                <>
                  <label className="text-xs font-semibold text-neutral-700">
                    Manufacturing Cost (₹)
                    <input
                      type="number"
                      min="1"
                      step="0.01"
                      value={newCost}
                      onChange={(e) => setNewCost(e.target.value)}
                      placeholder="e.g. 2400"
                      className={editorInput}
                    />
                  </label>
                  <label className="text-xs font-semibold text-neutral-700">
                    Pricing Profile {newAutoPreview != null ? `→ ${priceFormat.format(newAutoPreview)}` : ""}
                    <select value={newProfileId} onChange={(e) => setNewProfileId(e.target.value)} className={editorInput}>
                      {profiles.map((p) => (
                        <option key={p.id} value={p.id}>{p.name}</option>
                      ))}
                    </select>
                  </label>
                </>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
              <ActionFeedback state={addState} />
              <button
                type="button"
                disabled={addPending}
                onClick={handleAddConfiguration}
                className={editorPrimary}
              >
                {addPending ? <Loader2 className="size-4 animate-spin" /> : <Plus className="size-4" />}
                {addPending ? "Adding…" : "Add & Save Configuration"}
              </button>
            </div>
          </div>
        )}

        {/* Bulk selection action bar */}
        {selected.length > 0 && (
          <form action={bulkAction} onSubmit={(event) => submitWithoutReset(event, bulkAction)} className="rounded-xl border border-neutral-200 bg-neutral-50 p-3">
            <input type="hidden" name="product_id" value={productId} />
            {selected.map(({ id }) => <input key={id} type="hidden" name="variant_ids" value={id} />)}
            <p className="mb-2 text-sm font-semibold">Bulk update {selected.length} selected {selected.length === 1 ? "configuration" : "configurations"}</p>
            <div className="grid items-end gap-3 sm:grid-cols-3 @min-[760px]:grid-cols-[1fr_1fr_1fr_auto]">
              <label className={FIELD_LABEL}>
                Pricing profile
                <select name="pricing_profile_id" className={editorInput}>
                  <option value="">Keep current</option>
                  {profiles.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
                </select>
              </label>
              <label className={FIELD_LABEL}>
                Lead time (days)
                <input type="number" name="lead_time_days" min="0" max="365" placeholder="Keep current" className={editorInput} />
              </label>
              <label className={FIELD_LABEL}>
                Availability
                <select name="availability" className={editorInput}><option value="">Keep current</option><AvailabilityOptions /></select>
              </label>
              <button type="submit" disabled={pending} className={editorPrimary}>{pending ? "Saving…" : "Apply"}</button>
            </div>
            <ActionFeedback state={bulkState} />
          </form>
        )}

        {/* Configuration & Price Matrix */}
        {visibleVariants.length > 0 ? (
          <div className="space-y-2.5">
            <div aria-hidden="true" className="hidden items-center gap-3 rounded-lg bg-neutral-100 px-3.5 py-2 text-xs font-semibold text-neutral-700 @min-[760px]:grid @min-[760px]:grid-cols-[1.2rem_minmax(10rem,1.4fr)_8.5rem_7.5rem_8.5rem_7.5rem_auto]">
              <span />
              <span>Configuration</span>
              <span>Method</span>
              <span>Cost (₹)</span>
              <span>Final Price (₹)</span>
              <span>Status</span>
              <span className="text-right">Actions</span>
            </div>
            {visibleVariants.map((variant) => (
              <ConfigRow
                key={variant.id}
                variant={variant}
                productId={productId}
                profiles={profiles}
                selected={selection.has(variant.id)}
                onSelect={() => setSelectedIds((current) =>
                  current.includes(variant.id) ? current.filter((id) => id !== variant.id) : [...current, variant.id]
                )}
                onDuplicate={() => handleDuplicateIntoForm(variant)}
                onToggleDisable={() => handleDisableConfiguration(variant.id)}
                disabling={batchPending}
              />
            ))}
          </div>
        ) : (
          <p className="text-sm text-neutral-600 py-2">
            No active configurations yet. Use <strong>Add Single Configuration</strong> above to add your first configuration and price.
          </p>
        )}

        {/* Advanced Bulk Generator (Collapsed by default) */}
        <details className="rounded-xl border border-neutral-200 bg-neutral-50/70 p-3.5">
          <summary className="cursor-pointer text-xs font-bold uppercase tracking-wider text-neutral-600">
            Advanced: Bulk Generate Multiple Combinations &amp; CSV Import
          </summary>
          <div className="mt-4 space-y-4">
            <div className="flex justify-end">
              <Link href="/admin/cost-import" className={editorSecondary}>
                Import costs from CSV
              </Link>
            </div>
            <VariantGenerator
              {...{
                productId,
                category: liveCategory,
                productType: liveProductType,
                allowedTopCategories: liveAllowedTopCategories,
                primaryMaterial,
                availableMaterials: liveAvailableMaterials,
                materialTags,
                dimensions,
                defaultDimensionUnit,
                variants,
                surfaces,
              }}
            />
          </div>
        </details>
      </div>
    </EditorSection>
  );
}
