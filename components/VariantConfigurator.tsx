"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Check,
  MessageSquare,
  Plus,
  Phone,
  ShieldCheck,
  Truck,
  Factory,
  AlertCircle,
} from "lucide-react";
import WatermarkedImage from "@/components/WatermarkedImage";
import { addEnquiryItem } from "@/lib/enquiryBasket";
import { getPublicSurfaceSectionTitle } from "@/lib/admin/variantSetup";
import { formatDimensionsSummary, type DimensionUnitsMap } from "@/lib/dimensions";
import { resolveMaterialGallery, resolveVariantImage } from "@/lib/media/materialImages";
import type { PublicProductVariant } from "@/lib/variants/types";
import type { PublicBuildCategory } from "@/lib/buildCategory";
import {
  evaluatePublicScheduleAtQuantity,
  type PublicVariantPriceSchedule,
} from "@/lib/pricing/publicSchedule";
import {
  fetchBatchVariantPricesCached,
  getCachedVariantPrices,
  getCachedVariantSchedules,
  seedVariantPriceCache,
  seedVariantScheduleCache,
} from "@/lib/client/catalogCache";

export interface VariantConfiguratorProduct {
  id: string;
  sku: string;
  name: string;
  category: string;
  product_type: string;
  base_length_ft: number | null;
  base_width_ft: number | null;
  base_height_ft: number | null;
  dimension_units?: Partial<DimensionUnitsMap> | null;
  frame_material?: string | null;
  main_image_url: string;
  ms_main_image_url?: string | null;
  ss_main_image_url?: string | null;
  image_review_required?: boolean;
  gallery_images: string[];
  ms_gallery_images?: string[];
  ss_gallery_images?: string[];
  top_category_images?: Record<string, string> | null;
  short_description: string | null;
  warranty_text: string;
  use_cases?: string[];
  seo_h1?: string | null;
  image_alt_text?: string | null;
}

export interface RelatedCatalogProduct {
  sku: string;
  name: string;
  category: string;
  from_price: number | null;
}

interface VariantPriceResponse {
  variant_id: string;
  variant_code: string;
  quantity: number;
  unit_price: number | null;
  total_price: number | null;
  price_basis: "GST_INCLUSIVE" | "GST_EXCLUSIVE" | null;
  gst_rate: number | null;
  gst_amount: number | null;
  availability: "IN_STOCK" | "MADE_TO_ORDER" | "QUOTE_ONLY" | "UNAVAILABLE";
  lead_time_days: number | null;
  requires_quote: boolean;
  quote_reason: string | null;
}

const BUILD_DESCRIPTIONS: Record<PublicBuildCategory, string> = {
  Economy: "Budget-conscious furniture configuration.",
  Standard: "Regular-use furniture configuration.",
  "Heavy Duty": "Upgraded frame configuration.",
};

const BUILD_ORDER: PublicBuildCategory[] = ["Economy", "Standard", "Heavy Duty"];

const SURFACE_SWATCHES: Record<string, string> = {
  Rubberwood: "#C28B38",
  Plywood: "#9E6B40",
  "Particle Board": "#B89B72",
  Granite: "#1C1C1E",
  "Cushion / Upholstery": "#27272A",
  "Metal Seat": "#71717A",
  "Frame Only": "#52525B",
};

export default function VariantConfigurator({
  product,
  variants,
  initialPrices,
  initialSchedules,
  catalogRevision,
  moqQty,
  specialQuoteQty,
  whatsappNumber,
  relatedProducts,
  initialMaterial,
}: {
  product: VariantConfiguratorProduct;
  variants: PublicProductVariant[];
  initialPrices?: Record<string, VariantPriceResponse>;
  initialSchedules?: Record<string, PublicVariantPriceSchedule>;
  catalogRevision?: string;
  moqQty: number | null;
  specialQuoteQty: number | null;
  whatsappNumber: string;
  relatedProducts: RelatedCatalogProduct[];
  initialMaterial?: "MS" | "SS";
}) {
  const materials = useMemo(
    () =>
      (["SS", "MS"] as const).filter((mat) =>
        variants.some((v) => v.frame_material === mat)
      ),
    [variants]
  );

  const defaultMaterial = useMemo<"SS" | "MS">(() => {
    if (initialMaterial && materials.includes(initialMaterial)) return initialMaterial;
    const prodDefault = product.frame_material === "SS" ? "SS" : "MS";
    if (materials.includes(prodDefault)) return prodDefault;
    return materials[0] ?? "MS";
  }, [initialMaterial, materials, product.frame_material]);

  const [selectedMaterial, setSelectedMaterial] = useState<"SS" | "MS">(defaultMaterial);

  const materialVariants = useMemo(
    () => variants.filter((v) => v.frame_material === selectedMaterial),
    [variants, selectedMaterial]
  );

  const surfaces = useMemo(() => {
    const seen = new Map<string, string>();
    for (const v of materialVariants) {
      const label = v.surface_label ?? "Standard";
      if (!seen.has(label)) seen.set(label, v.surface_option_id ?? "");
    }
    return [...seen.keys()];
  }, [materialVariants]);

  const [selectedSurface, setSelectedSurface] = useState<string>(
    surfaces[0] ?? "Standard"
  );
  const effectiveSurface = surfaces.includes(selectedSurface)
    ? selectedSurface
    : (surfaces[0] ?? "Standard");

  const surfaceVariants = useMemo(
    () =>
      materialVariants.filter(
        (v) => (v.surface_label ?? "Standard") === effectiveSurface
      ),
    [materialVariants, effectiveSurface]
  );

  const sizes = useMemo(() => {
    const seen = new Map<string, string>();
    for (const v of surfaceVariants) {
      if (!seen.has(v.size_code)) seen.set(v.size_code, v.size_label);
    }
    return [...seen.entries()].map(([code, label]) => ({ code, label }));
  }, [surfaceVariants]);

  const [selectedSize, setSelectedSize] = useState<string>(
    sizes[0]?.code ?? "STANDARD"
  );
  const effectiveSize = sizes.some((s) => s.code === selectedSize)
    ? selectedSize
    : (sizes[0]?.code ?? "STANDARD");

  const sizeVariants = useMemo(
    () => surfaceVariants.filter((v) => v.size_code === effectiveSize),
    [surfaceVariants, effectiveSize]
  );

  const buildOptions = useMemo(() => {
    return BUILD_ORDER.flatMap((label) => {
      const match = sizeVariants.find((v) => v.build_category_label === label);
      return match ? [{ label, variant: match }] : [];
    });
  }, [sizeVariants]);

  const [selectedBuild, setSelectedBuild] = useState<PublicBuildCategory>(
    buildOptions[0]?.label ?? "Standard"
  );
  const effectiveBuild = buildOptions.some((b) => b.label === selectedBuild)
    ? selectedBuild
    : (buildOptions[0]?.label ?? "Standard");

  const activeVariant =
    buildOptions.find((b) => b.label === effectiveBuild)?.variant ??
    sizeVariants[0] ??
    variants[0];

  const surfaceSectionTitle = getPublicSurfaceSectionTitle(
    product.product_type,
    product.category
  );

  const defaultQty = moqQty && moqQty > 1 ? moqQty : 1;
  const [quantity, setQuantity] = useState<number>(defaultQty);
  const [schedulesState, setSchedulesState] = useState<
    Record<string, PublicVariantPriceSchedule>
  >(() => ({ ...(initialSchedules ?? {}) }));
  const [buildPrices, setBuildPrices] = useState<
    Record<string, VariantPriceResponse>
  >(() => {
    const initial: Record<string, VariantPriceResponse> = {};
    if (initialPrices) {
      for (const [vid, val] of Object.entries(initialPrices)) {
        if (val) initial[`${vid}:${val.quantity || defaultQty}`] = val;
      }
    }
    return initial;
  });
  const [loadingPrices, setLoadingPrices] = useState(false);
  const [addedToList, setAddedToList] = useState(false);

  useEffect(() => {
    if (initialSchedules && Object.keys(initialSchedules).length > 0) {
      seedVariantScheduleCache(initialSchedules, catalogRevision);
    }
    if (initialPrices && Object.keys(initialPrices).length > 0) {
      seedVariantPriceCache(initialPrices, defaultQty, catalogRevision);
    }
  }, [initialPrices, initialSchedules, defaultQty, catalogRevision]);

  const activeSurfacePhoto = useMemo(() => {
    const topImgs = product.top_category_images;
    if (!topImgs || !activeVariant) return null;
    if (activeVariant.surface_code && topImgs[activeVariant.surface_code]) {
      return topImgs[activeVariant.surface_code];
    }
    if (
      activeVariant.surface_material_family &&
      topImgs[activeVariant.surface_material_family]
    ) {
      return topImgs[activeVariant.surface_material_family];
    }
    return null;
  }, [product.top_category_images, activeVariant]);

  const imageSources = useMemo(
    () => ({
      material: selectedMaterial,
      variantImageUrl: activeVariant?.variant_image_url,
      msMainImage: product.ms_main_image_url,
      ssMainImage: product.ss_main_image_url,
      msGallery: product.ms_gallery_images,
      ssGallery: product.ss_gallery_images,
      commonGallery: activeSurfacePhoto
        ? [activeSurfacePhoto, ...(product.gallery_images ?? [])]
        : product.gallery_images,
      legacyMainImage: product.main_image_url,
      legacyMaterial: product.frame_material,
      imageReviewRequired: product.image_review_required,
    }),
    [selectedMaterial, activeVariant?.variant_image_url, activeSurfacePhoto, product]
  );

  const primaryMaterialImage = useMemo(
    () => resolveVariantImage(imageSources),
    [imageSources]
  );

  const gallery = useMemo(
    () => resolveMaterialGallery(imageSources),
    [imageSources]
  );

  const [selectedImage, setSelectedImage] = useState<string | null>(null);
  const activeImage =
    selectedImage && gallery.includes(selectedImage)
      ? selectedImage
      : primaryMaterialImage;

  const dimensionsSummary = useMemo(
    () =>
      formatDimensionsSummary({
        length_ft: product.base_length_ft,
        width_ft: product.base_width_ft,
        height_ft: product.base_height_ft,
        units: product.dimension_units,
        productType: product.product_type,
      }),
    [product]
  );

  const buildVariantIds = useMemo(
    () => buildOptions.map(({ variant }) => variant.id),
    [buildOptions]
  );

  // Bounded sibling material prefetch (e.g. MS -> SS or SS -> MS at same size)
  const siblingMaterialVariantIds = useMemo(() => {
    const siblingMat = selectedMaterial === "SS" ? "MS" : "SS";
    return variants
      .filter(
        (v) =>
          v.frame_material === siblingMat &&
          v.size_code === effectiveSize &&
          ((v.surface_label ?? "Standard") === effectiveSurface ||
            variants.every((x) => x.frame_material !== siblingMat || (x.surface_label ?? "Standard") !== effectiveSurface))
      )
      .slice(0, 6)
      .map((v) => v.id);
  }, [variants, selectedMaterial, effectiveSize, effectiveSurface]);

  // Evaluate public quantity-tier schedules locally for instant 0-latency qty updates.
  // Only fetch from /api/price when a variant lacks a valid schedule (or is stale/expired).
  useEffect(() => {
    if (buildVariantIds.length === 0) return;
    const { cached: schedCached, missing: schedMissing, stale: schedStale } =
      getCachedVariantSchedules(buildVariantIds);
    const { cached: exactCached } = getCachedVariantPrices(buildVariantIds, quantity);

    const unresolvedMissing = schedMissing.filter(
      (vid) => !schedCached[vid] && !exactCached[vid] && !buildPrices[`${vid}:${quantity}`]
    );
    if (unresolvedMissing.length === 0 && schedStale.length === 0) return;

    let cancelled = false;
    const isBackgroundRevalidation =
      unresolvedMissing.length === 0 && schedStale.length > 0;
    const timer = setTimeout(async () => {
      if (!isBackgroundRevalidation) setLoadingPrices(true);
      try {
        const fetched = await fetchBatchVariantPricesCached(
          isBackgroundRevalidation ? schedStale : buildVariantIds,
          quantity,
          isBackgroundRevalidation ? [] : siblingMaterialVariantIds,
          { forceRefresh: isBackgroundRevalidation }
        );
        if (cancelled) return;
        const { cached: refreshedSchedules } =
          getCachedVariantSchedules(buildVariantIds);
        if (Object.keys(refreshedSchedules).length > 0) {
          setSchedulesState((prev) => ({ ...prev, ...refreshedSchedules }));
        }
        if (Object.keys(fetched).length > 0) {
          setBuildPrices((prev) => {
            const next = { ...prev };
            for (const [vid, val] of Object.entries(fetched)) {
              if (val) next[`${vid}:${val.quantity || quantity}`] = val;
            }
            return next;
          });
        }
      } finally {
        if (!cancelled && !isBackgroundRevalidation) setLoadingPrices(false);
      }
    }, isBackgroundRevalidation ? 250 : 350);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [buildVariantIds, siblingMaterialVariantIds, quantity, buildPrices]);

  const { cached: cachedSchedulesForSelection } =
    getCachedVariantSchedules(buildVariantIds);
  const { cached: cachedPricesForSelection } = getCachedVariantPrices(
    buildVariantIds,
    quantity
  );
  const priceForVariant = (variantId: string): VariantPriceResponse | undefined => {
    const schedule =
      cachedSchedulesForSelection[variantId] ?? schedulesState[variantId];
    const evaluated = evaluatePublicScheduleAtQuantity(schedule, quantity);
    if (evaluated) {
      return {
        variant_id: evaluated.variant_id,
        variant_code: evaluated.variant_code,
        quantity: evaluated.quantity,
        unit_price: evaluated.unit_price,
        total_price: evaluated.total_price,
        price_basis: evaluated.price_basis,
        gst_rate: evaluated.gst_rate,
        gst_amount: evaluated.gst_amount,
        availability: evaluated.availability,
        lead_time_days: evaluated.lead_time_days,
        requires_quote: evaluated.requires_quote,
        quote_reason: evaluated.quote_reason,
      };
    }
    const fromState = buildPrices[`${variantId}:${quantity}`];
    if (fromState && fromState.quantity === quantity) return fromState;
    const fromCache = cachedPricesForSelection[variantId];
    if (fromCache && fromCache.quantity === quantity) return fromCache;
    return undefined;
  };
  const activePrice = activeVariant ? priceForVariant(activeVariant.id) : undefined;
  const isSpecialBulk =
    specialQuoteQty != null && quantity >= specialQuoteQty;

  function handleAddToEnquiryList() {
    if (!activeVariant) return;
    addEnquiryItem({
      sku: product.sku,
      name: product.name,
      variant_id: activeVariant.id,
      variant_code: activeVariant.variant_code,
      frame_material:
        selectedMaterial === "SS" ? "Stainless Steel" : "Mild Steel",
      build_category: activeVariant.build_category_label,
      surface: activeVariant.surface_label,
      size: activeVariant.size_label,
      quantity,
      image_url: activeImage,
      product_url: `${window.location.origin}/products/${encodeURIComponent(product.sku.toLowerCase())}?material=${selectedMaterial}`,
      added_at: new Date().toISOString(),
    });
    setAddedToList(true);
    setTimeout(() => setAddedToList(false), 2500);
  }

  function whatsappUrl(): string {
    const cleanNumber = whatsappNumber.replace(/[^\d]/g, "");
    const lines = [
      `Hi SANRA LIVING, I'd like a factory quotation for:`,
      `Product: ${product.name} (${product.sku})`,
      `Frame Material: ${selectedMaterial === "SS" ? "Stainless Steel" : "Mild Steel"}`,
      `Build Category: ${activeVariant?.build_category_label ?? selectedBuild}`,
      ...(activeVariant?.surface_label
        ? [`${surfaceSectionTitle}: ${activeVariant.surface_label}`]
        : []),
      `Size: ${activeVariant?.size_label ?? selectedSize}`,
      `Quantity: ${quantity}`,
      ...(activePrice && !activePrice.requires_quote && activePrice.unit_price != null
        ? [
            `Displayed Price: ₹${activePrice.unit_price.toLocaleString("en-IN")} / pc (${activePrice.price_basis === "GST_INCLUSIVE" ? "Incl. GST" : "Excl. GST"})`,
            `Estimated Total: ₹${(activePrice.total_price ?? 0).toLocaleString("en-IN")}`,
          ]
        : [`Status: Quotation Requested`]),
      `Link: ${typeof window !== "undefined" ? window.location.href : ""}`,
    ];
    return `https://wa.me/${cleanNumber}?text=${encodeURIComponent(lines.join("\n"))}`;
  }

  return (
    <div data-variant-configurator className="space-y-8 sm:space-y-10 pb-16 sm:pb-0">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-12 items-start">
        {/* 2. Product Images */}
        <div className="lg:col-span-6 lg:sticky lg:top-24 space-y-2.5 sm:space-y-3">
          <div className="relative rounded-xl overflow-hidden border border-neutral-200 bg-[#F5F5F7] aspect-square p-2">
            <WatermarkedImage
              src={activeImage}
              alt={`${product.image_alt_text || product.name} (${selectedMaterial === "SS" ? "Stainless Steel" : "Mild Steel"})`}
              aspectRatio="square"
              objectFit="contain"
              sizes="(max-width: 1024px) 100vw, 50vw"
              priority
            />
          </div>
          {gallery.length > 1 && (
            <div className="flex gap-2 overflow-x-auto pb-1">
              {gallery.map((img) => (
                <button
                  key={img}
                  type="button"
                  onClick={() => setSelectedImage(img)}
                  className={`w-14 h-14 sm:w-16 sm:h-16 min-h-[44px] rounded-lg overflow-hidden border bg-[#F5F5F7] shrink-0 ${
                    activeImage === img
                      ? "border-neutral-900 ring-1 ring-neutral-900"
                      : "border-neutral-200"
                  }`}
                >
                  <WatermarkedImage
                    src={img}
                    alt={product.name}
                    aspectRatio="square"
                    objectFit="contain"
                    sizes="64px"
                  />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Right: Title, Price & Smart Configurator */}
        <div className="lg:col-span-6 space-y-4 sm:space-y-5">
          {/* 3. Category and model number + 4. Compact product title */}
          <div>
            <div className="flex flex-wrap items-center gap-1.5 text-[11px] sm:text-xs text-neutral-500 font-semibold uppercase tracking-wider">
              <span>{product.category}</span>
              <span>·</span>
              <span className="font-mono text-neutral-800">{product.sku}</span>
            </div>
            <h1 className="text-[19px] sm:text-[22px] lg:text-[25px] font-bold leading-snug tracking-tight text-[#111111] mt-1">
              {product.seo_h1 || product.name}
            </h1>
          </div>

          {/* 5. Selling price and GST summary */}
          <div className="p-3.5 sm:p-4 rounded-xl border border-neutral-200 bg-white space-y-1.5 min-h-[84px]">
            {loadingPrices && !activePrice ? (
              <p className="text-sm font-medium text-neutral-500">
                Loading factory price...
              </p>
            ) : activePrice &&
              !activePrice.requires_quote &&
              activePrice.unit_price != null ? (
              <>
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <div>
                    <span className="text-xl sm:text-2xl font-bold text-[#111111]">
                      ₹{activePrice.unit_price.toLocaleString("en-IN")}
                    </span>
                    <span className="text-[11px] sm:text-xs text-neutral-500 ml-1">
                      / pc ·{" "}
                      {activePrice.price_basis === "GST_INCLUSIVE"
                        ? `Incl. ${activePrice.gst_rate ?? 18}% GST`
                        : `Excl. ${activePrice.gst_rate ?? 18}% GST`}
                    </span>
                  </div>
                  <div className="text-right">
                    <span className="text-sm font-bold text-neutral-900 block">
                      Total: ₹{(activePrice.total_price ?? 0).toLocaleString("en-IN")}
                    </span>
                    {activePrice.gst_amount != null && activePrice.gst_amount > 0 && (
                      <span className="text-[11px] text-neutral-500">
                        {activePrice.price_basis === "GST_INCLUSIVE"
                          ? `Incl. ₹${activePrice.gst_amount.toLocaleString("en-IN")} GST`
                          : `+ ₹${activePrice.gst_amount.toLocaleString("en-IN")} GST`}
                      </span>
                    )}
                  </div>
                </div>
                <div className="flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-neutral-600 pt-0.5">
                  <span>Qty: {quantity}</span>
                  {moqQty != null && <span>MOQ: {moqQty} pcs</span>}
                  {activePrice.lead_time_days != null && (
                    <span>Lead time: {activePrice.lead_time_days} days</span>
                  )}
                  <span>
                    {activePrice.availability === "IN_STOCK"
                      ? "In Stock"
                      : "Made to Order"}
                  </span>
                </div>
              </>
            ) : (
              <div className="flex items-start gap-2.5">
                <AlertCircle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                <div>
                  <p className="text-sm font-bold text-[#111111]">
                    Request Quote
                  </p>
                  <p className="text-xs text-neutral-600 mt-0.5">
                    {isSpecialBulk
                      ? `Orders of ${specialQuoteQty}+ pieces qualify for a custom bulk factory quotation.`
                      : activePrice?.quote_reason === "BELOW_MOQ" && moqQty
                        ? `Minimum bulk order is ${moqQty} pieces. Request a custom quote for ${quantity} piece(s).`
                        : "Request a tailored factory quotation for this configuration."}
                  </p>
                </div>
              </div>
            )}
          </div>

          {/* 1. Frame Material */}
          <div className="space-y-2">
            <label className="block text-xs font-bold uppercase tracking-wider text-neutral-600">
              1. Frame Material
            </label>
            <div className="grid grid-cols-2 gap-2.5">
              {materials.map((mat) => (
                <button
                  key={mat}
                  type="button"
                  onClick={() => {
                    setSelectedMaterial(mat);
                    setSelectedImage(null);
                  }}
                  className={`p-3 rounded-lg border text-left transition-colors ${
                    selectedMaterial === mat
                      ? "border-[#111111] bg-neutral-900 text-white"
                      : "border-neutral-200 bg-white text-neutral-800 hover:border-neutral-400"
                  }`}
                >
                  <span className="block text-xs font-bold">
                    {mat === "SS" ? "Stainless Steel" : "Mild Steel"}
                  </span>
                </button>
              ))}
            </div>
          </div>

          {/* 2. Build Category with Individual Selling Prices */}
          <div className="space-y-2">
            <label className="block text-xs font-bold uppercase tracking-wider text-neutral-600">
              2. Build Category
            </label>
            <div className="space-y-2">
              {buildOptions.map(({ label, variant }) => {
                const bp = priceForVariant(variant.id);
                const isSelected = activeVariant?.id === variant.id;
                return (
                  <button
                    key={variant.id}
                    type="button"
                    onClick={() => setSelectedBuild(label)}
                    className={`w-full p-3 rounded-lg border text-left transition-colors flex items-center justify-between gap-3 ${
                      isSelected
                        ? "border-[#111111] bg-neutral-50 ring-1 ring-[#111111]"
                        : "border-neutral-200 bg-white hover:border-neutral-400"
                    }`}
                  >
                    <div>
                      <span className="block text-xs font-bold text-[#111111]">
                        {label}
                      </span>
                      <span className="block text-[11px] text-neutral-500 mt-0.5">
                        {BUILD_DESCRIPTIONS[label]}
                      </span>
                    </div>
                    <span className="text-xs font-extrabold text-[#111111] shrink-0">
                      {bp && !bp.requires_quote && bp.unit_price != null
                        ? `₹${bp.unit_price.toLocaleString("en-IN")}`
                        : loadingPrices && !bp
                          ? "Updating..."
                          : "Request Quote"}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 3. Surface Option */}
          {surfaces.some((s) => s !== "Standard") && (
            <div className="space-y-2">
              <label className="block text-xs font-bold uppercase tracking-wider text-neutral-600">
                3. {surfaceSectionTitle}
              </label>
              <div className="flex flex-wrap gap-2">
                {surfaces.map((surf) => {
                  const swatch = SURFACE_SWATCHES[surf];
                  const isSelected = effectiveSurface === surf;
                  const matchingSurfaceVariant = materialVariants.find(
                    (v) => (v.surface_label ?? "Standard") === surf
                  );
                  const surfacePhoto =
                    matchingSurfaceVariant?.variant_image_url ||
                    (matchingSurfaceVariant?.surface_code
                      ? product.top_category_images?.[matchingSurfaceVariant.surface_code]
                      : null) ||
                    (matchingSurfaceVariant?.surface_material_family
                      ? product.top_category_images?.[matchingSurfaceVariant.surface_material_family]
                      : null);
                  return (
                    <button
                      key={surf}
                      type="button"
                      onClick={() => {
                        setSelectedSurface(surf);
                        setSelectedImage(surfacePhoto ?? null);
                      }}
                      className={`inline-flex items-center gap-2 px-3 py-2 rounded-lg border text-xs font-semibold ${
                        isSelected
                          ? "border-[#111111] bg-neutral-900 text-white"
                          : "border-neutral-200 bg-white text-neutral-800 hover:border-neutral-400"
                      }`}
                    >
                      {swatch && (
                        <span
                          className="w-3.5 h-3.5 rounded-full border border-neutral-300 shrink-0"
                          style={{ backgroundColor: swatch }}
                        />
                      )}
                      {surf}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* 9. Size & Dimensions */}
          {sizes.length > 0 && (
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <label className="block text-xs font-bold uppercase tracking-wider text-neutral-600">
                  4. Size &amp; Dimensions
                </label>
                {dimensionsSummary && (
                  <span className="text-[11px] font-medium text-neutral-600">
                    {dimensionsSummary}
                  </span>
                )}
              </div>
              <div className="flex flex-wrap gap-2">
                {sizes.map((s) => (
                  <button
                    key={s.code}
                    type="button"
                    onClick={() => setSelectedSize(s.code)}
                    className={`min-h-[44px] px-3 py-2 rounded-lg border text-xs font-semibold ${
                      selectedSize === s.code || effectiveSize === s.code
                        ? "border-[#111111] bg-neutral-900 text-white"
                        : "border-neutral-200 bg-white text-neutral-800 hover:border-neutral-400"
                    }`}
                  >
                    {s.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* 5. Finish (if applicable) */}
          {activeVariant?.finish_label && (
            <div className="text-xs text-neutral-700">
              <span className="font-bold uppercase tracking-wider text-neutral-500">
                Finish:{" "}
              </span>
              {activeVariant.finish_label}
            </div>
          )}

          {/* 6. Quantity & MOQ */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label
                htmlFor="variant-qty"
                className="block text-xs font-bold uppercase tracking-wider text-neutral-600"
              >
                5. Quantity
              </label>
              {moqQty != null && (
                <span className="text-[11px] font-semibold text-neutral-500">
                  Bulk MOQ: {moqQty} pcs
                </span>
              )}
            </div>
            <div className="flex items-center gap-2.5 flex-wrap">
              <div className="inline-flex items-center rounded-lg border border-neutral-300 bg-white overflow-hidden">
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  className="px-3 py-2 text-sm font-bold text-neutral-700 hover:bg-neutral-100 cursor-pointer"
                  aria-label="Decrease quantity"
                >
                  −
                </button>
                <input
                  id="variant-qty"
                  type="number"
                  min={1}
                  max={10000}
                  value={quantity}
                  onChange={(e) =>
                    setQuantity(
                      Math.min(10000, Math.max(1, Number(e.target.value) || 1))
                    )
                  }
                  className="w-20 px-2 py-2 text-center text-sm font-bold border-x border-neutral-200 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.min(10000, q + 1))}
                  className="px-3 py-2 text-sm font-bold text-neutral-700 hover:bg-neutral-100 cursor-pointer"
                  aria-label="Increase quantity"
                >
                  +
                </button>
              </div>
              {specialQuoteQty != null && (
                <button
                  type="button"
                  onClick={() => setQuantity(specialQuoteQty)}
                  className="px-3 py-2 rounded-lg border border-neutral-300 text-xs font-semibold text-neutral-700 hover:bg-neutral-50"
                >
                  {specialQuoteQty}+ pcs Bulk Quote
                </button>
              )}
            </div>
          </div>

          {/* 12. Enquiry & Quotation Buttons */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
            <a
              href={whatsappUrl()}
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-3 rounded-lg bg-[#111111] text-white text-xs font-bold hover:bg-neutral-800"
            >
              <MessageSquare className="w-4 h-4" />
              Request WhatsApp Quote
            </a>
            <button
              type="button"
              onClick={handleAddToEnquiryList}
              className="min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-3 rounded-lg border border-neutral-300 bg-white text-neutral-900 text-xs font-bold hover:bg-neutral-50"
            >
              {addedToList ? (
                <>
                  <Check className="w-4 h-4 text-emerald-600" />
                  Added to Enquiry List
                </>
              ) : (
                <>
                  <Plus className="w-4 h-4" />
                  Add to Enquiry List
                </>
              )}
            </button>
            <Link
              href="/contact"
              className="min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg border border-neutral-200 text-xs font-semibold text-neutral-700 hover:bg-neutral-50 sm:col-span-2"
            >
              <Phone className="w-3.5 h-3.5" />
              Contact Factory — SIDCO Coimbatore
            </Link>
          </div>
        </div>
      </div>

      {/* 13. Product Description (full server-rendered text below configurator & CTA) */}
      {product.short_description && (
        <section
          aria-labelledby="product-description-heading"
          className="pt-6 border-t border-neutral-200 space-y-2"
        >
          <h2
            id="product-description-heading"
            className="text-base sm:text-lg font-bold text-[#111111] tracking-tight"
          >
            Product Description
          </h2>
          <p className="text-sm text-neutral-700 leading-relaxed max-w-3xl">
            {product.short_description}
          </p>
        </section>
      )}

      {/* 14. Product Specifications */}
      <section
        aria-labelledby="product-specs-heading"
        className="pt-6 border-t border-neutral-200 space-y-4"
      >
        <h2
          id="product-specs-heading"
          className="text-base sm:text-lg font-bold text-[#111111] tracking-tight"
        >
          Product Specifications
        </h2>
        <dl className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
          <div className="p-3 rounded-lg border border-neutral-200 bg-white">
            <dt className="text-neutral-500 font-semibold uppercase tracking-wider text-[10px]">
              Model SKU
            </dt>
            <dd className="font-mono font-bold text-[#111111] mt-0.5">{product.sku}</dd>
          </div>
          <div className="p-3 rounded-lg border border-neutral-200 bg-white">
            <dt className="text-neutral-500 font-semibold uppercase tracking-wider text-[10px]">
              Frame Material
            </dt>
            <dd className="font-semibold text-[#111111] mt-0.5">
              {selectedMaterial === "SS" ? "Stainless Steel (SS)" : "Mild Steel (MS)"}
            </dd>
          </div>
          {dimensionsSummary && (
            <div className="p-3 rounded-lg border border-neutral-200 bg-white">
              <dt className="text-neutral-500 font-semibold uppercase tracking-wider text-[10px]">
                Dimensions
              </dt>
              <dd className="font-semibold text-[#111111] mt-0.5">{dimensionsSummary}</dd>
            </div>
          )}
          <div className="p-3 rounded-lg border border-neutral-200 bg-white flex items-start gap-2">
            <ShieldCheck className="w-4 h-4 text-neutral-700 shrink-0 mt-0.5" />
            <div>
              <dt className="font-semibold text-[#111111]">Warranty</dt>
              <dd className="text-neutral-700 mt-0.5">{product.warranty_text}</dd>
            </div>
          </div>
          <div className="p-3 rounded-lg border border-neutral-200 bg-white flex items-start gap-2">
            <Truck className="w-4 h-4 text-neutral-700 shrink-0 mt-0.5" />
            <div>
              <dt className="font-semibold text-[#111111]">Dispatch</dt>
              <dd className="text-neutral-700 mt-0.5">Coimbatore &amp; Pan-India</dd>
            </div>
          </div>
          <div className="p-3 rounded-lg border border-neutral-200 bg-white flex items-start gap-2">
            <Factory className="w-4 h-4 text-neutral-700 shrink-0 mt-0.5" />
            <div>
              <dt className="font-semibold text-[#111111]">Manufacturer</dt>
              <dd className="text-neutral-700 mt-0.5">Indian Make Steel Industries</dd>
            </div>
          </div>
        </dl>
      </section>

      {/* 15. Related Products */}
      {relatedProducts.length > 0 && (
        <section className="pt-6 border-t border-neutral-200">
          <h2 className="text-base sm:text-lg font-bold text-[#111111] tracking-tight mb-3">
            Related Products
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4">
            {relatedProducts.map((rel) => (
              <Link
                key={rel.sku}
                href={`/products/${encodeURIComponent(rel.sku.toLowerCase())}`}
                className="p-3.5 sm:p-4 rounded-xl border border-neutral-200 bg-white hover:border-neutral-400 transition-colors"
              >
                <p className="text-[10px] font-mono text-neutral-500">{rel.sku}</p>
                <p className="text-sm font-bold text-[#111111] mt-1">{rel.name}</p>
                <p className="text-xs font-semibold text-neutral-700 mt-1.5">
                  {rel.from_price != null
                    ? `From ₹${rel.from_price.toLocaleString("en-IN")}`
                    : "Request Quote"}
                </p>
              </Link>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
