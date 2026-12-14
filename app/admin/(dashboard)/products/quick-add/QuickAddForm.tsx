"use client";

import { useMemo, useRef, useState, useTransition, type DragEvent } from "react";
import { ImagePlus, Loader2, Save, Send, X } from "lucide-react";
import { PRODUCT_CATEGORY_OPTIONS } from "@/lib/catalogCategories";
import { uploadProductImageImmediate, type UploadKind } from "@/lib/admin/clientImageUpload";
import { adminImageUrl } from "@/lib/media/paths";
import { quickCreateProductAction } from "./actions";

export interface QuickAddSurfaceOption {
  id: string;
  code: string;
  label: string;
  applicable_product_types: string[];
}

export interface QuickAddPricingProfile {
  id: string;
  name: string;
  default_margin_pct: number | null;
}

const CATEGORY_TO_TYPE: Record<string, "CHAIR" | "TABLE" | "CHAIR_TABLE_SET"> = {
  "SS & MS Chairs": "CHAIR",
  "SS & MS Tables": "TABLE",
  "SS & MS Chair & Table Sets": "CHAIR_TABLE_SET",
};

const CATEGORY_PREFIX: Record<string, string> = {
  "SS & MS Chairs": "SANRA-CH",
  "SS & MS Tables": "SANRA-TB",
  "SS & MS Chair & Table Sets": "SANRA-DS",
};

const TABLE_SIZES = [
  { code: "STANDARD", label: "Standard Size" },
  { code: "2x2", label: "2 × 2 ft" },
  { code: "3x2", label: "3 × 2 ft" },
  { code: "4x2", label: "4 × 2 ft" },
  { code: "4x3", label: "4 × 3 ft" },
  { code: "6x3", label: "6 × 3 ft" },
];

function QuickImageBox({
  label,
  sku,
  kind,
  value,
  onChange,
}: {
  label: string;
  sku: string;
  kind: UploadKind;
  value: string | null;
  onChange: (url: string | null) => void;
}) {
  const [uploading, setUploading] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  async function handleFile(file: File | undefined) {
    if (!file) return;
    setError(null);
    setUploading(true);
    try {
      const result = await uploadProductImageImmediate({
        sku: sku || "NEW-PRODUCT",
        kind,
        file,
      });
      onChange(result.url);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed.");
    } finally {
      setUploading(false);
    }
  }

  return (
    <div className="space-y-1.5">
      <span className="block text-xs font-semibold text-neutral-700">{label}</span>
      <div
        onDragOver={(e: DragEvent) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e: DragEvent) => {
          e.preventDefault();
          setDragging(false);
          void handleFile(e.dataTransfer.files?.[0]);
        }}
        onClick={() => inputRef.current?.click()}
        className={`relative flex items-center justify-center rounded-xl border-2 border-dashed p-4 min-h-[140px] cursor-pointer transition-colors ${
          dragging ? "border-neutral-900 bg-neutral-100" : "border-neutral-300 bg-neutral-50 hover:border-neutral-500"
        }`}
      >
        <input
          ref={inputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          className="hidden"
          onChange={(e) => void handleFile(e.target.files?.[0])}
        />
        {uploading ? (
          <div className="flex items-center gap-2 text-xs text-neutral-600">
            <Loader2 className="w-4 h-4 animate-spin" />
            Uploading &amp; optimizing…
          </div>
        ) : value ? (
          <div className="relative w-full h-32 flex items-center justify-center">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={adminImageUrl(value) ?? value}
              alt={label}
              className="max-h-32 max-w-full object-contain rounded"
            />
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onChange(null);
              }}
              aria-label={`Remove ${label}`}
              className="absolute top-0 right-0 p-1 rounded-full bg-white border border-neutral-300 text-neutral-700 hover:text-black"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        ) : (
          <div className="text-center space-y-1">
            <ImagePlus className="w-6 h-6 text-neutral-400 mx-auto" />
            <p className="text-xs font-medium text-neutral-600">
              Drag &amp; drop or click to upload
            </p>
            <p className="text-[11px] text-neutral-400">JPG, PNG or WebP (max 8 MB)</p>
          </div>
        )}
      </div>
      {error && <p className="text-xs text-red-600">{error}</p>}
    </div>
  );
}

export default function QuickAddForm({
  surfaces,
  profiles,
  existingSkus,
}: {
  surfaces: QuickAddSurfaceOption[];
  profiles: QuickAddPricingProfile[];
  existingSkus: string[];
}) {
  const defaultCategory = PRODUCT_CATEGORY_OPTIONS[0].value;
  const suggestSku = (cat: string) => {
    const prefix = CATEGORY_PREFIX[cat] ?? "SANRA-PD";
    let num = 1;
    while (existingSkus.includes(`${prefix}-${String(num).padStart(3, "0")}`)) {
      num += 1;
    }
    return `${prefix}-${String(num).padStart(3, "0")}`;
  };

  const [name, setName] = useState("");
  const [category, setCategory] = useState<string>(defaultCategory);
  const [sku, setSku] = useState<string>(() => suggestSku(defaultCategory));
  const [skuEdited, setSkuEdited] = useState(false);

  const [frameMaterials, setFrameMaterials] = useState<Array<"MS" | "SS">>(["MS"]);
  const [msImage, setMsImage] = useState<string | null>(null);
  const [ssImage, setSsImage] = useState<string | null>(null);

  const productType = CATEGORY_TO_TYPE[category] ?? "CHAIR";

  const applicableSurfaces = useMemo(
    () =>
      surfaces.filter(
        (s) =>
          s.applicable_product_types.length === 0 ||
          s.applicable_product_types.includes(productType)
      ),
    [surfaces, productType]
  );

  const [selectedSurfaceIds, setSelectedSurfaceIds] = useState<string[]>([]);
  const [selectedSizes, setSelectedSizes] = useState<string[]>(["STANDARD"]);

  const [selectedProfileId, setSelectedProfileId] = useState<string>(
    profiles[0]?.id ?? ""
  );
  const [moqQty, setMoqQty] = useState<string>("1");
  const [availability, setAvailability] = useState<"IN_STOCK" | "MADE_TO_ORDER">(
    "MADE_TO_ORDER"
  );

  // Keyed by `${mat}|${surfaceId || "STD"}|${sizeCode}`
  const [costs, setCosts] = useState<Record<string, string>>({});
  const [overrides, setOverrides] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const selectedProfile = profiles.find((p) => p.id === selectedProfileId);
  const marginPct = Number(selectedProfile?.default_margin_pct ?? 30);

  const combinations = useMemo(() => {
    const surfList =
      applicableSurfaces.length > 0
        ? applicableSurfaces.filter((s) => selectedSurfaceIds.includes(s.id))
        : [{ id: "", code: "STD", label: "Standard" }];
    if (surfList.length === 0) return [];
    const sizeList =
      productType === "CHAIR"
        ? [{ code: "STANDARD", label: "Standard Size" }]
        : selectedSizes.map(
            (code) => TABLE_SIZES.find((s) => s.code === code) ?? { code, label: code }
          );

    const list: Array<{
      key: string;
      frame_material: "MS" | "SS";
      surface_id: string | null;
      surface_code: string;
      surface_label: string;
      size_code: string;
      size_label: string;
    }> = [];

    for (const mat of frameMaterials) {
      for (const surf of surfList) {
        for (const sz of sizeList) {
          list.push({
            key: `${mat}|${surf.id || "STD"}|${sz.code}`,
            frame_material: mat,
            surface_id: surf.id || null,
            surface_code: surf.code,
            surface_label: surf.label,
            size_code: sz.code,
            size_label: sz.label,
          });
        }
      }
    }
    return list;
  }, [frameMaterials, selectedSurfaceIds, applicableSurfaces, productType, selectedSizes]);

  function toggleMaterial(mat: "MS" | "SS") {
    setFrameMaterials((prev) =>
      prev.includes(mat) ? (prev.length > 1 ? prev.filter((m) => m !== mat) : prev) : [...prev, mat]
    );
  }

  function toggleSurface(id: string) {
    setSelectedSurfaceIds((prev) =>
      prev.includes(id) ? prev.filter((s) => s !== id) : [...prev, id]
    );
  }

  function toggleSize(code: string) {
    setSelectedSizes((prev) =>
      prev.includes(code)
        ? prev.length > 1
          ? prev.filter((s) => s !== code)
          : prev
        : [...prev, code]
    );
  }

  function handleSubmit(publish: boolean) {
    setError(null);
    if (applicableSurfaces.length > 0 && combinations.length === 0) {
      setError("Select at least one seat or tabletop material before saving.");
      return;
    }
    const rows = combinations.map((c) => {
      const rawCost = costs[c.key]?.trim();
      const rawOver = overrides[c.key]?.trim();
      return {
        frame_material: c.frame_material,
        surface_id: c.surface_id,
        surface_code: c.surface_code,
        size_code: c.size_code,
        size_label: c.size_label,
        manufacturing_cost: rawCost ? Number(rawCost) : null,
        price_override_ex_gst: rawOver ? Number(rawOver) : null,
      };
    });

    startTransition(async () => {
      const res = await quickCreateProductAction({
        name,
        category,
        product_type: productType,
        sku,
        frame_materials: frameMaterials,
        ms_main_image_url: frameMaterials.includes("MS") ? msImage : null,
        ss_main_image_url: frameMaterials.includes("SS") ? ssImage : null,
        additional_images: [],
        pricing_profile_id: selectedProfileId || null,
        moq_qty: moqQty.trim() ? Number(moqQty) : 1,
        availability,
        publish,
        rows,
      });
      if (res && !res.ok) {
        setError(res.error ?? "Unable to save product.");
      }
    });
  }

  return (
    <div className="space-y-6 max-w-4xl">
      {error && (
        <div role="alert" className="p-4 rounded-xl border border-red-200 bg-red-50 text-sm text-red-800 font-medium">
          {error}
        </div>
      )}

      {/* Section A — Basic Information */}
      <section className="rounded-xl border border-neutral-200 bg-white p-5 space-y-4">
        <h2 className="text-sm font-bold uppercase tracking-wider text-neutral-900">
          Section A — Basic Information
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="sm:col-span-2">
            <label htmlFor="qa-name" className="block text-xs font-semibold text-neutral-700 mb-1">
              Product Name
            </label>
            <input
              id="qa-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Round Steel Stool with Wooden Seat"
              className="w-full px-3 py-2 rounded-lg border border-neutral-300 text-sm"
            />
          </div>
          <div>
            <label htmlFor="qa-category" className="block text-xs font-semibold text-neutral-700 mb-1">
              Product Category
            </label>
            <select
              id="qa-category"
              value={category}
              onChange={(e) => {
                const nextCat = e.target.value;
                setCategory(nextCat);
                if (!skuEdited) setSku(suggestSku(nextCat));
                const nextType = CATEGORY_TO_TYPE[nextCat] ?? "CHAIR";
                const matchKeyword =
                  nextType === "TABLE" ? "TABLE" : nextType === "CHAIR_TABLE_SET" ? "SET" : "CHAIR";
                const matchedProfile = profiles.find((p) =>
                  p.name.toUpperCase().includes(matchKeyword)
                );
                if (matchedProfile) setSelectedProfileId(matchedProfile.id);
              }}
              className="w-full px-3 py-2 rounded-lg border border-neutral-300 text-sm bg-white"
            >
              {PRODUCT_CATEGORY_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="qa-sku" className="block text-xs font-semibold text-neutral-700 mb-1">
              Model Number (SKU)
            </label>
            <input
              id="qa-sku"
              type="text"
              value={sku}
              onChange={(e) => {
                setSkuEdited(true);
                setSku(e.target.value.toUpperCase());
              }}
              className="w-full px-3 py-2 rounded-lg border border-neutral-300 text-sm font-mono"
            />
          </div>
        </div>
      </section>

      {/* Section B — Product Photos */}
      <section className="rounded-xl border border-neutral-200 bg-white p-5 space-y-4">
        <h2 className="text-sm font-bold uppercase tracking-wider text-neutral-900">
          Section B — Product Photos
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {frameMaterials.includes("MS") && (
            <QuickImageBox
              label="Mild Steel (MS) Product Image"
              sku={sku}
              kind="ms-main"
              value={msImage}
              onChange={setMsImage}
            />
          )}
          {frameMaterials.includes("SS") && (
            <QuickImageBox
              label="Stainless Steel (SS) Product Image"
              sku={sku}
              kind="ss-main"
              value={ssImage}
              onChange={setSsImage}
            />
          )}
        </div>
      </section>

      {/* Section C — Available Options */}
      <section className="rounded-xl border border-neutral-200 bg-white p-5 space-y-4">
        <h2 className="text-sm font-bold uppercase tracking-wider text-neutral-900">
          Section C — Available Options
        </h2>

        <div>
          <span className="block text-xs font-semibold text-neutral-700 mb-2">
            Frame Material
          </span>
          <div className="flex flex-wrap gap-2.5">
            {(["MS", "SS"] as const).map((mat) => (
              <button
                key={mat}
                type="button"
                onClick={() => toggleMaterial(mat)}
                className={`px-4 py-2 rounded-lg border text-xs font-bold transition-colors ${
                  frameMaterials.includes(mat)
                    ? "border-neutral-900 bg-neutral-900 text-white"
                    : "border-neutral-300 bg-white text-neutral-700 hover:border-neutral-500"
                }`}
              >
                {mat === "MS" ? "Mild Steel (MS)" : "Stainless Steel (SS)"}
              </button>
            ))}
          </div>
        </div>

        {applicableSurfaces.length > 0 && (
          <div>
            <span className="block text-xs font-semibold text-neutral-700 mb-2">
              {productType === "CHAIR" ? "Seat Material (optional)" : "Tabletop Material"}
            </span>
            <div className="flex flex-wrap gap-2">
              {applicableSurfaces.map((surf) => (
                <button
                  key={surf.id}
                  type="button"
                  onClick={() => toggleSurface(surf.id)}
                  className={`px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors ${
                    selectedSurfaceIds.includes(surf.id)
                      ? "border-neutral-900 bg-neutral-900 text-white"
                      : "border-neutral-300 bg-white text-neutral-700 hover:border-neutral-500"
                  }`}
                >
                  {surf.label}
                </button>
              ))}
            </div>
          </div>
        )}

        {productType !== "CHAIR" && (
          <div>
            <span className="block text-xs font-semibold text-neutral-700 mb-2">
              Table / Set Sizes
            </span>
            <div className="flex flex-wrap gap-2">
              {TABLE_SIZES.map((sz) => (
                <button
                  key={sz.code}
                  type="button"
                  onClick={() => toggleSize(sz.code)}
                  className={`px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors ${
                    selectedSizes.includes(sz.code)
                      ? "border-neutral-900 bg-neutral-900 text-white"
                      : "border-neutral-300 bg-white text-neutral-700 hover:border-neutral-500"
                  }`}
                >
                  {sz.label}
                </button>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* Section D — Pricing */}
      <section className="rounded-xl border border-neutral-200 bg-white p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-bold uppercase tracking-wider text-neutral-900">
              Section D — Pricing
            </h2>
            <p className="text-xs text-neutral-500 mt-0.5">
              Enter manufacturing cost (private) to auto-calculate selling price, or enter a direct selling price override.
            </p>
          </div>
          {profiles.length > 0 && (
            <select
              aria-label="Pricing rule"
              value={selectedProfileId}
              onChange={(e) => setSelectedProfileId(e.target.value)}
              className="px-3 py-1.5 rounded-lg border border-neutral-300 text-xs font-medium bg-white"
            >
              {profiles.map((p) => (
                <option key={p.id} value={p.id}>
                  Rule: {p.name}
                </option>
              ))}
            </select>
          )}
        </div>

        <div className="overflow-x-auto border border-neutral-200 rounded-lg">
          <table className="w-full text-left text-xs">
            <thead className="bg-neutral-50 text-[10px] uppercase tracking-wider text-neutral-500">
              <tr>
                <th className="px-3 py-2.5">Frame</th>
                <th className="px-3 py-2.5">Seat / Top</th>
                {productType !== "CHAIR" && <th className="px-3 py-2.5">Size</th>}
                <th className="px-3 py-2.5">Mfg Cost (Private ₹)</th>
                <th className="px-3 py-2.5">Direct Selling Price (Public ₹)</th>
                <th className="px-3 py-2.5">Est. Public Price</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100">
              {combinations.map((c) => {
                const costVal = Number(costs[c.key] || 0);
                const overVal = Number(overrides[c.key] || 0);
                const estPrice =
                  overVal > 0
                    ? overVal
                    : costVal > 0
                      ? Math.round(costVal * (1 + marginPct / 100))
                      : null;
                return (
                  <tr key={c.key}>
                    <td className="px-3 py-2 font-semibold">{c.frame_material}</td>
                    <td className="px-3 py-2">{c.surface_label}</td>
                    {productType !== "CHAIR" && <td className="px-3 py-2">{c.size_label}</td>}
                    <td className="px-3 py-2">
                      <input
                        type="number"
                        min={0}
                        placeholder="Cost ₹"
                        value={costs[c.key] ?? ""}
                        onChange={(e) =>
                          setCosts((prev) => ({ ...prev, [c.key]: e.target.value }))
                        }
                        className="w-28 px-2 py-1.5 rounded border border-neutral-300 text-xs"
                      />
                    </td>
                    <td className="px-3 py-2">
                      <input
                        type="number"
                        min={0}
                        placeholder="Optional override"
                        value={overrides[c.key] ?? ""}
                        onChange={(e) =>
                          setOverrides((prev) => ({ ...prev, [c.key]: e.target.value }))
                        }
                        className="w-32 px-2 py-1.5 rounded border border-neutral-300 text-xs"
                      />
                    </td>
                    <td className="px-3 py-2 font-bold text-neutral-900">
                      {estPrice != null ? `₹${estPrice.toLocaleString("en-IN")}` : "—"}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Section E — Availability & Final Actions */}
      <section className="rounded-xl border border-neutral-200 bg-white p-5 space-y-4">
        <h2 className="text-sm font-bold uppercase tracking-wider text-neutral-900">
          Section E — Availability
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="qa-moq" className="block text-xs font-semibold text-neutral-700 mb-1">
              Minimum Order Quantity (pcs)
            </label>
            <input
              id="qa-moq"
              type="number"
              min={1}
              max={1000}
              value={moqQty}
              onChange={(e) => setMoqQty(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-neutral-300 text-sm"
            />
          </div>
          <div>
            <label htmlFor="qa-avail" className="block text-xs font-semibold text-neutral-700 mb-1">
              Production Mode
            </label>
            <select
              id="qa-avail"
              value={availability}
              onChange={(e) =>
                setAvailability(e.target.value as "IN_STOCK" | "MADE_TO_ORDER")
              }
              className="w-full px-3 py-2 rounded-lg border border-neutral-300 text-sm bg-white"
            >
              <option value="MADE_TO_ORDER">Made to Order</option>
              <option value="IN_STOCK">Ready Stock</option>
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-neutral-100">
          <button
            type="button"
            disabled={pending}
            onClick={() => handleSubmit(false)}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-neutral-300 bg-white hover:bg-neutral-50 text-xs font-bold uppercase tracking-wider text-neutral-800 disabled:opacity-50"
          >
            {pending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            Save Draft
          </button>
          <button
            type="button"
            disabled={pending}
            onClick={() => handleSubmit(true)}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#111111] hover:bg-black text-white text-xs font-bold uppercase tracking-wider disabled:opacity-50"
          >
            {pending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
            Publish Product
          </button>
        </div>
      </section>
    </div>
  );
}
