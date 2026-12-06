export type FrameMaterial = "MS" | "SS";

export const NEUTRAL_PRODUCT_PLACEHOLDER = "/images/product-placeholder.svg";

export interface MaterialImageSources {
  material: FrameMaterial;
  variantImageUrl?: string | null;
  msMainImage?: string | null;
  ssMainImage?: string | null;
  msGallery?: string[] | null;
  ssGallery?: string[] | null;
  commonGallery?: string[] | null;
  legacyMainImage?: string | null;
  legacyMaterial?: string | null;
  imageReviewRequired?: boolean;
}

function isUsableImage(url: string | null | undefined): url is string {
  return Boolean(url && url.trim() && url !== NEUTRAL_PRODUCT_PLACEHOLDER);
}

/**
 * Resolves the main photo for a specific frame material.
 * Never returns another material's photo.
 */
export function resolveMaterialMainImage(sources: MaterialImageSources): string {
  const specific =
    sources.material === "SS" ? sources.ssMainImage : sources.msMainImage;
  if (isUsableImage(specific)) return specific;

  // Same-material gallery fallback
  const matGallery =
    sources.material === "SS" ? sources.ssGallery : sources.msGallery;
  const firstGallery = (matGallery ?? []).find(isUsableImage);
  if (firstGallery) return firstGallery;

  // Verified legacy fallback: only when not flagged for review and legacy material matches
  if (
    !sources.imageReviewRequired &&
    sources.legacyMaterial?.toUpperCase() === sources.material &&
    isUsableImage(sources.legacyMainImage)
  ) {
    return sources.legacyMainImage;
  }

  return NEUTRAL_PRODUCT_PLACEHOLDER;
}

/**
 * Resolves the primary display image following the priority order:
 * 1. Variant-specific image override
 * 2. Selected frame material main image
 * 3. Verified same-material fallback
 * 4. Neutral product placeholder
 */
export function resolveVariantImage(sources: MaterialImageSources): string {
  if (isUsableImage(sources.variantImageUrl)) {
    return sources.variantImageUrl;
  }
  return resolveMaterialMainImage(sources);
}

/**
 * Resolves the ordered gallery list for a selected frame material:
 * - Variant override (if any)
 * - Selected material's main photo
 * - Selected material's gallery images
 * - Common gallery images (shared across materials)
 * Never includes the other material's main photo or gallery.
 */
export function resolveMaterialGallery(sources: MaterialImageSources): string[] {
  const matMain =
    sources.material === "SS" ? sources.ssMainImage : sources.msMainImage;
  const matGallery =
    sources.material === "SS" ? sources.ssGallery : sources.msGallery;

  const candidates: Array<string | null | undefined> = [
    sources.variantImageUrl,
    matMain,
    ...(matGallery ?? []),
    ...(sources.commonGallery ?? []),
  ];

  // Include verified legacy main image only when no material-specific main exists
  if (
    !isUsableImage(matMain) &&
    !sources.imageReviewRequired &&
    sources.legacyMaterial?.toUpperCase() === sources.material &&
    isUsableImage(sources.legacyMainImage)
  ) {
    candidates.push(sources.legacyMainImage);
  }

  const deduped = [...new Set(candidates.filter(isUsableImage))];
  return deduped.length > 0 ? deduped : [NEUTRAL_PRODUCT_PLACEHOLDER];
}
