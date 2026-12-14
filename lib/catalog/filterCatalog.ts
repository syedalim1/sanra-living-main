import { canonicalizeCategoryName } from "@/lib/catalogCategories";
import type { DimensionUnitsMap } from "@/lib/dimensions";

export interface CatalogProduct {
  id: string;
  sku: string;
  name: string;
  category: string;
  product_type: string;
  base_length_ft: number | null;
  base_width_ft: number | null;
  base_height_ft?: number | null;
  dimension_units?: Partial<DimensionUnitsMap> | null;
  main_image_url: string | null;
  ms_main_image_url?: string | null;
  ss_main_image_url?: string | null;
  ms_gallery_images?: string[] | null;
  ss_gallery_images?: string[] | null;
  image_review_required?: boolean;
  default_frame_material?: "MS" | "SS" | null;
  hover_blueprint_img?: string | null;
  from_price: number | null;
  use_cases?: string[];
  material_tags?: string[];
  available_materials?: Array<"SS" | "MS">;
  available_builds?: string[];
  surface_codes?: string[];
  moq_qty?: number | null;
}

export interface CatalogFilterState {
  q?: string;
  category?: string;
  use?: string;
  material?: string;
  top?: string;
  surface?: string;
  budget?: string;
  sort?: string;
}

const TOP_CATEGORY_PRODUCT_TYPES = new Set(["TABLE", "CHAIR_TABLE_SET"]);

/**
 * Pure, deterministic filter and sort for the public catalog.
 * Shared between SSR initial render and instant client-side SS/MS switching.
 */
export function filterAndSortCatalog(
  products: CatalogProduct[],
  filters: CatalogFilterState
): CatalogProduct[] {
  let result = products;

  const q = filters.q?.trim();
  if (q) {
    const queryLower = q.toLowerCase();
    result = result.filter(
      (p) =>
        p.name.toLowerCase().includes(queryLower) ||
        p.sku.toLowerCase().includes(queryLower)
    );
  }

  if (filters.surface) {
    const surfUpper = filters.surface.toUpperCase();
    result = result.filter((p) => p.surface_codes?.includes(surfUpper));
  }

  if (filters.category) {
    const rawLower = filters.category.trim().toLowerCase();
    const targetCanon = canonicalizeCategoryName(filters.category).toLowerCase();
    result = result.filter((p) => {
      const prodRaw = p.category.trim().toLowerCase();
      const prodCanon = canonicalizeCategoryName(p.category).toLowerCase();
      return prodRaw === rawLower || prodCanon === targetCanon || prodCanon === rawLower;
    });
  }

  if (filters.use) {
    const useUpper = filters.use.toUpperCase();
    result = result.filter((p) => p.use_cases?.includes(useUpper));
  }

  if (filters.material) {
    const matUpper = filters.material.toUpperCase();
    result = result.filter(
      (p) =>
        p.available_materials?.includes(matUpper as "SS" | "MS") ||
        p.material_tags?.includes(matUpper)
    );
  }

  const topUpper = filters.top?.toUpperCase();
  if (topUpper === "GRANITE" || topUpper === "STONE" || topUpper === "WOOD") {
    result = result.filter((p) => {
      if (!TOP_CATEGORY_PRODUCT_TYPES.has(p.product_type)) return false;
      const tags = p.material_tags || [];
      if (topUpper === "WOOD") {
        return tags.includes("WOOD") || tags.includes("PLYWOOD");
      }
      return tags.includes("GRANITE") || tags.includes("STONE");
    });
  }

  if (filters.budget) {
    result = result.filter((p) => {
      if (p.from_price === null) return false;
      const price = p.from_price;
      switch (filters.budget) {
        case "under-2000":
          return price < 2000;
        case "2000-4000":
          return price >= 2000 && price <= 4000;
        case "4000-8000":
          return price > 4000 && price <= 8000;
        case "above-8000":
          return price > 8000;
        default:
          return true;
      }
    });
  }

  if (filters.sort === "price-asc" || filters.sort === "price-desc") {
    const dir = filters.sort === "price-asc" ? 1 : -1;
    result = [...result].sort((a, b) => {
      if (a.from_price === null && b.from_price === null) return 0;
      if (a.from_price === null) return 1;
      if (b.from_price === null) return -1;
      return (a.from_price - b.from_price) * dir;
    });
  }

  return result;
}

