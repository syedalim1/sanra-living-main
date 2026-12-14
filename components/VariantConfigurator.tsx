"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Check,
  MessageSquare,
  Plus,
  AlertCircle,
  ChevronDown,
} from "lucide-react";
import WatermarkedImage from "@/components/WatermarkedImage";
import { addEnquiryItem } from "@/lib/enquiryBasket";
import { getPublicSurfaceSectionTitle } from "@/lib/admin/variantSetup";
import { formatDimensionsSummary, type DimensionUnitsMap } from "@/lib/dimensions";
import { resolveMaterialGallery, resolveVariantImage } from "@/lib/media/materialImages";
import {
  formatMaterialLabel,
  isGenericSurfaceVariant,
  resolveMaterialConsistentTitle,
  simplifyProductName,
} from "@/lib/materialDisplay";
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
  available_frame_materials?: Array<"MS" | "SS">;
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
  const defaultQty = moqQty && moqQty > 1 ? moqQty : 1;

  // Only expose variants that are active, available, and have a valid published selling price.
  // Exclude obsolete generic Default/Standard surface variants whenever real material-specific
  // variants exist for the product.
  const validVariants = useMemo(() => {
    const allowedMats = product.available_frame_materials;
    const materialFiltered =
      allowedMats && allowedMats.length > 0
        ? variants.filter((v) => allowedMats.includes(v.frame_material))
        : variants;
    const basePool = materialFiltered.length > 0 ? materialFiltered : variants;

    const hasPreloaded =
      (initialSchedules && Object.keys(initialSchedules).length > 0) ||
      (initialPrices && Object.keys(initialPrices).length > 0);

    const priced = basePool.filter((v) => {
      if (v.availability === "UNAVAILABLE" || v.availability === "QUOTE_ONLY") {
        return false;
      }
      if (!hasPreloaded) return true;
      const sched = initialSchedules?.[v.id];
      if (sched) {
        const evalRes = evaluatePublicScheduleAtQuantity(
          sched,
          defaultQty,
          sched.expires_at - 1
        );
        return Boolean(evalRes && !evalRes.requires_quote && evalRes.unit_price != null && evalRes.unit_price > 0);
      }
      const initP = initialPrices?.[v.id];
      if (initP) {
        return Boolean(!initP.requires_quote && initP.unit_price != null && initP.unit_price > 0);
      }
      return false;
    });

    const pool =
      priced.length > 0
        ? priced
        : (() => {
            const nonUnavailable = basePool.filter((v) => v.availability !== "UNAVAILABLE");
            return nonUnavailable.length > 0 ? nonUnavailable : basePool;
          })();

    const hasRealSurfaces = pool.some((v) => !isGenericSurfaceVariant(v));
    return hasRealSurfaces ? pool.filter((v) => !isGenericSurfaceVariant(v)) : pool;
  }, [variants, product.available_frame_materials, initialSchedules, initialPrices, defaultQty]);

  // Determine the advertised starting-price configuration (lowest valid priced
  // selectable variant at defaultQty) so the product page matches the catalogue card.
  const startingPriceVariant = useMemo(() => {
    const scope =
      initialMaterial && validVariants.some((v) => v.frame_material === initialMaterial)
        ? validVariants.filter((v) => v.frame_material === initialMaterial)
        : validVariants;

    let best: PublicProductVariant | null = null;
    let bestPrice = Infinity;
    for (const v of scope) {
      const sched = initialSchedules?.[v.id];
      const evalRes = sched
        ? evaluatePublicScheduleAtQuantity(sched, defaultQty, sched.expires_at - 1)
        : initialPrices?.[v.id];
      const unitPrice =
        evalRes && !evalRes.requires_quote && evalRes.unit_price != null && evalRes.unit_price > 0
          ? evalRes.unit_price
          : null;
      if (unitPrice != null && unitPrice < bestPrice) {
        bestPrice = unitPrice;
        best = v;
      }
    }
    return best ?? scope[0] ?? validVariants[0] ?? null;
  }, [validVariants, initialMaterial, initialSchedules, initialPrices, defaultQty]);

  const materials = useMemo(
    () =>
      (["SS", "MS"] as const).filter((mat) =>
        validVariants.some((v) => v.frame_material === mat)
      ),
    [validVariants]
  );

  const defaultMaterial = useMemo<"SS" | "MS">(() => {
    if (initialMaterial && materials.includes(initialMaterial)) return initialMaterial;
    if (startingPriceVariant && materials.includes(startingPriceVariant.frame_material)) {
      return startingPriceVariant.frame_material;
    }
    const prodDefault = product.frame_material === "SS" ? "SS" : "MS";
    if (materials.includes(prodDefault)) return prodDefault;
    return materials[0] ?? "MS";
  }, [initialMaterial, startingPriceVariant, materials, product.frame_material]);

  const [selectedMaterial, setSelectedMaterial] = useState<"SS" | "MS">(defaultMaterial);

  const materialVariants = useMemo(
    () => validVariants.filter((v) => v.frame_material === selectedMaterial),
    [validVariants, selectedMaterial]
  );

  const surfaces = useMemo(() => {
    const seen = new Map<string, string>();
    for (const v of materialVariants) {
      const label = v.surface_label ?? "Standard";
      if (!seen.has(label)) seen.set(label, v.surface_option_id ?? "");
    }
    const all = [...seen.keys()];
    const real = all.filter((s) => s !== "Standard");
    return real.length > 0 ? real : all;
  }, [materialVariants]);

  const [selectedSurface, setSelectedSurface] = useState<string>(
    startingPriceVariant?.surface_label && surfaces.includes(startingPriceVariant.surface_label)
      ? startingPriceVariant.surface_label
      : (surfaces[0] ?? "Standard")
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
    startingPriceVariant?.size_code && sizes.some((s) => s.code === startingPriceVariant.size_code)
      ? startingPriceVariant.size_code
      : (sizes[0]?.code ?? "STANDARD")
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

  const defaultBuild: PublicBuildCategory =
    (startingPriceVariant &&
    buildOptions.some((b) => b.label === startingPriceVariant.build_category_label)
      ? startingPriceVariant.build_category_label
      : undefined) ??
    buildOptions.find((b) => b.label === "Standard")?.label ??
    buildOptions[0]?.label ??
    "Standard";

  const [selectedBuild, setSelectedBuild] = useState<PublicBuildCategory>(defaultBuild);
  const effectiveBuild = buildOptions.some((b) => b.label === selectedBuild)
    ? selectedBuild
    : defaultBuild;

  const activeVariant =
    buildOptions.find((b) => b.label === effectiveBuild)?.variant ??
    sizeVariants[0] ??
    validVariants[0];

  function handleSelectMaterial(mat: "SS" | "MS") {
    setSelectedMaterial(mat);
    setSelectedImage(null);
    const nextMatVariants = validVariants.filter((v) => v.frame_material === mat);
    const nextSurfaces = [...new Set(nextMatVariants.map((v) => v.surface_label ?? "Standard"))];
    const nextSurface = nextSurfaces.includes(effectiveSurface)
      ? effectiveSurface
      : (nextSurfaces[0] ?? "Standard");
    setSelectedSurface(nextSurface);

    const nextSurfVariants = nextMatVariants.filter(
      (v) => (v.surface_label ?? "Standard") === nextSurface
    );
    const nextSizes = [...new Set(nextSurfVariants.map((v) => v.size_code))];
    const nextSize = nextSizes.includes(effectiveSize)
      ? effectiveSize
      : (nextSizes[0] ?? "STANDARD");
    setSelectedSize(nextSize);

    const nextSizeVariants = nextSurfVariants.filter((v) => v.size_code === nextSize);
    const nextBuilds = BUILD_ORDER.filter((label) =>
      nextSizeVariants.some((v) => v.build_category_label === label)
    );
    const nextBuild = nextBuilds.includes(effectiveBuild)
      ? effectiveBuild
      : nextBuilds.includes("Standard")
        ? "Standard"
        : (nextBuilds[0] ?? "Standard");
    setSelectedBuild(nextBuild);
  }

  function handleSelectSurface(surf: string, surfacePhoto: string | null) {
    setSelectedSurface(surf);
    setSelectedImage(surfacePhoto);
    const nextSurfVariants = materialVariants.filter(
      (v) => (v.surface_label ?? "Standard") === surf
    );
    const nextSizes = [...new Set(nextSurfVariants.map((v) => v.size_code))];
    const nextSize = nextSizes.includes(effectiveSize)
      ? effectiveSize
      : (nextSizes[0] ?? "STANDARD");
    setSelectedSize(nextSize);

    const nextSizeVariants = nextSurfVariants.filter((v) => v.size_code === nextSize);
    const nextBuilds = BUILD_ORDER.filter((label) =>
      nextSizeVariants.some((v) => v.build_category_label === label)
    );
    const nextBuild = nextBuilds.includes(effectiveBuild)
      ? effectiveBuild
      : nextBuilds.includes("Standard")
        ? "Standard"
        : (nextBuilds[0] ?? "Standard");
    setSelectedBuild(nextBuild);
  }

  const surfaceSectionTitle = getPublicSurfaceSectionTitle(
    product.product_type,
    product.category
  );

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
    // Prefetch alternate material main image so MS/SS switching is instant
    const altUrl =
      selectedMaterial === "MS" ? product.ss_main_image_url : product.ms_main_image_url;
    if (altUrl && typeof window !== "undefined") {
      const img = new window.Image();
      img.src = altUrl;
    }
  }, [initialPrices, initialSchedules, defaultQty, catalogRevision, selectedMaterial, product.ss_main_image_url, product.ms_main_image_url]);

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

  const shortTitle = simplifyProductName(product.seo_h1 || product.name, materials);
  const displayTitle = resolveMaterialConsistentTitle(
    shortTitle,
    selectedMaterial
  );
  const materialLabel = formatMaterialLabel(selectedMaterial);
  const realSurfaces = surfaces.filter((s) => s !== "Standard");

  function whatsappUrl(): string {
    const cleanNumber = whatsappNumber.replace(/[^\d]/g, "");
    const lines = [
      `Hello SANRA LIVING,`,
      `I am interested in the following product:`,
      `Product: ${displayTitle}`,
      `Model: ${product.sku}`,
      `Frame: ${materialLabel}`,
      ...(activeVariant?.surface_label && activeVariant.surface_label !== "Standard"
        ? [`${surfaceSectionTitle}: ${activeVariant.surface_label}`]
        : []),
      ...(sizes.length > 1 || (activeVariant?.size_code && activeVariant.size_code !== "STANDARD")
        ? [`Size: ${activeVariant?.size_label ?? effectiveSize}`]
        : []),
      `Quantity: ${quantity} pcs`,
      ...(activePrice && !activePrice.requires_quote && activePrice.unit_price != null
        ? [
            `Estimated Price: ₹${activePrice.unit_price.toLocaleString("en-IN")} / pc (${activePrice.price_basis === "GST_INCLUSIVE" ? "Incl. GST" : "GST extra"})`,
            `Estimated Total: ₹${(activePrice.total_price ?? 0).toLocaleString("en-IN")}`,
          ]
        : []),
      `Product Link: ${typeof window !== "undefined" ? window.location.href : ""}`,
      `Please confirm the final quotation, availability and delivery charges.`,
      `Thank you.`,
    ];
    return `https://wa.me/${cleanNumber}?text=${encodeURIComponent(lines.join("\n"))}`;
  }

  return (
    <div data-variant-configurator className="space-y-8 sm:space-y-10 pb-12 sm:pb-0">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
        {/* Product Photograph & Gallery */}
        <div className="lg:col-span-6 lg:sticky lg:top-24 space-y-3">
          <div className="relative border border-[var(--line)] bg-white aspect-square p-3">
            <WatermarkedImage
              src={activeImage}
              alt={`${product.image_alt_text || displayTitle} (${materialLabel})`}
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
                  className={`w-16 h-16 min-h-[44px] border bg-white shrink-0 p-1 ${
                    activeImage === img
                      ? "border-[var(--ink)] ring-1 ring-[var(--ink)]"
                      : "border-[var(--line)]"
                  }`}
                >
                  <WatermarkedImage
                    src={img}
                    alt={displayTitle}
                    aspectRatio="square"
                    objectFit="contain"
                    sizes="64px"
                  />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Right: Simple Showroom Configuration */}
        <div className="lg:col-span-6 space-y-5">
          <div>
            <p className="text-xs font-medium text-[var(--muted)] uppercase tracking-wider">
              {product.category} · <span className="font-mono text-[var(--ink)]">{product.sku}</span>
            </p>
            <h1 className="text-[19px] sm:text-[22px] lg:text-[25px] font-bold leading-snug tracking-tight text-[var(--ink)] mt-1.5">
              {displayTitle}
            </h1>
          </div>

          {/* Price per piece */}
          <div className="p-4 border border-[var(--line)] bg-white space-y-1">
            {loadingPrices && !activePrice ? (
              <p className="text-sm font-medium text-[var(--muted)]">
                Loading price...
              </p>
            ) : activePrice &&
              !activePrice.requires_quote &&
              activePrice.unit_price != null ? (
              <>
                <div className="flex flex-wrap items-baseline gap-2">
                  <span className="text-2xl sm:text-3xl font-bold text-[var(--ink)]">
                    ₹{activePrice.unit_price.toLocaleString("en-IN")}
                  </span>
                  <span className="text-sm text-[var(--muted)]">/ piece</span>
                </div>
                <p className="text-xs text-[var(--muted)]">
                  {activePrice.price_basis === "GST_INCLUSIVE"
                    ? `Incl. ${activePrice.gst_rate ?? 18}% GST`
                    : "GST extra"}
                  {" · "}
                  {activePrice.availability === "IN_STOCK"
                    ? "Ready Stock"
                    : "Made to order"}
                  {moqQty != null && moqQty > 1 ? ` · Min ${moqQty} pcs` : ""}
                </p>
              </>
            ) : (
              <div className="flex items-start gap-2.5">
                <AlertCircle className="w-4 h-4 text-[var(--rust)] shrink-0 mt-0.5" />
                <div>
                  <p className="text-sm font-semibold text-[var(--ink)]">
                    Quotation on Request
                  </p>
                  <p className="text-xs text-[var(--muted)] mt-0.5">
                    {isSpecialBulk
                      ? `Orders of ${specialQuoteQty}+ pieces qualify for custom bulk pricing.`
                      : activePrice?.quote_reason === "BELOW_MOQ" && moqQty
                        ? `Minimum order is ${moqQty} pieces. Request a custom quote for ${quantity} piece(s).`
                        : "Request a direct factory quotation on WhatsApp."}
                  </p>
                </div>
              </div>
            )}
          </div>

          {/* Frame Material (only show selector if > 1 material) */}
          {materials.length > 1 ? (
            <div className="space-y-2">
              <label className="block text-xs font-semibold uppercase tracking-wider text-[var(--muted)]">
                Frame Material
              </label>
              <div className="grid grid-cols-2 gap-2.5">
                {materials.map((mat) => {
                  const isSelected = selectedMaterial === mat;
                  return (
                    <button
                      key={mat}
                      type="button"
                      aria-pressed={isSelected}
                      onClick={() => handleSelectMaterial(mat)}
                      className={`min-h-[44px] px-4 py-2.5 border text-left text-sm font-semibold transition-colors cursor-pointer ${
                        isSelected
                          ? "border-black bg-black text-white"
                          : "border-neutral-300 bg-white text-neutral-900 hover:border-black"
                      }`}
                    >
                      {formatMaterialLabel(mat)}
                    </button>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="text-sm text-[var(--ink)]">
              <span className="text-[var(--muted)]">Frame Material: </span>
              <span className="font-medium">{materialLabel}</span>
            </div>
          )}

          {/* Seat or Tabletop Material (only show selector if > 1 real material option) */}
          {realSurfaces.length > 1 ? (
            <div className="space-y-2">
              <label className="block text-xs font-semibold uppercase tracking-wider text-[var(--muted)]">
                {surfaceSectionTitle}
              </label>
              <div className="flex flex-wrap gap-2">
                {realSurfaces.map((surf) => {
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
                      : null) ||
                    null;
                  return (
                    <button
                      key={surf}
                      type="button"
                      aria-pressed={isSelected}
                      onClick={() => handleSelectSurface(surf, surfacePhoto)}
                      className={`min-h-[44px] px-3.5 py-2 border text-sm font-semibold transition-colors cursor-pointer ${
                        isSelected
                          ? "border-black bg-black text-white"
                          : "border-neutral-300 bg-white text-neutral-900 hover:border-black"
                      }`}
                    >
                      {surf}
                    </button>
                  );
                })}
              </div>
            </div>
          ) : realSurfaces.length === 1 ? (
            <div className="text-sm text-[var(--ink)]">
              <span className="text-[var(--muted)]">{surfaceSectionTitle}: </span>
              <span className="font-medium">{realSurfaces[0]}</span>
            </div>
          ) : null}

          {/* Size (only show selector if > 1 size) */}
          {sizes.length > 1 ? (
            <div className="space-y-2">
              <label className="block text-xs font-semibold uppercase tracking-wider text-[var(--muted)]">
                Size
              </label>
              <div className="flex flex-wrap gap-2">
                {sizes.map((s) => {
                  const isSelected = effectiveSize === s.code;
                  return (
                    <button
                      key={s.code}
                      type="button"
                      aria-pressed={isSelected}
                      onClick={() => setSelectedSize(s.code)}
                      className={`min-h-[44px] px-3.5 py-2 border text-sm font-semibold transition-colors cursor-pointer ${
                        isSelected
                          ? "border-black bg-black text-white"
                          : "border-neutral-300 bg-white text-neutral-900 hover:border-black"
                      }`}
                    >
                      {s.label}
                    </button>
                  );
                })}
              </div>
            </div>
          ) : sizes.length === 1 && sizes[0].code !== "STANDARD" ? (
            <div className="text-sm text-[var(--ink)]">
              <span className="text-[var(--muted)]">Size: </span>
              <span className="font-medium">{sizes[0].label}</span>
            </div>
          ) : null}

          {/* Quantity & Live Total */}
          <div className="space-y-2">
            <label
              htmlFor="variant-qty"
              className="block text-xs font-semibold uppercase tracking-wider text-[var(--muted)]"
            >
              Quantity
            </label>
            <div className="flex flex-wrap items-center gap-4">
              <div className="inline-flex items-center border border-[var(--line)] bg-white">
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  className="w-11 h-11 text-base font-bold text-[var(--ink)] hover:bg-[var(--paper)] cursor-pointer"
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
                  className="w-16 h-11 text-center text-sm font-bold border-x border-[var(--line)] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.min(10000, q + 1))}
                  className="w-11 h-11 text-base font-bold text-[var(--ink)] hover:bg-[var(--paper)] cursor-pointer"
                  aria-label="Increase quantity"
                >
                  +
                </button>
              </div>
              {activePrice && !activePrice.requires_quote && activePrice.total_price != null && (
                <div className="text-sm font-semibold text-[var(--ink)]">
                  Total: ₹{activePrice.total_price.toLocaleString("en-IN")}{" "}
                  <span className="text-xs font-normal text-[var(--muted)]">
                    {activePrice.price_basis === "GST_INCLUSIVE"
                      ? "(Incl. GST)"
                      : "+ applicable GST"}
                  </span>
                </div>
              )}
            </div>
          </div>

          {/* Primary WhatsApp CTA */}
          <div className="space-y-2.5 pt-1">
            <a
              href={whatsappUrl()}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 px-5 py-3 bg-[var(--ink)] text-white text-sm font-semibold hover:bg-[#313533] transition-colors"
            >
              <MessageSquare className="w-4 h-4" />
              Get WhatsApp Quote
            </a>

            <button
              type="button"
              onClick={handleAddToEnquiryList}
              className="w-full min-h-[42px] inline-flex items-center justify-center gap-2 px-4 py-2 border border-[var(--line)] bg-white text-[var(--ink)] text-xs font-medium hover:border-[var(--ink)] transition-colors"
            >
              {addedToList ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-600" />
                  Added to Enquiry List
                </>
              ) : (
                <>
                  <Plus className="w-3.5 h-3.5" />
                  Add to Enquiry List (for multi-product quotes)
                </>
              )}
            </button>
          </div>

          {/* Optional Collapsed Customization (only when multiple build grades exist) */}
          {buildOptions.length > 1 && (
            <details className="border border-[var(--line)] bg-white">
              <summary className="flex items-center justify-between px-4 py-3 text-xs font-semibold uppercase tracking-wider text-[var(--ink)] cursor-pointer list-none">
                <span>Customize This Product (Build Grade: {effectiveBuild})</span>
                <ChevronDown className="w-4 h-4 text-[var(--muted)]" />
              </summary>
              <div className="p-4 pt-0 space-y-2 border-t border-[var(--line)]">
                <p className="text-xs text-[var(--muted)] pt-3">
                  Select a structural build grade if your project requires a lighter or heavier frame specification.
                </p>
                <div className="space-y-2">
                  {buildOptions.map(({ label, variant }) => {
                    const bp = priceForVariant(variant.id);
                    const isSelected = activeVariant?.id === variant.id;
                    return (
                      <button
                        key={variant.id}
                        type="button"
                        aria-pressed={isSelected}
                        onClick={() => setSelectedBuild(label)}
                        className={`w-full p-3 border text-left transition-colors flex items-center justify-between gap-3 cursor-pointer ${
                          isSelected
                            ? "border-black bg-black text-white"
                            : "border-neutral-300 bg-white text-neutral-900 hover:border-black"
                        }`}
                      >
                        <div>
                          <span className="block text-xs font-semibold">
                            {label}
                          </span>
                          <span className={`block text-[11px] ${isSelected ? "text-neutral-300" : "text-[var(--muted)]"}`}>
                            {BUILD_DESCRIPTIONS[label]}
                          </span>
                        </div>
                        <span className="text-xs font-bold shrink-0">
                          {bp && !bp.requires_quote && bp.unit_price != null
                            ? `₹${bp.unit_price.toLocaleString("en-IN")}`
                            : "Quote"}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </details>
          )}
        </div>
      </div>

      {/* Compact Collapsible Information Sections */}
      <div className="border-t border-[var(--line)] divide-y divide-[var(--line)]">
        <details open className="py-4 group">
          <summary className="flex items-center justify-between text-sm font-semibold text-[var(--ink)] cursor-pointer list-none">
            <span>Product Details</span>
            <ChevronDown className="w-4 h-4 text-[var(--muted)] group-open:rotate-180 transition-transform" />
          </summary>
          <div className="pt-3 space-y-2 text-sm text-[var(--muted)] leading-relaxed max-w-3xl">
            {product.short_description && <p>{product.short_description}</p>}
            <p className="text-xs">
              <strong className="text-[var(--ink)]">Model:</strong> {product.sku}
              {" · "}
              <strong className="text-[var(--ink)]">Frame:</strong> {materialLabel}
              {activeVariant?.surface_label && activeVariant.surface_label !== "Standard" && (
                <>
                  {" · "}
                  <strong className="text-[var(--ink)]">{surfaceSectionTitle}:</strong>{" "}
                  {activeVariant.surface_label}
                </>
              )}
              {activeVariant?.finish_label && (
                <>
                  {" · "}
                  <strong className="text-[var(--ink)]">Finish:</strong> {activeVariant.finish_label}
                </>
              )}
            </p>
          </div>
        </details>

        <details className="py-4 group">
          <summary className="flex items-center justify-between text-sm font-semibold text-[var(--ink)] cursor-pointer list-none">
            <span>Dimensions &amp; Specifications</span>
            <ChevronDown className="w-4 h-4 text-[var(--muted)] group-open:rotate-180 transition-transform" />
          </summary>
          <dl className="pt-3 grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
            {dimensionsSummary && (
              <div>
                <dt className="text-[var(--muted)] uppercase tracking-wider text-[10px]">Dimensions</dt>
                <dd className="font-semibold text-[var(--ink)] mt-0.5">{dimensionsSummary}</dd>
              </div>
            )}
            <div>
              <dt className="text-[var(--muted)] uppercase tracking-wider text-[10px]">Build Specification</dt>
              <dd className="font-semibold text-[var(--ink)] mt-0.5">{effectiveBuild}</dd>
            </div>
            <div>
              <dt className="text-[var(--muted)] uppercase tracking-wider text-[10px]">Manufacturer</dt>
              <dd className="font-semibold text-[var(--ink)] mt-0.5">
                Indian Make Steel Industries, Coimbatore
              </dd>
            </div>
          </dl>
        </details>

        <details className="py-4 group">
          <summary className="flex items-center justify-between text-sm font-semibold text-[var(--ink)] cursor-pointer list-none">
            <span>Delivery &amp; Warranty</span>
            <ChevronDown className="w-4 h-4 text-[var(--muted)] group-open:rotate-180 transition-transform" />
          </summary>
          <div className="pt-3 space-y-2 text-xs text-[var(--muted)] max-w-3xl">
            <p>
              <strong className="text-[var(--ink)]">Warranty:</strong> {product.warranty_text}
            </p>
            <p>
              <strong className="text-[var(--ink)]">Dispatch:</strong> Coimbatore &amp; Pan-India
              {activePrice?.lead_time_days != null
                ? ` · Estimated lead time: ${activePrice.lead_time_days} days`
                : ""}
              . GST commercial invoice provided.
            </p>
          </div>
        </details>
      </div>

      {/* Related Products */}
      {relatedProducts.length > 0 && (
        <section className="pt-6 border-t border-[var(--line)]">
          <h2 className="text-base sm:text-lg font-semibold text-[var(--ink)] tracking-tight mb-4">
            Related Products
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {relatedProducts.map((rel) => (
              <Link
                key={rel.sku}
                href={`/products/${encodeURIComponent(rel.sku.toLowerCase())}`}
                className="p-4 border border-[var(--line)] bg-white hover:border-[var(--ink)] transition-colors"
              >
                <p className="text-sm font-semibold text-[var(--ink)]">{rel.name}</p>
                <p className="text-xs font-medium text-[var(--muted)] mt-1.5">
                  {rel.from_price != null
                    ? `From ₹${rel.from_price.toLocaleString("en-IN")} + GST`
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
