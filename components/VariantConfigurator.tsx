"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  Check,
  ChevronDown,
  MessageSquare,
  Plus,
} from "lucide-react";
import WatermarkedImage from "@/components/WatermarkedImage";
import { trackEvent } from "@/lib/analytics";
import { addEnquiryItem } from "@/lib/enquiryBasket";
import { getPublicSurfaceSectionTitle } from "@/lib/admin/variantSetup";
import { formatDimensionsSummary, type DimensionUnitsMap } from "@/lib/dimensions";
import { resolveMaterialGallery, resolveVariantImage } from "@/lib/media/materialImages";
import {
  buildProductQuoteWhatsAppMessage,
  formatCustomerMaterialInfo,
  formatFriendlySizeLabel,
  formatMaterialLabel,
  formatQualityOptionLabel,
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
  combo_config?: {
    set_configuration?: string;
    seating_type?: string;
    chair_quantity?: number;
  } | null;
  use_cases?: string[];
  seo_h1?: string | null;
  image_alt_text?: string | null;
}

export interface RelatedCatalogProduct {
  sku: string;
  name: string;
  category: string;
  from_price: number | null;
  main_image_url?: string | null;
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
  Economy: "Budget-conscious commercial configuration.",
  Standard: "Regular-use commercial configuration.",
  "Heavy Duty": "Reinforced heavy-use configuration.",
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
  const minOrderQty = moqQty && moqQty > 1 ? moqQty : 1;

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
          minOrderQty,
          sched.expires_at - 1
        );
        return Boolean(
          evalRes && !evalRes.requires_quote && evalRes.unit_price != null && evalRes.unit_price > 0
        );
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
  }, [variants, product.available_frame_materials, initialSchedules, initialPrices, minOrderQty]);

  // Advertised starting-price variant at minOrderQty so default selection matches catalogue price.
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
        ? evaluatePublicScheduleAtQuantity(sched, minOrderQty, sched.expires_at - 1)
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
  }, [validVariants, initialMaterial, initialSchedules, initialPrices, minOrderQty]);

  // All distinct valid sizes across the product
  const sizes = useMemo(() => {
    const seen = new Map<string, string>();
    for (const v of validVariants) {
      if (!seen.has(v.size_code)) seen.set(v.size_code, v.size_label);
    }
    return [...seen.entries()].map(([code, label]) => ({ code, label }));
  }, [validVariants]);

  const [selectedSize, setSelectedSize] = useState<string>(
    startingPriceVariant?.size_code && sizes.some((s) => s.code === startingPriceVariant.size_code)
      ? startingPriceVariant.size_code
      : (sizes[0]?.code ?? "STANDARD")
  );
  const effectiveSize = sizes.some((s) => s.code === selectedSize)
    ? selectedSize
    : (sizes[0]?.code ?? "STANDARD");

  const sizePool = useMemo(
    () => validVariants.filter((v) => v.size_code === effectiveSize),
    [validVariants, effectiveSize]
  );

  // Frame materials available for the active product & active size
  const allMaterials = useMemo(
    () =>
      (["SS", "MS"] as const).filter((mat) =>
        validVariants.some((v) => v.frame_material === mat)
      ),
    [validVariants]
  );

  const materialsForSize = useMemo(
    () =>
      (["SS", "MS"] as const).filter((mat) =>
        sizePool.some((v) => v.frame_material === mat)
      ),
    [sizePool]
  );

  const hasMsProductPhoto = Boolean(
    (product.ms_main_image_url && !product.ms_main_image_url.includes("product-placeholder.svg")) ||
      product.ms_gallery_images?.some((u) => u && !u.includes("product-placeholder.svg"))
  );
  const hasSsProductPhoto = Boolean(
    (product.ss_main_image_url && !product.ss_main_image_url.includes("product-placeholder.svg")) ||
      product.ss_gallery_images?.some((u) => u && !u.includes("product-placeholder.svg"))
  );

  const defaultMaterial = useMemo<"SS" | "MS">(() => {
    if (initialMaterial && materialsForSize.includes(initialMaterial)) return initialMaterial;
    if (materialsForSize.includes("MS") && (hasMsProductPhoto || !hasSsProductPhoto)) {
      return "MS";
    }
    if (
      startingPriceVariant &&
      materialsForSize.includes(startingPriceVariant.frame_material)
    ) {
      return startingPriceVariant.frame_material;
    }
    const prodDefault = product.frame_material === "SS" ? "SS" : "MS";
    if (materialsForSize.includes(prodDefault)) return prodDefault;
    return materialsForSize[0] ?? allMaterials[0] ?? "MS";
  }, [
    initialMaterial,
    startingPriceVariant,
    materialsForSize,
    allMaterials,
    product.frame_material,
    hasMsProductPhoto,
    hasSsProductPhoto,
  ]);

  const [selectedMaterial, setSelectedMaterial] = useState<"SS" | "MS">(defaultMaterial);
  const effectiveMaterial: "SS" | "MS" = materialsForSize.includes(selectedMaterial)
    ? selectedMaterial
    : defaultMaterial;

  const materialSizeVariants = useMemo(
    () => sizePool.filter((v) => v.frame_material === effectiveMaterial),
    [sizePool, effectiveMaterial]
  );

  // Surface quality options genuinely available for active size + frame material
  const qualityOptions = useMemo(() => {
    const map = new Map<
      string,
      {
        rawLabel: string;
        qualityLabel: string;
        surfaceCode: string | null;
        materialFamily: string | null;
        surfacePhoto: string | null;
        publicDescription: string | null;
      }
    >();
    for (const v of materialSizeVariants) {
      const rawLabel = v.surface_label ?? "Standard";
      if (map.has(rawLabel)) continue;
      const surfacePhoto =
        v.variant_image_url ||
        (v.surface_code ? product.top_category_images?.[v.surface_code] : null) ||
        (v.surface_material_family
          ? product.top_category_images?.[v.surface_material_family]
          : null) ||
        null;
      map.set(rawLabel, {
        rawLabel,
        qualityLabel: formatQualityOptionLabel(v.surface_code, rawLabel),
        surfaceCode: v.surface_code ?? null,
        materialFamily: v.surface_material_family ?? null,
        surfacePhoto,
        publicDescription: v.surface_public_description ?? null,
      });
    }
    const entries = [...map.values()];
    const real = entries.filter((e) => e.rawLabel !== "Standard");
    return real.length > 0 ? real : entries;
  }, [materialSizeVariants, product.top_category_images]);

  const [selectedSurface, setSelectedSurface] = useState<string>(
    startingPriceVariant?.surface_label &&
      qualityOptions.some((q) => q.rawLabel === startingPriceVariant.surface_label)
      ? startingPriceVariant.surface_label
      : (qualityOptions[0]?.rawLabel ?? "Standard")
  );
  const effectiveSurfaceObj =
    qualityOptions.find((q) => q.rawLabel === selectedSurface) ?? qualityOptions[0];
  const effectiveSurface = effectiveSurfaceObj?.rawLabel ?? "Standard";

  const surfaceVariants = useMemo(
    () =>
      materialSizeVariants.filter(
        (v) => (v.surface_label ?? "Standard") === effectiveSurface
      ),
    [materialSizeVariants, effectiveSurface]
  );

  const buildOptions = useMemo(() => {
    return BUILD_ORDER.flatMap((label) => {
      const match = surfaceVariants.find((v) => v.build_category_label === label);
      return match ? [{ label, variant: match }] : [];
    });
  }, [surfaceVariants]);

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
    surfaceVariants[0] ??
    validVariants[0];

  function handleSelectSize(nextSizeCode: string) {
    setSelectedSize(nextSizeCode);
    setSelectedImage(null);
    const nextSizePool = validVariants.filter((v) => v.size_code === nextSizeCode);
    const nextMat = nextSizePool.some((v) => v.frame_material === effectiveMaterial)
      ? effectiveMaterial
      : (nextSizePool[0]?.frame_material ?? "MS");
    setSelectedMaterial(nextMat);

    const nextMatPool = nextSizePool.filter((v) => v.frame_material === nextMat);
    const nextSurfaces = [...new Set(nextMatPool.map((v) => v.surface_label ?? "Standard"))];
    const nextSurface = nextSurfaces.includes(effectiveSurface)
      ? effectiveSurface
      : (nextSurfaces[0] ?? "Standard");
    setSelectedSurface(nextSurface);

    const nextSurfPool = nextMatPool.filter(
      (v) => (v.surface_label ?? "Standard") === nextSurface
    );
    const nextBuilds = BUILD_ORDER.filter((label) =>
      nextSurfPool.some((v) => v.build_category_label === label)
    );
    setSelectedBuild(
      nextBuilds.includes(effectiveBuild)
        ? effectiveBuild
        : nextBuilds.includes("Standard")
          ? "Standard"
          : (nextBuilds[0] ?? "Standard")
    );
  }

  function handleSelectMaterial(mat: "SS" | "MS") {
    setSelectedMaterial(mat);
    setSelectedImage(null);
    const nextMatPool = sizePool.filter((v) => v.frame_material === mat);
    const nextSurfaces = [...new Set(nextMatPool.map((v) => v.surface_label ?? "Standard"))];
    const nextSurface = nextSurfaces.includes(effectiveSurface)
      ? effectiveSurface
      : (nextSurfaces[0] ?? "Standard");
    setSelectedSurface(nextSurface);

    const nextSurfPool = nextMatPool.filter(
      (v) => (v.surface_label ?? "Standard") === nextSurface
    );
    const nextBuilds = BUILD_ORDER.filter((label) =>
      nextSurfPool.some((v) => v.build_category_label === label)
    );
    setSelectedBuild(
      nextBuilds.includes(effectiveBuild)
        ? effectiveBuild
        : nextBuilds.includes("Standard")
          ? "Standard"
          : (nextBuilds[0] ?? "Standard")
    );
  }

  function handleSelectSurface(surfRawLabel: string, surfacePhoto: string | null) {
    setSelectedSurface(surfRawLabel);
    setSelectedImage(surfacePhoto);
    const nextSurfPool = materialSizeVariants.filter(
      (v) => (v.surface_label ?? "Standard") === surfRawLabel
    );
    const nextBuilds = BUILD_ORDER.filter((label) =>
      nextSurfPool.some((v) => v.build_category_label === label)
    );
    setSelectedBuild(
      nextBuilds.includes(effectiveBuild)
        ? effectiveBuild
        : nextBuilds.includes("Standard")
          ? "Standard"
          : (nextBuilds[0] ?? "Standard")
    );
  }

  const surfaceSectionTitle = getPublicSurfaceSectionTitle(
    product.product_type,
    product.category
  );

  // Direct quantity input (defaults to MOQ; quantities below MOQ open custom quote path)
  const [qtyInput, setQtyInput] = useState<string>(String(minOrderQty));
  const parsedQty = Number(qtyInput);
  const quantity =
    Number.isFinite(parsedQty) && parsedQty >= 1
      ? Math.min(10000, Math.trunc(parsedQty))
      : minOrderQty;
  const isBelowMoq = minOrderQty > 1 && quantity < minOrderQty;

  const [schedulesState, setSchedulesState] = useState<
    Record<string, PublicVariantPriceSchedule>
  >(() => ({ ...(initialSchedules ?? {}) }));
  const [buildPrices, setBuildPrices] = useState<
    Record<string, VariantPriceResponse>
  >(() => {
    const initial: Record<string, VariantPriceResponse> = {};
    if (initialPrices) {
      for (const [vid, val] of Object.entries(initialPrices)) {
        if (val) initial[`${vid}:${val.quantity || minOrderQty}`] = val;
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
      seedVariantPriceCache(initialPrices, minOrderQty, catalogRevision);
    }
    const altUrl =
      effectiveMaterial === "MS" ? product.ss_main_image_url : product.ms_main_image_url;
    if (altUrl && typeof window !== "undefined") {
      const img = new window.Image();
      img.src = altUrl;
    }
  }, [
    initialPrices,
    initialSchedules,
    minOrderQty,
    catalogRevision,
    effectiveMaterial,
    product.ss_main_image_url,
    product.ms_main_image_url,
  ]);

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
      material: effectiveMaterial,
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
    [effectiveMaterial, activeVariant?.variant_image_url, activeSurfacePhoto, product]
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
  const touchStartXRef = useRef<number | null>(null);
  const activeImage =
    selectedImage && gallery.includes(selectedImage)
      ? selectedImage
      : primaryMaterialImage;
  const activeImageIndex = Math.max(0, gallery.indexOf(activeImage));

  function stepGallery(delta: number) {
    if (gallery.length <= 1) return;
    const nextIdx = (activeImageIndex + delta + gallery.length) % gallery.length;
    setSelectedImage(gallery[nextIdx]);
  }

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
    () => [...new Set(materialSizeVariants.map((v) => v.id))],
    [materialSizeVariants]
  );

  const siblingMaterialVariantIds = useMemo(() => {
    const siblingMat = effectiveMaterial === "SS" ? "MS" : "SS";
    return variants
      .filter(
        (v) =>
          v.frame_material === siblingMat &&
          v.size_code === effectiveSize &&
          ((v.surface_label ?? "Standard") === effectiveSurface ||
            variants.every(
              (x) =>
                x.frame_material !== siblingMat ||
                (x.surface_label ?? "Standard") !== effectiveSurface
            ))
      )
      .slice(0, 6)
      .map((v) => v.id);
  }, [variants, effectiveMaterial, effectiveSize, effectiveSurface]);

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

  // Never let outdated seo_h1 override the authoritative clean product display name.
  const shortTitle = simplifyProductName(product.name, allMaterials);
  const displayTitle = resolveMaterialConsistentTitle(shortTitle, effectiveMaterial);
  const materialLabel = formatMaterialLabel(effectiveMaterial);
  const realQualities = qualityOptions.filter((q) => q.rawLabel !== "Standard");
  const hasRealQuality =
    Boolean(activeVariant?.surface_label) &&
    activeVariant?.surface_label !== "Standard";
  const selectedQualityLabel = hasRealQuality
    ? formatQualityOptionLabel(activeVariant?.surface_code, activeVariant?.surface_label)
    : null;
  const actualMaterialSpec = hasRealQuality
    ? `${materialLabel} Frame · ${activeVariant?.surface_label}`
    : `${materialLabel} Frame`;
  const hasRealSizes =
    sizes.length > 1 || (sizes.length === 1 && sizes[0].code !== "STANDARD");
  const selectedSizeDisplay =
    activeVariant?.size_label && activeVariant.size_code !== "STANDARD"
      ? formatFriendlySizeLabel(activeVariant.size_code, activeVariant.size_label)
      : dimensionsSummary || activeVariant?.size_label || "Standard";
  const hasValidUnitPrice = Boolean(
    activePrice &&
      !activePrice.requires_quote &&
      !isBelowMoq &&
      activePrice.unit_price != null &&
      activePrice.unit_price > 0
  );
  const comboSummary =
    product.combo_config?.set_configuration?.trim() ||
    (product.combo_config?.chair_quantity && product.combo_config.chair_quantity > 0
      ? `1 Table + ${product.combo_config.chair_quantity} ${product.combo_config.seating_type || "Chairs"}`
      : null);

  function priceForQualityOption(surfaceRawLabel: string): VariantPriceResponse | undefined {
    const matches = materialSizeVariants.filter(
      (v) => (v.surface_label ?? "Standard") === surfaceRawLabel
    );
    const preferred =
      matches.find((v) => v.build_category_label === effectiveBuild) ??
      matches.find((v) => v.build_category_label === "Standard") ??
      matches[0];
    return preferred ? priceForVariant(preferred.id) : undefined;
  }

  function frameThumbFor(mat: "MS" | "SS"): string | null {
    const url = mat === "SS" ? product.ss_main_image_url : product.ms_main_image_url;
    if (url && !url.includes("product-placeholder.svg")) return url;
    const gal = mat === "SS" ? product.ss_gallery_images : product.ms_gallery_images;
    const first = gal?.find((u) => u && !u.includes("product-placeholder.svg"));
    if (first) return first;
    if (
      !product.image_review_required &&
      product.frame_material?.toUpperCase() === mat &&
      product.main_image_url &&
      !product.main_image_url.includes("product-placeholder.svg")
    ) {
      return product.main_image_url;
    }
    return null;
  }

  function handleAddToEnquiryList() {
    if (!activeVariant) return;
    addEnquiryItem({
      sku: product.sku,
      name: displayTitle,
      variant_id: activeVariant.id,
      variant_code: activeVariant.variant_code,
      frame_material: materialLabel,
      build_category: activeVariant.build_category_label,
      surface: activeVariant.surface_label,
      surface_code: activeVariant.surface_code ?? null,
      size: selectedSizeDisplay,
      quantity,
      unit_price: hasValidUnitPrice ? activePrice?.unit_price ?? null : null,
      price_basis: hasValidUnitPrice ? activePrice?.price_basis ?? null : null,
      gst_rate: hasValidUnitPrice ? activePrice?.gst_rate ?? null : null,
      image_url: activeImage,
      product_url: `${window.location.origin}/products/${encodeURIComponent(product.sku.toLowerCase())}?material=${effectiveMaterial}`,
      added_at: new Date().toISOString(),
    });
    trackEvent("add_to_enquiry_list", {
      sku: product.sku,
      variant_code: activeVariant.variant_code,
      quantity,
      below_moq: isBelowMoq,
      currency: "INR",
      items: [
        {
          item_id: product.sku,
          item_name: displayTitle,
          item_category: product.category,
          item_variant: activeVariant.variant_code,
          quantity,
        },
      ],
    });
    setAddedToList(true);
    setTimeout(() => setAddedToList(false), 2500);
  }

  const lastViewedSkuRef = useRef<string | null>(null);
  const lastTrackedVariantRef = useRef<string | null>(null);
  useEffect(() => {
    if (lastViewedSkuRef.current === product.sku) return;
    lastViewedSkuRef.current = product.sku;
    trackEvent("view_item", {
      sku: product.sku,
      category: product.category,
      material: effectiveMaterial,
      currency: "INR",
      items: [
        {
          item_id: product.sku,
          item_name: displayTitle,
          item_category: product.category,
          item_variant: activeVariant?.variant_code ?? effectiveMaterial,
        },
      ],
    });
  }, [product.sku, product.category, displayTitle, effectiveMaterial, activeVariant?.variant_code]);

  useEffect(() => {
    if (!activeVariant) return;
    if (lastTrackedVariantRef.current && lastTrackedVariantRef.current !== activeVariant.id) {
      trackEvent("select_variant", {
        sku: product.sku,
        variant_code: activeVariant.variant_code,
        material: effectiveMaterial,
        size: activeVariant.size_code,
      });
    }
    lastTrackedVariantRef.current = activeVariant.id;
  }, [activeVariant, product.sku, effectiveMaterial]);

  function whatsappUrl(): string {
    const cleanNumber = whatsappNumber.replace(/[^\d]/g, "");
    const message = buildProductQuoteWhatsAppMessage({
      productName: displayTitle,
      sku: product.sku,
      variantSku: activeVariant?.variant_code ?? null,
      sizeLabel: hasRealSizes || dimensionsSummary ? selectedSizeDisplay : null,
      qualityLabel: selectedQualityLabel,
      actualMaterial: actualMaterialSpec,
      quantity,
      isBelowMoq,
      moqQty: minOrderQty,
      unitPrice:
        activePrice && !activePrice.requires_quote && !isBelowMoq
          ? activePrice.unit_price
          : null,
      totalPrice:
        activePrice && !activePrice.requires_quote && !isBelowMoq
          ? activePrice.total_price
          : null,
      priceBasis: activePrice?.price_basis ?? null,
      productUrl: typeof window !== "undefined" ? window.location.href : "",
    });
    return `https://wa.me/${cleanNumber}?text=${encodeURIComponent(message)}`;
  }

  return (
    <div data-variant-configurator className="space-y-8 sm:space-y-10 pb-28 md:pb-8">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 sm:gap-8 lg:gap-12 items-start">
        {/* 1. Large Product Image & Swipeable Gallery */}
        <div className="lg:col-span-6 lg:sticky lg:top-24 space-y-3">
          <div
            className="relative border border-[var(--line)] bg-[#F6F5F1] p-3 sm:p-5 select-none touch-pan-y"
            onTouchStart={(e) => {
              touchStartXRef.current = e.touches[0]?.clientX ?? null;
            }}
            onTouchEnd={(e) => {
              const startX = touchStartXRef.current;
              touchStartXRef.current = null;
              if (startX == null || gallery.length <= 1) return;
              const endX = e.changedTouches[0]?.clientX ?? startX;
              const diff = startX - endX;
              if (Math.abs(diff) > 40) stepGallery(diff > 0 ? 1 : -1);
            }}
          >
            <WatermarkedImage
              src={activeImage}
              alt={`${product.image_alt_text || displayTitle} (${materialLabel})`}
              aspectRatio="square"
              objectFit="contain"
              sizes="(max-width: 1024px) 100vw, 50vw"
              priority
              className="bg-transparent"
            />
            {gallery.length > 1 && (
              <div className="absolute inset-x-2 bottom-2 flex items-center justify-between pointer-events-none">
                <button
                  type="button"
                  aria-label="Previous image"
                  onClick={() => stepGallery(-1)}
                  className="pointer-events-auto w-9 h-9 bg-white/90 border border-[var(--line)] text-[#111111] text-base font-bold flex items-center justify-center hover:border-[#111111] cursor-pointer"
                >
                  ‹
                </button>
                <span className="px-2 py-0.5 bg-white/90 border border-[var(--line)] text-[11px] font-semibold text-[#111111]">
                  {activeImageIndex + 1} / {gallery.length}
                </span>
                <button
                  type="button"
                  aria-label="Next image"
                  onClick={() => stepGallery(1)}
                  className="pointer-events-auto w-9 h-9 bg-white/90 border border-[var(--line)] text-[#111111] text-base font-bold flex items-center justify-center hover:border-[#111111] cursor-pointer"
                >
                  ›
                </button>
              </div>
            )}
          </div>
          {gallery.length > 1 && (
            <div className="flex gap-2.5 overflow-x-auto pb-1">
              {gallery.map((img) => (
                <button
                  key={img}
                  type="button"
                  onClick={() => setSelectedImage(img)}
                  className={`w-16 h-16 min-h-[44px] border bg-[#F6F5F1] shrink-0 p-1 transition-colors cursor-pointer ${
                    activeImage === img
                      ? "border-[#111111] ring-1 ring-[#111111]"
                      : "border-[var(--line)] hover:border-[#111111]"
                  }`}
                >
                  <WatermarkedImage
                    src={img}
                    alt={displayTitle}
                    aspectRatio="square"
                    objectFit="contain"
                    sizes="64px"
                    className="bg-transparent"
                  />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Right Column: Clean Mobile-First Selection Sequence */}
        <div className="lg:col-span-6 space-y-5">
          {/* 2. Short Product Title */}
          <div className="space-y-1.5">
            <h1 className="text-2xl sm:text-[28px] lg:text-[32px] font-bold leading-tight tracking-tight text-[#111111]">
              {displayTitle}
            </h1>
            {comboSummary && (
              <p className="text-sm font-semibold text-[#111111]">
                Includes: {comboSummary}
              </p>
            )}
          </div>

          {/* 3. Current Selected Price */}
          <div className="py-3.5 border-y border-[var(--line)] space-y-1">
            {loadingPrices && !activePrice ? (
              <p className="text-sm font-medium text-[var(--muted)]">
                Calculating price...
              </p>
            ) : hasValidUnitPrice && activePrice?.unit_price != null ? (
              <>
                <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
                  <span className="text-3xl sm:text-4xl font-bold text-[#111111] tracking-tight">
                    ₹{activePrice.unit_price.toLocaleString("en-IN")}
                  </span>
                  <span className="text-sm font-medium text-[var(--muted)]">/ piece</span>
                  {(buildOptions.length > 1 || effectiveBuild !== "Standard") && (
                    <span className="text-xs font-semibold px-2 py-0.5 border border-[var(--line)] bg-[#F6F5F1] text-[#111111]">
                      {effectiveBuild} Build
                    </span>
                  )}
                </div>
                <p className="text-xs text-[var(--muted)]">
                  {activePrice.price_basis === "GST_INCLUSIVE"
                    ? `Incl. ${activePrice.gst_rate ?? 18}% GST`
                    : "GST extra"}
                  {" · "}
                  {activePrice.availability === "IN_STOCK" ? "In stock" : "Made to order"}
                  {activePrice.lead_time_days
                    ? ` · ${activePrice.lead_time_days}d dispatch`
                    : ""}
                  {activeVariant ? ` · ${activeVariant.variant_code}` : ""}
                </p>
              </>
            ) : (
              <div className="flex items-start gap-2.5">
                <AlertCircle className="w-4 h-4 text-[var(--rust)] shrink-0 mt-0.5" />
                <div>
                  <p className="text-base font-bold text-[#111111]">
                    {isBelowMoq
                      ? "Custom Quotation Required (Below MOQ)"
                      : "Request Quote"}
                  </p>
                  <p className="text-xs text-[var(--muted)] mt-0.5">
                    {isBelowMoq
                      ? `Standard wholesale pricing starts from ${minOrderQty} pcs. Ask on WhatsApp for ${quantity} pcs.`
                      : isSpecialBulk
                        ? `Orders of ${specialQuoteQty}+ pieces qualify for custom bulk pricing.`
                        : "Request a direct factory quotation on WhatsApp."}
                  </p>
                </div>
              </div>
            )}
          </div>

          {/* 4. Smart Frame Material Visual Cards */}
          {allMaterials.length > 1 ? (
            <div className="space-y-2.5">
              <label className="block text-xs font-bold uppercase tracking-wider text-[var(--muted)]">
                Frame Material
              </label>
              <div className="grid grid-cols-2 gap-3">
                {(["MS", "SS"] as const)
                  .filter((mat) => allMaterials.includes(mat))
                  .map((mat) => {
                    const availableForSize = materialsForSize.includes(mat);
                    const isSelected = effectiveMaterial === mat;
                    const thumb = frameThumbFor(mat);
                    return (
                      <button
                        key={mat}
                        type="button"
                        aria-pressed={isSelected}
                        disabled={!availableForSize}
                        onClick={() => handleSelectMaterial(mat)}
                        className={`flex items-center gap-3 p-2.5 border text-left transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                          isSelected
                            ? "border-[#111111] ring-1 ring-[#111111] bg-[#F6F5F1]"
                            : "border-neutral-300 bg-white hover:border-[#111111]"
                        }`}
                      >
                        <div className="w-12 h-12 sm:w-14 sm:h-14 shrink-0 border border-[var(--line)] bg-white overflow-hidden flex items-center justify-center">
                          {thumb ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={thumb}
                              alt={mat === "SS" ? "Stainless Steel frame" : "Mild Steel frame"}
                              className="w-full h-full object-contain"
                            />
                          ) : (
                            <span className="text-[9px] font-semibold text-[var(--muted)] text-center px-1 leading-tight">
                              Photo soon
                            </span>
                          )}
                        </div>
                        <div className="min-w-0">
                          <span className="block text-xs sm:text-sm font-bold tracking-wide text-[#111111]">
                            {mat === "SS" ? "STAINLESS STEEL" : "MILD STEEL"}
                          </span>
                          <span className="block text-[11px] text-[var(--muted)] mt-0.5">
                            {mat === "SS" ? "Silver finish" : "Black finish"}
                          </span>
                        </div>
                      </button>
                    );
                  })}
              </div>
            </div>
          ) : (
            <div className="flex items-center justify-between py-2 border-b border-[var(--line)] text-sm">
              <span className="text-[var(--muted)] font-medium">Frame Material</span>
              <span className="font-semibold text-[#111111]">
                {effectiveMaterial === "SS"
                  ? "Stainless Steel (Silver finish)"
                  : "Mild Steel (Black finish)"}
              </span>
            </div>
          )}

          {/* 5. Size Selection (Tables / Dining Sets / Multi-size) */}
          {sizes.length > 1 ? (
            <div className="space-y-2.5">
              <label className="block text-xs font-bold uppercase tracking-wider text-[var(--muted)]">
                {product.product_type === "TABLE" ? "Table Size" : "Size"}
              </label>
              <div className="grid grid-cols-2 sm:flex sm:flex-wrap gap-2">
                {sizes.map((s) => {
                  const isSelected = effectiveSize === s.code;
                  return (
                    <button
                      key={s.code}
                      type="button"
                      aria-pressed={isSelected}
                      onClick={() => handleSelectSize(s.code)}
                      className={`min-h-[48px] px-4 py-2.5 border text-sm font-semibold transition-colors cursor-pointer ${
                        isSelected
                          ? "border-[#111111] bg-[#111111] text-white"
                          : "border-neutral-300 bg-white text-[#111111] hover:border-[#111111]"
                      }`}
                    >
                      {formatFriendlySizeLabel(s.code, s.label)}
                    </button>
                  );
                })}
              </div>
            </div>
          ) : sizes.length === 1 && sizes[0].code !== "STANDARD" ? (
            <div className="flex items-center justify-between py-2 border-b border-[var(--line)] text-sm">
              <span className="text-[var(--muted)] font-medium">Size</span>
              <span className="font-semibold text-[#111111]">
                {formatFriendlySizeLabel(sizes[0].code, sizes[0].label)}
              </span>
            </div>
          ) : null}

          {/* 6. Beginner-Friendly Seat or Tabletop Material Selection (with Live Price Comparison) */}
          {realQualities.length > 1 ? (
            <div className="space-y-2.5">
              <label className="block text-xs font-bold uppercase tracking-wider text-[var(--muted)]">
                {product.product_type === "CHAIR" ? "Seat Material" : "Tabletop / Surface Material"}
              </label>
              <div className="grid grid-cols-1 gap-2.5">
                {realQualities.map((q) => {
                  const isSelected = effectiveSurface === q.rawLabel;
                  const info = formatCustomerMaterialInfo(q.surfaceCode, q.rawLabel);
                  const optPrice = priceForQualityOption(q.rawLabel);
                  const hasOptPrice = Boolean(
                    optPrice &&
                      !optPrice.requires_quote &&
                      optPrice.unit_price != null &&
                      optPrice.unit_price > 0
                  );
                  return (
                    <button
                      key={q.rawLabel}
                      type="button"
                      aria-pressed={isSelected}
                      onClick={() => handleSelectSurface(q.rawLabel, q.surfacePhoto)}
                      className={`min-h-[60px] px-4 py-3 border flex items-center justify-between gap-3 text-left transition-colors cursor-pointer ${
                        isSelected
                          ? "border-[#111111] ring-1 ring-[#111111] bg-[#F6F5F1]"
                          : "border-neutral-300 bg-white hover:border-[#111111]"
                      }`}
                    >
                      <div className="min-w-0">
                        <span className="block text-sm font-bold tracking-wide text-[#111111]">
                          {info.heading}
                        </span>
                        <span className="block text-xs font-medium text-[#111111] mt-0.5">
                          {info.actualName}
                          {info.subtitle ? (
                            <span className="text-[var(--muted)] font-normal">
                              {" "}· {info.subtitle}
                            </span>
                          ) : null}
                        </span>
                      </div>
                      <span className="shrink-0 text-sm sm:text-base font-bold text-[#111111]">
                        {isBelowMoq
                          ? "Quote"
                          : hasOptPrice && optPrice?.unit_price != null
                            ? `₹${optPrice.unit_price.toLocaleString("en-IN")}`
                            : "Quote"}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          ) : realQualities.length === 1 ? (
            <div className="flex items-center justify-between py-2 border-b border-[var(--line)] text-sm">
              <span className="text-[var(--muted)] font-medium">
                {product.product_type === "CHAIR" ? "Seat Material" : "Tabletop / Surface Material"}
              </span>
              <span className="font-semibold text-[#111111]">
                {formatCustomerMaterialInfo(realQualities[0].surfaceCode, realQualities[0].rawLabel).actualName}
              </span>
            </div>
          ) : null}

          {/* 7. Quantity Selector (MOQ shown only when configured > 1) */}
          <div className="space-y-2">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <label
                htmlFor="variant-qty"
                className="block text-xs font-bold uppercase tracking-wider text-[var(--muted)]"
              >
                Quantity
              </label>
              {minOrderQty > 1 && (
                <span className="text-xs font-semibold text-[#111111]">
                  Minimum order quantity: {minOrderQty} pcs
                </span>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <div className="inline-flex items-center border border-[#111111] bg-white">
                <button
                  type="button"
                  disabled={quantity <= 1}
                  onClick={() => {
                    const next = Math.max(1, quantity - 1);
                    setQtyInput(String(next));
                  }}
                  className="w-12 h-12 text-lg font-bold text-[#111111] hover:bg-[#F6F5F1] disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer"
                  aria-label="Decrease quantity"
                >
                  −
                </button>
                <input
                  id="variant-qty"
                  type="number"
                  min={1}
                  max={10000}
                  value={qtyInput}
                  onChange={(e) => setQtyInput(e.target.value)}
                  onBlur={() => setQtyInput(String(quantity))}
                  className="w-20 h-12 text-center text-base font-bold text-[#111111] border-x border-[var(--line)] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => {
                    const next = Math.min(10000, quantity + 1);
                    setQtyInput(String(next));
                  }}
                  className="w-12 h-12 text-lg font-bold text-[#111111] hover:bg-[#F6F5F1] cursor-pointer"
                  aria-label="Increase quantity"
                >
                  +
                </button>
              </div>
              {isBelowMoq && (
                <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--rust)] font-medium">
                  <span>Custom quote below {minOrderQty} pcs</span>
                  <button
                    type="button"
                    onClick={() => setQtyInput(String(minOrderQty))}
                    className="underline text-[#111111] font-semibold cursor-pointer"
                  >
                    Set to MOQ ({minOrderQty} pcs)
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* 8. Estimated Total */}
          <div className="p-4 border border-[var(--line)] bg-[#F9F8F5] flex flex-wrap items-center justify-between gap-2">
            <div>
              <span className="block text-xs font-bold uppercase tracking-wider text-[var(--muted)]">
                Total Estimated Price
              </span>
              <span className="text-xs text-[var(--muted)]">
                {quantity} pcs ·{" "}
                {activePrice?.price_basis === "GST_INCLUSIVE"
                  ? "Incl. GST"
                  : "+ applicable GST"}
              </span>
            </div>
            <strong className="text-xl sm:text-2xl font-bold text-[#111111] tracking-tight">
              {hasValidUnitPrice && activePrice?.total_price != null && activePrice.total_price > 0
                ? `₹${activePrice.total_price.toLocaleString("en-IN")}`
                : "Request Quote"}
            </strong>
          </div>

          {/* 9. Add to Quote & Green WhatsApp Enquiry */}
          <div className="hidden md:grid grid-cols-1 sm:grid-cols-2 gap-3">
            <button
              type="button"
              onClick={handleAddToEnquiryList}
              className="min-h-[52px] inline-flex items-center justify-center gap-2 px-5 py-3 border border-[#111111] bg-white text-[#111111] text-sm font-semibold hover:bg-[#F6F5F1] transition-colors cursor-pointer"
            >
              {addedToList ? (
                <>
                  <Check className="w-4 h-4 text-emerald-700" />
                  Added to Quote
                </>
              ) : (
                <>
                  <Plus className="w-4 h-4" />
                  Add to Quote
                </>
              )}
            </button>

            <a
              href={whatsappUrl()}
              target="_blank"
              rel="noopener noreferrer"
              data-analytics-handled="true"
              onClick={() =>
                trackEvent("whatsapp_click", {
                  sku: product.sku,
                  variant_code: activeVariant?.variant_code,
                  quantity,
                  below_moq: isBelowMoq,
                })
              }
              className="min-h-[52px] inline-flex items-center justify-center gap-2 px-5 py-3 bg-[#15803d] text-white text-sm font-semibold hover:bg-[#166534] transition-colors"
            >
              <MessageSquare className="w-4 h-4 shrink-0" />
              {isBelowMoq ? "Custom WhatsApp Quote" : "WhatsApp Enquiry"}
            </a>
          </div>
        </div>
      </div>

      {/* Collapsible Advanced Specifications & Delivery/Warranty */}
      <div className="border-t border-[var(--line)] divide-y divide-[var(--line)]">
        <details className="py-4 group">
          <summary className="flex items-center justify-between min-h-[44px] text-sm sm:text-base font-semibold text-[#111111] cursor-pointer list-none">
            <span>Product Specifications &amp; Advanced Details</span>
            <ChevronDown className="w-4 h-4 text-[var(--muted)] group-open:rotate-180 transition-transform" />
          </summary>
          <div className="pt-3 space-y-4 text-sm text-[var(--muted)] leading-relaxed">
            {product.short_description && (
              <p className="max-w-3xl text-[#111111]">{product.short_description}</p>
            )}
            <dl className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 text-xs pt-1">
              <div>
                <dt className="text-[var(--muted)] uppercase tracking-wider text-[10px]">
                  Variant SKU
                </dt>
                <dd className="font-semibold text-[#111111] mt-0.5 font-mono">
                  {activeVariant?.variant_code || product.sku}
                </dd>
              </div>
              <div>
                <dt className="text-[var(--muted)] uppercase tracking-wider text-[10px]">
                  Frame Material
                </dt>
                <dd className="font-semibold text-[#111111] mt-0.5">{materialLabel}</dd>
              </div>
              {hasRealQuality && (
                <div>
                  <dt className="text-[var(--muted)] uppercase tracking-wider text-[10px]">
                    Actual {surfaceSectionTitle}
                  </dt>
                  <dd className="font-semibold text-[#111111] mt-0.5">
                    {activeVariant?.surface_label}
                    {activeVariant?.surface_public_description
                      ? ` — ${activeVariant.surface_public_description}`
                      : ""}
                  </dd>
                </div>
              )}
              {(hasRealSizes || dimensionsSummary) && (
                <div>
                  <dt className="text-[var(--muted)] uppercase tracking-wider text-[10px]">
                    Dimensions / Size
                  </dt>
                  <dd className="font-semibold text-[#111111] mt-0.5">
                    {selectedSizeDisplay}
                  </dd>
                </div>
              )}
              {activeVariant?.finish_label && (
                <div>
                  <dt className="text-[var(--muted)] uppercase tracking-wider text-[10px]">
                    Finish
                  </dt>
                  <dd className="font-semibold text-[#111111] mt-0.5">
                    {activeVariant.finish_label}
                  </dd>
                </div>
              )}
              <div>
                <dt className="text-[var(--muted)] uppercase tracking-wider text-[10px]">
                  Build Specification
                </dt>
                <dd className="font-semibold text-[#111111] mt-0.5">{effectiveBuild}</dd>
              </div>
              <div>
                <dt className="text-[var(--muted)] uppercase tracking-wider text-[10px]">
                  Manufacturer
                </dt>
                <dd className="font-semibold text-[#111111] mt-0.5">
                  Indian Make Steel Industries, Coimbatore
                </dd>
              </div>
            </dl>

            {buildOptions.length > 1 && (
              <div className="pt-3 border-t border-[var(--line)] space-y-2 max-w-xl">
                <p className="text-xs font-semibold uppercase tracking-wider text-[#111111]">
                  Build Grade Options
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {buildOptions.map(({ label, variant }) => {
                    const bp = priceForVariant(variant.id);
                    const isSelected = activeVariant?.id === variant.id;
                    return (
                      <button
                        key={variant.id}
                        type="button"
                        aria-pressed={isSelected}
                        onClick={() => setSelectedBuild(label)}
                        className={`p-3 border text-left transition-colors cursor-pointer ${
                          isSelected
                            ? "border-[#111111] bg-[#111111] text-white"
                            : "border-neutral-300 bg-white text-[#111111] hover:border-[#111111]"
                        }`}
                      >
                        <span className="block text-xs font-semibold">{label}</span>
                        <span
                          className={`block text-[11px] mt-0.5 ${
                            isSelected ? "text-neutral-300" : "text-[var(--muted)]"
                          }`}
                        >
                          {BUILD_DESCRIPTIONS[label]}
                        </span>
                        <span className="block text-xs font-bold mt-1">
                          {bp && !bp.requires_quote && bp.unit_price != null && bp.unit_price > 0
                            ? `₹${bp.unit_price.toLocaleString("en-IN")}`
                            : "Quote"}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </details>

        <details className="py-4 group">
          <summary className="flex items-center justify-between min-h-[44px] text-sm sm:text-base font-semibold text-[#111111] cursor-pointer list-none">
            <span>Delivery &amp; Warranty Information</span>
            <ChevronDown className="w-4 h-4 text-[var(--muted)] group-open:rotate-180 transition-transform" />
          </summary>
          <div className="pt-3 space-y-2 text-xs sm:text-sm text-[var(--muted)] max-w-3xl">
            <p>
              <strong className="text-[#111111]">Warranty:</strong> {product.warranty_text}
            </p>
            <p>
              <strong className="text-[#111111]">Dispatch:</strong> Coimbatore &amp; Pan-India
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
          <h2 className="text-base sm:text-lg font-bold text-[#111111] tracking-tight mb-4">
            Related Products
          </h2>
          <div className="grid grid-cols-2 md:grid-cols-3 gap-3 sm:gap-4">
            {relatedProducts.map((rel) => (
              <Link
                key={rel.sku}
                href={`/products/${encodeURIComponent(rel.sku.toLowerCase())}`}
                className="group flex flex-col border border-[var(--line)] bg-white hover:border-[#111111] transition-colors"
              >
                {rel.main_image_url && (
                  <div className="bg-[#F6F5F1] border-b border-[var(--line)] p-2 sm:p-3">
                    <WatermarkedImage
                      src={rel.main_image_url}
                      alt={rel.name}
                      aspectRatio="square"
                      objectFit="contain"
                      sizes="(max-width: 767px) 46vw, 31vw"
                      className="bg-transparent"
                    />
                  </div>
                )}
                <div className="p-3 sm:p-4 flex-1 flex flex-col justify-between gap-2">
                  <p className="text-xs sm:text-sm font-semibold text-[#111111] line-clamp-2 min-h-[2.25rem] group-hover:underline">
                    {simplifyProductName(rel.name)}
                  </p>
                  <p className="text-xs sm:text-sm font-bold text-[#111111]">
                    {rel.from_price != null && rel.from_price > 0
                      ? `From ₹${rel.from_price.toLocaleString("en-IN")}`
                      : "Request Quote"}
                    {rel.from_price != null && rel.from_price > 0 && (
                      <span className="block text-[11px] font-normal text-[var(--muted)]">
                        GST extra
                      </span>
                    )}
                  </p>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* Sticky Mobile Quotation Bar (exclusive on <md) */}
      <div className="md:hidden fixed inset-x-0 bottom-0 z-40 border-t border-neutral-200 bg-white/95 backdrop-blur-xs px-3 pt-2.5 pb-[max(0.75rem,env(safe-area-inset-bottom))] flex items-center justify-between gap-2 shadow-[0_-4px_20px_rgba(0,0,0,0.08)]">
        <div className="min-w-0 flex-1">
          <p className="text-[10px] text-[var(--muted)] truncate">
            {quantity} pcs ·{" "}
            {activePrice?.price_basis === "GST_INCLUSIVE" ? "Incl. GST" : "GST extra"}
          </p>
          <p className="text-sm font-bold text-[#111111] truncate">
            {hasValidUnitPrice && activePrice?.total_price != null && activePrice.total_price > 0
              ? `₹${activePrice.total_price.toLocaleString("en-IN")}`
              : "Request Quote"}
          </p>
        </div>
        <button
          type="button"
          onClick={handleAddToEnquiryList}
          className="shrink-0 inline-flex items-center justify-center gap-1 min-h-[44px] px-3 py-2 border border-[#111111] bg-white text-[#111111] text-[11px] font-semibold cursor-pointer"
        >
          {addedToList ? <Check className="w-3.5 h-3.5 text-emerald-700" /> : <Plus className="w-3.5 h-3.5" />}
          {addedToList ? "Added" : "Add to Quote"}
        </button>
        <a
          href={whatsappUrl()}
          target="_blank"
          rel="noopener noreferrer"
          data-analytics-handled="true"
          onClick={() =>
            trackEvent("whatsapp_click", {
              sku: product.sku,
              variant_code: activeVariant?.variant_code,
              quantity,
              below_moq: isBelowMoq,
            })
          }
          className="shrink-0 inline-flex items-center justify-center gap-1.5 min-h-[44px] px-3.5 py-2 bg-[#15803d] text-white text-[11px] font-semibold hover:bg-[#166534] transition-colors"
        >
          <MessageSquare className="w-3.5 h-3.5 shrink-0" />
          WhatsApp
        </a>
      </div>
    </div>
  );
}
