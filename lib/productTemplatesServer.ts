import "server-only";

import { revalidateTag, unstable_cache } from "next/cache";
import { supabaseServer } from "@/lib/supabase/server";
import {
  DEFAULT_PRODUCT_TEMPLATES,
  type ProductConfigTemplate,
} from "./productTemplates";

export const CATALOG_TEMPLATES_SECTION_KEY = "catalog-templates";
export const CATALOG_TEMPLATES_CACHE_TAG = "sanra-catalog-templates";

export function parseStoredProductTemplates(raw: unknown): ProductConfigTemplate[] {
  if (!raw || typeof raw !== "object") return DEFAULT_PRODUCT_TEMPLATES;
  const list = (raw as { templates?: unknown }).templates;
  if (!Array.isArray(list) || list.length === 0) return DEFAULT_PRODUCT_TEMPLATES;

  const parsed: ProductConfigTemplate[] = [];
  for (const item of list) {
    if (!item || typeof item !== "object") continue;
    const obj = item as Record<string, unknown>;
    const id = typeof obj.id === "string" && obj.id.trim() ? obj.id.trim() : "";
    const name = typeof obj.name === "string" ? obj.name.trim() : "";
    const category = typeof obj.category === "string" ? obj.category.trim() : "";
    if (!id || !name || !category) continue;

    const frame_materials: Array<"MS" | "SS"> = Array.isArray(obj.frame_materials)
      ? obj.frame_materials.filter((m): m is "MS" | "SS" => m === "MS" || m === "SS")
      : ["MS"];
    const build_levels: Array<"ECONOMY" | "STANDARD" | "HEAVY_DUTY"> = Array.isArray(
      obj.build_levels
    )
      ? obj.build_levels.filter(
          (l): l is "ECONOMY" | "STANDARD" | "HEAVY_DUTY" =>
            l === "ECONOMY" || l === "STANDARD" || l === "HEAVY_DUTY"
        )
      : ["STANDARD"];
    const surface_codes = Array.isArray(obj.surface_codes)
      ? obj.surface_codes.filter((s): s is string => typeof s === "string" && Boolean(s.trim()))
      : [];
    const sizes = Array.isArray(obj.sizes)
      ? obj.sizes.filter((s): s is string => typeof s === "string" && Boolean(s.trim()))
      : ["STANDARD"];

    parsed.push({
      id,
      name,
      category,
      frame_materials: frame_materials.length ? frame_materials : ["MS"],
      build_levels: build_levels.length ? build_levels : ["STANDARD"],
      surface_codes,
      sizes: sizes.length ? sizes : ["STANDARD"],
      moq_qty:
        obj.moq_qty != null && Number.isFinite(Number(obj.moq_qty))
          ? Math.max(1, Math.trunc(Number(obj.moq_qty)))
          : null,
      notes: typeof obj.notes === "string" ? obj.notes.trim() : undefined,
    });
  }

  return parsed.length > 0 ? parsed : DEFAULT_PRODUCT_TEMPLATES;
}

export const getProductConfigTemplates = unstable_cache(
  async (): Promise<ProductConfigTemplate[]> => {
    try {
      const { data, error } = await supabaseServer
        .from("cms_sections")
        .select("published_json, draft_json")
        .eq("section_key", CATALOG_TEMPLATES_SECTION_KEY)
        .maybeSingle();

      if (error || !data) return DEFAULT_PRODUCT_TEMPLATES;
      return parseStoredProductTemplates(data.published_json ?? data.draft_json);
    } catch {
      return DEFAULT_PRODUCT_TEMPLATES;
    }
  },
  ["sanra-product-templates-v1"],
  { revalidate: 120, tags: [CATALOG_TEMPLATES_CACHE_TAG] }
);

export function invalidateProductTemplatesCache(): void {
  try {
    revalidateTag(CATALOG_TEMPLATES_CACHE_TAG, "max");
  } catch {
    // Non-fatal outside request scope
  }
}
