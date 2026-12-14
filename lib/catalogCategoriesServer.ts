import "server-only";

import { revalidateTag, unstable_cache } from "next/cache";
import { supabaseServer } from "@/lib/supabase/server";
import {
  DEFAULT_CATALOG_CATEGORIES,
  type CatalogCategoryConfig,
  type SupportedCategoryProductType,
} from "./catalogCategories";

export const CATALOG_CATEGORIES_SECTION_KEY = "catalog-categories";
export const CATALOG_CATEGORIES_CACHE_TAG = "sanra-catalog-categories";

const VALID_TYPES = new Set<SupportedCategoryProductType>([
  "CHAIR",
  "TABLE",
  "BENCH_DESK",
  "CHAIR_TABLE_SET",
  "STAND",
  "RACK",
  "SS_UNIT",
  "CUSTOM",
]);

export function parseStoredCatalogCategories(raw: unknown): CatalogCategoryConfig[] {
  if (!raw || typeof raw !== "object") return DEFAULT_CATALOG_CATEGORIES;
  const list = (raw as { categories?: unknown }).categories;
  if (!Array.isArray(list) || list.length === 0) return DEFAULT_CATALOG_CATEGORIES;

  const parsed: CatalogCategoryConfig[] = [];
  const seenNames = new Set<string>();

  for (const item of list) {
    if (!item || typeof item !== "object") continue;
    const obj = item as Record<string, unknown>;
    const id = typeof obj.id === "string" && obj.id.trim() ? obj.id.trim() : "";
    const name = typeof obj.name === "string" ? obj.name.trim() : "";
    if (!id || !name || seenNames.has(name.toLowerCase())) continue;
    seenNames.add(name.toLowerCase());

    const rawType = typeof obj.product_type === "string" ? obj.product_type.toUpperCase() : "CUSTOM";
    const product_type: SupportedCategoryProductType = VALID_TYPES.has(
      rawType as SupportedCategoryProductType
    )
      ? (rawType as SupportedCategoryProductType)
      : "CUSTOM";

    const sku_prefix =
      typeof obj.sku_prefix === "string" && obj.sku_prefix.trim()
        ? obj.sku_prefix.trim().toUpperCase()
        : "SANRA-PD";
    const is_active = obj.is_active !== false;
    const sort_order = Number.isFinite(Number(obj.sort_order))
      ? Math.trunc(Number(obj.sort_order))
      : parsed.length * 10 + 10;
    const aliases = Array.isArray(obj.aliases)
      ? obj.aliases.filter((a): a is string => typeof a === "string" && Boolean(a.trim()))
      : [];

    parsed.push({
      id,
      name,
      product_type,
      sku_prefix,
      is_active,
      sort_order,
      aliases,
    });
  }

  if (parsed.length === 0) return DEFAULT_CATALOG_CATEGORIES;
  return parsed.sort((a, b) => a.sort_order - b.sort_order);
}

async function fetchCatalogCategoriesUncached(): Promise<CatalogCategoryConfig[]> {
  try {
    const { data, error } = await supabaseServer
      .from("cms_sections")
      .select("published_json, draft_json")
      .eq("section_key", CATALOG_CATEGORIES_SECTION_KEY)
      .maybeSingle();

    if (error || !data) {
      return DEFAULT_CATALOG_CATEGORIES;
    }
    return parseStoredCatalogCategories(data.published_json ?? data.draft_json);
  } catch {
    return DEFAULT_CATALOG_CATEGORIES;
  }
}

export async function getCatalogCategories(): Promise<CatalogCategoryConfig[]> {
  if (typeof unstable_cache === "function") {
    const fn = unstable_cache(
      fetchCatalogCategoriesUncached,
      ["sanra-catalog-categories-v1"],
      { revalidate: 120, tags: [CATALOG_CATEGORIES_CACHE_TAG, "sanra-public-catalog"] }
    );
    return fn();
  }
  return fetchCatalogCategoriesUncached();
}

export async function getActiveCatalogCategories(): Promise<CatalogCategoryConfig[]> {
  const all = await getCatalogCategories();
  const active = all.filter((c) => c.is_active);
  return active.length > 0 ? active : DEFAULT_CATALOG_CATEGORIES;
}

export function invalidateCatalogCategoriesCache(): void {
  revalidateTag(CATALOG_CATEGORIES_CACHE_TAG, { expire: 0 });
  revalidateTag("sanra-public-catalog", { expire: 0 });
}
