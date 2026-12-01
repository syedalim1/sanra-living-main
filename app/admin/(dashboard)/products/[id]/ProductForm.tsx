"use client";

import { startTransition, useActionState, useEffect, useRef, useState, type DragEvent } from "react";
import { AlertTriangle, ImagePlus, Loader2, Plus, Save, X } from "lucide-react";
import { saveProductAction } from "@/app/admin/(dashboard)/products/actions";
import {
  MATERIAL_TAGS,
  PRODUCT_TYPES,
  TOP_CATEGORIES,
} from "@/lib/admin/validation";
import { PRODUCT_CATEGORY_OPTIONS } from "@/lib/catalogCategories";
import {
  DIMENSION_UNITS,
  convertDimension,
  fromFeet,
  getDimensionLabels,
  normalizeDimensionUnits,
  type DimensionKey,
  type DimensionUnit,
  type DimensionUnitsMap,
} from "@/lib/dimensions";
import { formatBytes } from "@/lib/imageCompression";
import { adminImageUrl } from "@/lib/media/paths";
import { PRODUCT_PLACEHOLDER } from "@/lib/admin/product-types";
import type {
  AdminPricingRule,
  AdminProduct,
  AdminActionResult,
} from "@/lib/admin/product-types";

import { EditorSection, editorInput, editorPrimary, editorSecondary } from "./EditorSection";

const initialState: AdminActionResult = {};

const PRODUCT_TYPE_LABELS: Record<string, string> = {
  TABLE: "Table",
  CHAIR: "Chair",
  STAND: "Stand",
  RACK: "Rack",
  SS_UNIT: "SS Unit",
  CHAIR_TABLE_SET: "Chair & Table Combo Set",
  BENCH_DESK: "School / College / Mess Dual Desk",
  COT_BUNK: "Hostel Cot / Bunk Bed",
  TROLLEY: "Utility / Medical / Industrial Trolley",
  CUSTOM: "Custom Product Type",
};
const TOP_CATEGORY_LABELS: Record<string, string> = {
  STONE: "Granite Top",
  WOOD: "Wood Top",
};
const FRAME_MATERIAL_LABELS: Record<"MS" | "SS", string> = {
  MS: "MS – Mild Steel",
  SS: "SS – Stainless Steel",
};
function normalizeWarranty(text: string | null | undefined): string {
  return text ?? "";
}
const ACCEPTED_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];
const MAX_IMAGE_BYTES = 8 * 1024 * 1024;

function ImageDropField({
  name,
  removeName,
  label,
  helper,
  currentUrl,
  requiredWarning,
  onDirty,
}: {
  name: string;
  removeName: string;
  label: string;
  helper: string;
  currentUrl: string | null;
  requiredWarning?: boolean;
  onDirty?: () => void;
}) {
  const [selectedName, setSelectedName] = useState<string | null>(null);
  const [selectedSize, setSelectedSize] = useState<number | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [removeExisting, setRemoveExisting] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const inputRef = useRef<HTMLInputElement>(null);
  const objectUrlRef = useRef<string | null>(null);

  const hasExisting = Boolean(currentUrl && currentUrl !== PRODUCT_PLACEHOLDER);
  const shownUrl = previewUrl ?? (removeExisting ? null : hasExisting ? adminImageUrl(currentUrl) : null);

  useEffect(() => {
    return () => {
      if (objectUrlRef.current) URL.revokeObjectURL(objectUrlRef.current);
    };
  }, []);

  function releaseObjectUrl() {
    if (objectUrlRef.current) {
      URL.revokeObjectURL(objectUrlRef.current);
      objectUrlRef.current = null;
    }
  }

  function applyFile(file: File | undefined) {
    if (!file) return;

    if (!ACCEPTED_IMAGE_TYPES.includes(file.type)) {
      clearSelection();
      setError("Use a JPG, PNG or WEBP image.");
      return;
    }

    if (file.size > MAX_IMAGE_BYTES) {
      clearSelection();
      setError("Images must be 8 MB or smaller.");
      return;
    }

    setError(null);
    setRemoveExisting(false);
    setSelectedName(file.name);
    setSelectedSize(file.size);

    if (inputRef.current) {
      const transfer = new DataTransfer();
      transfer.items.add(file);
      inputRef.current.files = transfer.files;
    }

    releaseObjectUrl();
    const preview = URL.createObjectURL(file);
    objectUrlRef.current = preview;
    setPreviewUrl(preview);
    onDirty?.();
  }

  function clearSelection() {
    releaseObjectUrl();
    setPreviewUrl(null);
    setSelectedName(null);
    setSelectedSize(null);
    setError(null);
    if (inputRef.current) inputRef.current.value = "";
  }

  function handleDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setDragging(false);
    void applyFile(event.dataTransfer.files?.[0]);
  }

  return (
    <div className="min-w-0 space-y-2 rounded-xl border border-neutral-200 bg-white p-3">
      <div className="flex items-baseline justify-between gap-2">
        <p className="text-sm font-semibold text-neutral-800">{label}</p>
        {selectedName ? (
          <span className="text-xs font-medium text-blue-700">Ready to upload</span>
        ) : hasExisting && !removeExisting ? (
          <span className="text-xs font-medium text-emerald-700">Uploaded</span>
        ) : requiredWarning ? (
          <span className="text-xs font-semibold text-amber-700">Missing photo</span>
        ) : null}
      </div>

      <div
        onClick={() => inputRef.current?.click()}
        onDragOver={(event) => {
          event.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={handleDrop}
        className={`relative h-40 rounded-xl border border-dashed overflow-hidden flex items-center justify-center cursor-pointer transition-colors ${
          dragging ? "border-[#111111] bg-neutral-100" : "border-neutral-300 bg-[#F5F5F7]"
        }`}
      >
        {shownUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={shownUrl} alt={label} className="w-full h-full object-contain" />
        ) : (
          <div className="px-4 text-center space-y-1">
            <ImagePlus className="w-6 h-6 text-neutral-400 mx-auto" />
            <p className="text-sm font-semibold text-neutral-600">Add an image</p>
            <p className="text-xs text-neutral-500">JPG, PNG or WEBP · max 8 MB · auto-watermarked</p>
          </div>
        )}

        {previewUrl && (
          <button
            type="button"
            onClick={(event) => {
              event.stopPropagation();
              clearSelection();
            }}
            aria-label="Clear selected image"
            className="absolute top-2 right-2 p-1 rounded-full bg-white/90 border border-neutral-200 text-neutral-600 hover:text-black"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      <input
        ref={inputRef}
        type="file"
        name={name}
        accept="image/jpeg,image/png,image/webp"
        onChange={(event) => void applyFile(event.target.files?.[0])}
        className="hidden"
      />

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={(event) => {
            event.stopPropagation();
            inputRef.current?.click();
          }}
          className="inline-flex items-center gap-1.5 min-h-10 px-3 rounded-lg border border-neutral-300 bg-white text-xs font-semibold text-neutral-700 hover:bg-neutral-100"
        >
          <ImagePlus className="w-3 h-3" />
          {selectedName ? "Change image" : hasExisting ? "Replace image" : "Choose image"}
        </button>

        {selectedName && (
          <span className="text-xs text-neutral-500 truncate max-w-[220px]">
            {selectedName}
            {selectedSize != null ? " · " + formatBytes(selectedSize) : ""}
          </span>
        )}
      </div>

      <p className="text-xs text-neutral-500">{helper}</p>

      {hasExisting && !selectedName && (
        <label className="inline-flex items-center gap-2 text-xs font-semibold text-neutral-600 cursor-pointer">
          <input
            type="checkbox"
            name={removeName}
            checked={removeExisting}
            onChange={(event) => {
              if (event.target.checked && !window.confirm(`Remove the current ${label}? This takes effect when you save.`)) {
                return;
              }
              setRemoveExisting(event.target.checked);
              onDirty?.();
            }}
            className="size-4 accent-black"
          />
          Remove current image on save
        </label>
      )}

      {error && <p className="text-xs font-semibold text-red-700">{error}</p>}
    </div>
  );
}

function GalleryEditor({
  title,
  helper,
  hasProduct,
  editorFlagName,
  keptFieldName,
  removedFieldName,
  multiInputName,
  initialImages,
  onDirty,
}: {
  title: string;
  helper: string;
  hasProduct: boolean;
  editorFlagName: string;
  keptFieldName: string;
  removedFieldName: string;
  multiInputName: string;
  initialImages: string[];
  onDirty: () => void;
}) {
  const [order, setOrder] = useState<string[]>(initialImages);
  const [removed, setRemoved] = useState<string[]>([]);
  const [pendingCount, setPendingCount] = useState(0);

  return (
    <div className="rounded-xl border border-neutral-200 bg-neutral-50/60 p-3 sm:p-4 space-y-3">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <p className="text-sm font-semibold text-neutral-800">{title}</p>
          <p className="text-xs text-neutral-500">{helper}</p>
        </div>
        <span className="text-xs font-medium text-neutral-600">
          {order.length} / 8 saved{pendingCount > 0 ? ` · +${pendingCount} queued` : ""}
        </span>
      </div>

      {hasProduct && (
        <>
          <input type="hidden" name={editorFlagName} value="1" />
          {order.map((url) => (
            <input key={`keep-${url}`} type="hidden" name={keptFieldName} value={url} />
          ))}
          {removed.map((url) => (
            <input key={`rm-${url}`} type="hidden" name={removedFieldName} value={url} />
          ))}
        </>
      )}

      {order.length > 0 && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {order.map((url, idx) => (
            <div key={url} className="rounded-lg border border-neutral-200 bg-white overflow-hidden flex flex-col">
              <div className="aspect-square bg-white">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={adminImageUrl(url) ?? undefined} alt={`${title} ${idx + 1}`} className="w-full h-full object-contain" />
              </div>
              <div className="p-2 flex items-center justify-between gap-1 text-[11px]">
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    disabled={idx === 0}
                    onClick={() => {
                      setOrder((curr) => {
                        const next = [...curr];
                        [next[idx - 1], next[idx]] = [next[idx], next[idx - 1]];
                        return next;
                      });
                      onDirty();
                    }}
                    className="px-1.5 py-0.5 rounded border border-neutral-300 bg-white disabled:opacity-30"
                    title="Move left"
                  >
                    ←
                  </button>
                  <button
                    type="button"
                    disabled={idx === order.length - 1}
                    onClick={() => {
                      setOrder((curr) => {
                        const next = [...curr];
                        [next[idx], next[idx + 1]] = [next[idx + 1], next[idx]];
                        return next;
                      });
                      onDirty();
                    }}
                    className="px-1.5 py-0.5 rounded border border-neutral-300 bg-white disabled:opacity-30"
                    title="Move right"
                  >
                    →
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    if (!window.confirm("Remove this gallery photo? This takes effect when you save.")) return;
                    setOrder((curr) => curr.filter((u) => u !== url));
                    setRemoved((curr) => (curr.includes(url) ? curr : [...curr, url]));
                    onDirty();
                  }}
                  className="px-2 py-0.5 rounded border border-red-200 text-red-700 hover:bg-red-50 font-semibold"
                >
                  Remove
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <label className="block min-w-0 text-xs font-semibold text-neutral-700">
        Add photos (up to 8 images, auto-watermarked)
        <input
          type="file"
          name={multiInputName}
          multiple
          accept="image/jpeg,image/png,image/webp"
          onChange={(e) => {
            setPendingCount(e.target.files?.length ?? 0);
            onDirty();
          }}
          className="mt-1 block w-full text-sm file:mr-2 file:rounded-lg file:border-0 file:bg-neutral-900 file:px-3 file:py-2 file:text-white"
        />
      </label>
    </div>
  );
}

const CATEGORY_PRODUCT_TYPE: Record<string, string> = {
  "SS & MS Chairs": "CHAIR",
  "SS & MS Tables": "TABLE",
  "SS & MS Chair & Table Sets": "CHAIR_TABLE_SET",
};

const TOP_CATEGORY_PRODUCT_TYPES = new Set(["TABLE", "CHAIR_TABLE_SET", "BENCH_DESK"]);
const LEGACY_PRICES = [
  ["direct_price", "Direct price (₹)"],
  ["granite_top_price", "Granite top price (₹)"],
  ["wood_top_price", "Wood top price (₹)"],
] as const;

function initialDimInput(feet: number | null | undefined, unit: DimensionUnit): string {
  if (feet == null || feet <= 0) return "";
  return String(fromFeet(feet, unit));
}

export default function ProductForm({
  product,
  pricing,
}: {
  product: AdminProduct | null;
  pricing: AdminPricingRule | null;
}) {
  const initialCategory = product?.category ?? PRODUCT_CATEGORY_OPTIONS[0].value;
  const initialType = product?.product_type ?? CATEGORY_PRODUCT_TYPE[initialCategory] ?? "CHAIR";
  const initialDefaultMaterial: "MS" | "SS" = product?.frame_material === "SS" ? "SS" : "MS";
  const initialAvailableMaterials: Array<"MS" | "SS"> =
    product?.available_frame_materials && product.available_frame_materials.length > 0
      ? product.available_frame_materials
      : [initialDefaultMaterial];
  const initialUnits = normalizeDimensionUnits(product?.dimension_units);

  const [state, formAction, pending] = useActionState(
    async (prev: AdminActionResult, formData: FormData) => {
      const result = await saveProductAction(prev, formData);
      if (result.ok) {
        setIsDirty(false);
      }
      return result;
    },
    initialState
  );
  const [category, setCategory] = useState(initialCategory);
  const [productType, setProductType] = useState(initialType);
  const [availableMaterials, setAvailableMaterials] = useState<Array<"MS" | "SS">>(initialAvailableMaterials);
  const [frameMaterial, setFrameMaterial] = useState<"MS" | "SS">(
    initialAvailableMaterials.includes(initialDefaultMaterial) ? initialDefaultMaterial : initialAvailableMaterials[0]
  );
  const [sku, setSku] = useState(product?.sku ?? "");
  const [name, setName] = useState(product?.name ?? "");
  const [materialTags, setMaterialTags] = useState(
    product?.material_tags ?? [...initialAvailableMaterials]
  );
  const [warranty, setWarranty] = useState(normalizeWarranty(product?.warranty_text));
  const [warrantyYears, setWarrantyYears] = useState<string>(
    product?.warranty_years != null ? String(product.warranty_years) : ""
  );
  const [dimUnits, setDimUnits] = useState<DimensionUnitsMap>(initialUnits);
  const [dimValues, setDimValues] = useState<Record<DimensionKey, string>>({
    length: initialDimInput(product?.base_length_ft, initialUnits.length),
    width: initialDimInput(product?.base_width_ft, initialUnits.width),
    height: initialDimInput(product?.base_height_ft, initialUnits.height),
  });
  const [editLegacy, setEditLegacy] = useState(false);
  const [isDirty, setIsDirty] = useState(false);

  const msEnabled = availableMaterials.includes("MS");
  const ssEnabled = availableMaterials.includes("SS");
  const showTopCategories = TOP_CATEGORY_PRODUCT_TYPES.has(productType);
  const initialTopCategories = product?.allowed_top_categories.map((value) => value === "GRANITE" ? "STONE" : value) ?? TOP_CATEGORIES;
  const combo = pricing?.combo_config ?? {};
  const isCombo = productType === "CHAIR_TABLE_SET" || productType === "BENCH_DESK";
  const dimLabels = getDimensionLabels(productType);

  useEffect(() => {
    if (!isDirty) return;
    const handler = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [isDirty]);

  function toggleAvailableMaterial(mat: "MS" | "SS", checked: boolean) {
    let next: Array<"MS" | "SS">;
    if (checked) {
      next = [...new Set([...availableMaterials, mat])];
    } else {
      if (availableMaterials.length <= 1) return; // Must keep at least one
      next = availableMaterials.filter((m) => m !== mat);
    }
    setAvailableMaterials(next);
    if (!next.includes(frameMaterial)) {
      setFrameMaterial(next[0]);
    }
    setMaterialTags((current) => {
      const nonFrame = current.filter((tag) => tag !== "MS" && tag !== "SS");
      return [...new Set([...next, ...nonFrame])];
    });
    setIsDirty(true);
  }

  function handleUnitChange(key: DimensionKey, nextUnit: DimensionUnit) {
    const prevUnit = dimUnits[key];
    if (prevUnit === nextUnit) return;
    const raw = dimValues[key].trim();
    const num = Number(raw);
    if (raw !== "" && Number.isFinite(num) && num > 0) {
      const converted = convertDimension(num, prevUnit, nextUnit);
      setDimValues((curr) => ({ ...curr, [key]: String(converted) }));
    }
    setDimUnits((curr) => ({ ...curr, [key]: nextUnit }));
    setIsDirty(true);
  }

  function generateSku() {
    const base = name.toUpperCase().replace(/[^A-Z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 32).replace(/-$/, "");
    const suffix = Math.floor(Math.random() * 900 + 100);
    setSku(`SANRA-${base || productType}-${suffix}`);
    setIsDirty(true);
  }

  const missingMsPhoto = msEnabled && (!product?.ms_main_image_url || product.ms_main_image_url === PRODUCT_PLACEHOLDER);
  const missingSsPhoto = ssEnabled && (!product?.ss_main_image_url || product.ss_main_image_url === PRODUCT_PLACEHOLDER);

  return (
    <form
      action={formAction}
      onChange={() => setIsDirty(true)}
      onSubmit={(event) => {
        event.preventDefault();
        const { submitter } = event.nativeEvent as SubmitEvent;
        const data = new FormData(event.currentTarget, submitter);
        startTransition(() => formAction(data));
      }}
      className="space-y-4"
    >
      <input type="hidden" name="id" value={product?.id ?? ""} />
      {(product?.use_cases ?? []).map((useCase) => (
        <input key={useCase} type="hidden" name="use_cases" value={useCase} />
      ))}

      <EditorSection id="information" title="Product information">
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block text-sm font-semibold">
            Product name
            <input name="name" value={name} onChange={(event) => setName(event.target.value)} required minLength={2} maxLength={160} className={editorInput} />
          </label>
          <div>
            <label htmlFor="product-sku" className="text-sm font-semibold">Model number (SKU)</label>
            <div className="flex items-end gap-2">
              <input id="product-sku" name="sku" value={sku} onChange={(event) => setSku(event.target.value.toUpperCase())} readOnly={Boolean(product)} required pattern="[A-Z0-9]+(-[A-Z0-9]+)+" maxLength={50} placeholder="SANRA-CF-42" className={editorInput} />
              {!product && <button type="button" onClick={generateSku} className={editorSecondary}>Generate</button>}
            </div>
          </div>
          <label className="block text-sm font-semibold">
            Category
            <select name="category" value={category} onChange={(event) => {
              setCategory(event.target.value);
              const nextType = CATEGORY_PRODUCT_TYPE[event.target.value];
              if (nextType) setProductType(nextType);
            }} className={editorInput}>
              {product && !PRODUCT_CATEGORY_OPTIONS.some((option) => option.value === product.category) && <option>{product.category}</option>}
              {PRODUCT_CATEGORY_OPTIONS.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
            </select>
          </label>
          <label className="block text-sm font-semibold">
            Product type
            <select name="product_type" value={productType} onChange={(event) => setProductType(event.target.value)} className={editorInput}>
              {!PRODUCT_TYPES.some((type) => type === initialType) && <option>{initialType}</option>}
              {PRODUCT_TYPES.map((type) => <option key={type} value={type}>{PRODUCT_TYPE_LABELS[type]}</option>)}
            </select>
          </label>
          <label className="block text-sm font-semibold sm:col-span-2">
            Catalog description
            <textarea name="short_description" rows={3} maxLength={2000} defaultValue={product?.short_description ?? ""} className={editorInput} />
          </label>
        </div>
      </EditorSection>

      <EditorSection id="photos" title="Material-specific product photos" description="Uploaded catalog photos receive an automatic SANRA LIVING watermark. Never duplicate an image across materials.">
        {product?.image_review_required && (
          <div className="mb-4 flex items-start gap-2.5 rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
            <AlertTriangle className="size-4 shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold">Legacy image review required</p>
              <p className="text-xs mt-0.5">
                This product supports both MS and SS and previously had a single shared photo. Upload the dedicated MS and SS main photos below to clear this warning.
              </p>
            </div>
          </div>
        )}

        {(missingMsPhoto || missingSsPhoto) && (
          <div className="mb-4 flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50/70 p-3 text-xs text-amber-900">
            <AlertTriangle className="size-4 shrink-0 mt-0.5" />
            <p>
              Missing main photo for:{" "}
              <strong>
                {[missingMsPhoto ? "MS (Mild Steel)" : null, missingSsPhoto ? "SS (Stainless Steel)" : null]
                  .filter(Boolean)
                  .join(" and ")}
              </strong>
              . Upload before publishing.
            </p>
          </div>
        )}

        <div className={`grid gap-4 ${msEnabled && ssEnabled ? "grid-cols-1 sm:grid-cols-2" : "grid-cols-1"}`}>
          {msEnabled && (
            <ImageDropField
              key={`ms-${product?.ms_main_image_url ?? "none"}`}
              name="ms_main_image"
              removeName="remove_ms_main_image"
              label="MS – Mild Steel Main Photo"
              helper="Shown when Mild Steel is selected on the storefront and catalog."
              currentUrl={product?.ms_main_image_url ?? null}
              requiredWarning={missingMsPhoto}
              onDirty={() => setIsDirty(true)}
            />
          )}
          {ssEnabled && (
            <ImageDropField
              key={`ss-${product?.ss_main_image_url ?? "none"}`}
              name="ss_main_image"
              removeName="remove_ss_main_image"
              label="SS – Stainless Steel Main Photo"
              helper="Shown when Stainless Steel is selected on the storefront and catalog."
              currentUrl={product?.ss_main_image_url ?? null}
              requiredWarning={missingSsPhoto}
              onDirty={() => setIsDirty(true)}
            />
          )}
        </div>

        <details
          className="mt-4 rounded-xl border border-neutral-200 p-3 sm:p-4 space-y-4"
          open={Boolean(
            (product?.ms_gallery_images?.length ?? 0) > 0 ||
            (product?.ss_gallery_images?.length ?? 0) > 0 ||
            (product?.gallery_images?.length ?? 0) > 0
          )}
        >
          <summary className="cursor-pointer text-sm font-semibold">
            Material galleries, common gallery &amp; surface photos
          </summary>

          <div className="mt-4 space-y-4">
            {showTopCategories && (
              <div className="grid gap-4 sm:grid-cols-2">
                <ImageDropField key={product?.top_category_images?.STONE ?? "stone"} name="top_stone_image" removeName="remove_top_stone_image" label="Granite top" helper="Shown when a granite top is selected." currentUrl={product?.top_category_images?.STONE ?? null} onDirty={() => setIsDirty(true)} />
                <ImageDropField key={product?.top_category_images?.WOOD ?? "wood"} name="top_wood_image" removeName="remove_top_wood_image" label="Wood top" helper="Shown when a wood top is selected." currentUrl={product?.top_category_images?.WOOD ?? null} onDirty={() => setIsDirty(true)} />
              </div>
            )}

            {msEnabled && (
              <GalleryEditor
                title="MS Gallery (Mild Steel)"
                helper="Displayed only when Mild Steel is selected."
                hasProduct={Boolean(product)}
                editorFlagName="has_ms_gallery_editor"
                keptFieldName="kept_ms_gallery_images"
                removedFieldName="removed_ms_gallery_images"
                multiInputName="ms_gallery_images_multi"
                initialImages={product?.ms_gallery_images ?? []}
                onDirty={() => setIsDirty(true)}
              />
            )}

            {ssEnabled && (
              <GalleryEditor
                title="SS Gallery (Stainless Steel)"
                helper="Displayed only when Stainless Steel is selected."
                hasProduct={Boolean(product)}
                editorFlagName="has_ss_gallery_editor"
                keptFieldName="kept_ss_gallery_images"
                removedFieldName="removed_ss_gallery_images"
                multiInputName="ss_gallery_images_multi"
                initialImages={product?.ss_gallery_images ?? []}
                onDirty={() => setIsDirty(true)}
              />
            )}

            <GalleryEditor
              title="Common Gallery (Optional)"
              helper="Shared lifestyle or detail photos shown for both MS and SS."
              hasProduct={Boolean(product)}
              editorFlagName="has_gallery_editor"
              keptFieldName="kept_gallery_images"
              removedFieldName="removed_gallery_images"
              multiInputName="gallery_images_multi"
              initialImages={product?.gallery_images ?? []}
              onDirty={() => setIsDirty(true)}
            />
          </div>
        </details>
      </EditorSection>

      <EditorSection id="dimensions" title="Dimensions and materials" description="Leave dimension fields empty if not applicable. Changing units converts values automatically.">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4">
          {([
            ["length", "base_length_value", "length_unit"],
            ["width", "base_width_value", "width_unit"],
            ["height", "base_height_value", "height_unit"],
          ] as const).map(([key, valueName, unitName]) => (
            <div key={key} className="min-w-0">
              <label htmlFor={`dim-${key}`} className="block text-sm font-semibold text-neutral-800">
                {dimLabels[key]} <span className="font-normal text-neutral-500">(optional)</span>
              </label>
              <div className="mt-1 flex gap-1.5">
                <input
                  id={`dim-${key}`}
                  name={valueName}
                  type="number"
                  step="any"
                  min="0.01"
                  value={dimValues[key]}
                  onChange={(e) => {
                    setDimValues((curr) => ({ ...curr, [key]: e.target.value }));
                    setIsDirty(true);
                  }}
                  placeholder="Optional"
                  className={`${editorInput} mt-0 flex-1 min-w-0`}
                />
                <select
                  name={unitName}
                  aria-label={`${dimLabels[key]} unit`}
                  value={dimUnits[key]}
                  onChange={(e) => handleUnitChange(key, e.target.value as DimensionUnit)}
                  className={`${editorInput} mt-0 w-20 shrink-0`}
                >
                  {DIMENSION_UNITS.map((u) => (
                    <option key={u.value} value={u.value}>{u.label}</option>
                  ))}
                </select>
              </div>
            </div>
          ))}
        </div>

        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          <fieldset className="min-w-0">
            <legend className="mb-1.5 text-sm font-semibold">Available frame materials</legend>
            <div className="flex flex-wrap gap-2">
              {(["MS", "SS"] as const).map((mat) => {
                const checked = availableMaterials.includes(mat);
                return (
                  <label key={mat} className="inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-lg border border-neutral-200 px-3 text-sm has-checked:border-neutral-900 has-checked:bg-neutral-50">
                    <input
                      type="checkbox"
                      name="available_frame_materials"
                      value={mat}
                      checked={checked}
                      onChange={(e) => toggleAvailableMaterial(mat, e.target.checked)}
                      className="size-4 accent-black"
                    />
                    {FRAME_MATERIAL_LABELS[mat]}
                  </label>
                );
              })}
            </div>
            <p className="mt-1 text-xs text-neutral-500">Select MS only, SS only, or both. Syncs with catalog tags and variant generation.</p>
          </fieldset>

          {availableMaterials.length > 1 ? (
            <label className="text-sm font-semibold">
              Default frame material
              <select
                name="frame_material"
                value={frameMaterial}
                onChange={(event) => {
                  setFrameMaterial(event.target.value === "SS" ? "SS" : "MS");
                  setIsDirty(true);
                }}
                className={editorInput}
              >
                {availableMaterials.map((mat) => (
                  <option key={mat} value={mat}>{FRAME_MATERIAL_LABELS[mat]}</option>
                ))}
              </select>
            </label>
          ) : (
            <input type="hidden" name="frame_material" value={availableMaterials[0]} />
          )}

          <label className="text-sm font-semibold">
            Warranty badge label
            <input name="warranty_text" value={warranty} onChange={(event) => setWarranty(event.target.value)} required minLength={2} maxLength={240} placeholder="e.g. 5-Yr Structural Weld Warranty" className={editorInput} />
          </label>
          <label className="text-sm font-semibold">
            Warranty period (years)
            <input name="warranty_years" type="number" min={0} max={50} step={1} value={warrantyYears} onChange={(event) => setWarrantyYears(event.target.value)} placeholder="e.g. 5 or 10" className={editorInput} />
          </label>
          <label className="text-sm font-semibold sm:col-span-2">
            Warranty certificate terms (product-specific)
            <textarea name="warranty_terms" rows={2} maxLength={800} defaultValue={product?.warranty_terms ?? ""} placeholder="Optional custom warranty terms printed on the digital warranty certificate for orders containing this product." className={editorInput} />
          </label>
          <fieldset className="min-w-0">
            <legend className="mb-1 text-sm font-semibold">Catalog material tags</legend>
            <div className="flex flex-wrap gap-2">
              {[...new Set([...MATERIAL_TAGS, ...materialTags])].map((tag) => {
                const isFrameTag = tag === "MS" || tag === "SS";
                return (
                  <label key={tag} className="inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-lg border border-neutral-200 px-3 text-sm">
                    <input
                      type="checkbox"
                      name="material_tags"
                      value={tag}
                      checked={materialTags.includes(tag)}
                      disabled={isFrameTag}
                      onChange={(event) => setMaterialTags((current) => event.target.checked ? [...current, tag] : current.filter((value) => value !== tag))}
                      className="size-4 accent-black disabled:opacity-60"
                    />
                    {tag}
                  </label>
                );
              })}
            </div>
          </fieldset>
          {showTopCategories && (
            <fieldset>
              <legend className="mb-1 text-sm font-semibold">Available tabletops</legend>
              <div className="flex flex-wrap gap-2">
                {TOP_CATEGORIES.map((value) => (
                  <label key={value} className="inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-lg border border-neutral-200 px-3 text-sm">
                    <input type="checkbox" name="allowed_top_categories" value={value} defaultChecked={initialTopCategories.includes(value)} className="size-4 accent-black" />
                    {TOP_CATEGORY_LABELS[value]}
                  </label>
                ))}
              </div>
            </fieldset>
          )}
        </div>
        <label className="mt-4 inline-flex min-h-10 items-center gap-2 text-sm font-medium">
          <input name="is_knockdown_available" type="checkbox" defaultChecked={product?.is_knockdown_available ?? false} className="size-4 accent-black" />
          Offer flat-pack
        </label>
        {isCombo && (
          <div className="mt-4 grid gap-4 border-t border-neutral-100 pt-4 sm:grid-cols-3">
            <label className="text-sm font-semibold">
              Set configuration
              <input name="set_configuration" maxLength={160} defaultValue={String(combo.set_configuration ?? "")} placeholder="1 table + 4 chairs" className={editorInput} />
            </label>
            <label className="text-sm font-semibold">
              Seating type
              <input name="seating_type" maxLength={160} defaultValue={String(combo.seating_type ?? "")} className={editorInput} />
            </label>
            <label className="text-sm font-semibold">
              Chair quantity
              <input name="chair_quantity" type="number" min="0" max="1000" defaultValue={Number(combo.chair_quantity ?? 0)} className={editorInput} />
            </label>
          </div>
        )}
      </EditorSection>

      <details className="rounded-2xl border border-neutral-200 bg-white px-4 py-3 sm:px-5">
        <summary className="cursor-pointer py-1 text-sm font-semibold">Advanced product settings</summary>
        <div className="mt-3 grid gap-4 sm:grid-cols-2">
          <label className="text-sm font-semibold">
            Catalog sort order
            <input name="sort_order" type="number" min="0" max="100000" defaultValue={product?.sort_order ?? 100} className={editorInput} />
          </label>
        </div>
        {product && pricing && (
          <div className="mt-4 space-y-3 border-t border-neutral-100 pt-4">
            <label className="flex items-center gap-2 text-sm font-semibold">
              <input type="checkbox" name="edit_legacy_prices" checked={editLegacy} onChange={(event) => setEditLegacy(event.target.checked)} className="size-4 accent-black" />
              Edit legacy prices and specifications
            </label>
            <div className="grid gap-3 sm:grid-cols-3">
              {LEGACY_PRICES.map(([field, label]) => (
                <label key={field} className="text-sm">
                  {label}
                  <input name={field} disabled={!editLegacy} type="number" min="0" max="100000000" step="0.01" placeholder={pricing[field]?.toString() ?? "Unset"} className={editorInput} />
                </label>
              ))}
            </div>
            <label className="block text-sm">
              Internal pipe specification
              <input name="pipe_spec" maxLength={160} disabled={!editLegacy} placeholder={pricing.pipe_spec ?? "Unset"} className={editorInput} />
            </label>
            {editLegacy && <p className="text-xs text-neutral-600">Leave a field blank to keep its current value.</p>}
          </div>
        )}
      </details>

      <div className="flex flex-col items-stretch gap-2 rounded-2xl border border-neutral-200 bg-white p-3 sm:flex-row sm:items-center sm:justify-between">
        <div aria-live="polite" className={`px-1 text-sm ${state.error ? "text-red-700 font-medium" : state.ok ? "text-emerald-700 font-medium" : "text-neutral-600"}`}>
          {state.error
            ?? (state.ok && !isDirty ? "Product details saved." : null)
            ?? (isDirty ? "You have unsaved changes." : product ? "Save details before generating variants or publishing." : "Save a draft to unlock variants, costing, and SEO.")}
        </div>
        <div className="flex flex-wrap justify-end gap-2">
          {!product && (
            <button type="submit" name="after_save" value="new" disabled={pending} className={editorSecondary}>
              <Plus className="size-4" /> Save and add another
            </button>
          )}
          <button type="submit" disabled={pending} className={editorPrimary}>
            {pending ? <Loader2 className="size-4 animate-spin" /> : <Save className="size-4" />}
            {pending ? "Saving & uploading…" : product ? "Save details" : "Create draft"}
          </button>
        </div>
      </div>
    </form>
  );
}
