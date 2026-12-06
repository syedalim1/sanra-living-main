import { describe, expect, it } from "vitest";
import {
  convertDimension,
  formatDimensionsSummary,
  fromFeet,
  getDimensionLabels,
  toFeet,
} from "@/lib/dimensions";
import {
  NEUTRAL_PRODUCT_PLACEHOLDER,
  resolveMaterialGallery,
  resolveMaterialMainImage,
  resolveVariantImage,
} from "@/lib/media/materialImages";

describe("dimension unit conversion & formatting", () => {
  it("converts between ft, in, cm, and mm without altering physical size", () => {
    expect(convertDimension(4, "ft", "in")).toBe(48);
    expect(convertDimension(48, "in", "ft")).toBe(4);
    expect(convertDimension(1, "ft", "cm")).toBe(30.48);
    expect(convertDimension(1, "ft", "mm")).toBe(304.8);
    expect(convertDimension(1200, "mm", "cm")).toBe(120);
    expect(toFeet(1200, "mm")).toBeCloseTo(3.937, 3);
    expect(fromFeet(toFeet(1200, "mm"), "mm")).toBeCloseTo(1200, 0);
  });

  it("handles optional/empty dimensions gracefully", () => {
    expect(
      formatDimensionsSummary({
        length_ft: null,
        width_ft: null,
        height_ft: null,
      })
    ).toBeNull();

    expect(
      formatDimensionsSummary({
        length_ft: 4,
        width_ft: 2,
        height_ft: null,
        units: { length: "ft", width: "ft", height: "ft" },
      })
    ).toBe("4 × 2 ft");
  });

  it("formats mixed-unit dimensions with category-aware labels", () => {
    expect(getDimensionLabels("CHAIR")).toEqual({
      length: "Depth",
      width: "Width",
      height: "Height",
    });

    const summary = formatDimensionsSummary({
      length_ft: 1.5,
      width_ft: 1.5,
      height_ft: toFeet(750, "mm"),
      units: { length: "ft", width: "ft", height: "mm" },
      productType: "CHAIR",
    });
    expect(summary).toContain("Depth: 1.5 ft");
    expect(summary).toContain("Width: 1.5 ft");
    expect(summary).toContain("Height: 750 mm");
  });
});

describe("material-specific image priority and isolation", () => {
  const baseSources = {
    msMainImage: "/api/media/catalog/products/SKU-1/ms-main-1.webp",
    ssMainImage: "/api/media/catalog/products/SKU-1/ss-main-1.webp",
    msGallery: ["/api/media/catalog/products/SKU-1/ms-gallery-1.webp"],
    ssGallery: ["/api/media/catalog/products/SKU-1/ss-gallery-1.webp"],
    commonGallery: ["/api/media/catalog/products/SKU-1/common-1.webp"],
  };

  it("resolves variant override > material main > same-material fallback > neutral placeholder", () => {
    expect(
      resolveVariantImage({
        ...baseSources,
        material: "MS",
        variantImageUrl: "/api/media/catalog/products/SKU-1/variant-override.webp",
      })
    ).toBe("/api/media/catalog/products/SKU-1/variant-override.webp");

    expect(
      resolveVariantImage({
        ...baseSources,
        material: "MS",
        variantImageUrl: null,
      })
    ).toBe(baseSources.msMainImage);

    expect(
      resolveVariantImage({
        ...baseSources,
        material: "SS",
        variantImageUrl: null,
      })
    ).toBe(baseSources.ssMainImage);
  });

  it("never falls back to the other material's photo when a material photo is missing", () => {
    expect(
      resolveMaterialMainImage({
        material: "SS",
        msMainImage: baseSources.msMainImage,
        ssMainImage: null,
        msGallery: baseSources.msGallery,
        ssGallery: [],
        legacyMainImage: baseSources.msMainImage,
        legacyMaterial: "MS",
        imageReviewRequired: false,
      })
    ).toBe(NEUTRAL_PRODUCT_PLACEHOLDER);

    expect(
      resolveMaterialMainImage({
        material: "MS",
        msMainImage: null,
        ssMainImage: null,
        legacyMainImage: "/api/media/catalog/products/SKU-1/legacy.webp",
        legacyMaterial: "MS",
        imageReviewRequired: true,
      })
    ).toBe(NEUTRAL_PRODUCT_PLACEHOLDER);
  });

  it("isolates MS and SS galleries while including optional common gallery", () => {
    const msGallery = resolveMaterialGallery({
      ...baseSources,
      material: "MS",
    });
    expect(msGallery).toEqual([
      baseSources.msMainImage,
      baseSources.msGallery[0],
      baseSources.commonGallery[0],
    ]);
    expect(msGallery).not.toContain(baseSources.ssMainImage);
    expect(msGallery).not.toContain(baseSources.ssGallery[0]);

    const ssGallery = resolveMaterialGallery({
      ...baseSources,
      material: "SS",
    });
    expect(ssGallery).toEqual([
      baseSources.ssMainImage,
      baseSources.ssGallery[0],
      baseSources.commonGallery[0],
    ]);
    expect(ssGallery).not.toContain(baseSources.msMainImage);
    expect(ssGallery).not.toContain(baseSources.msGallery[0]);
  });
});
