export type SupportedCategoryProductType =
  | "CHAIR"
  | "TABLE"
  | "BENCH_DESK"
  | "CHAIR_TABLE_SET"
  | "STAND"
  | "RACK"
  | "SS_UNIT"
  | "CUSTOM";

export interface CatalogCategoryConfig {
  id: string;
  name: string;
  product_type: SupportedCategoryProductType;
  sku_prefix: string;
  is_active: boolean;
  sort_order: number;
  aliases?: string[];
}

export const SUPPORTED_CATEGORY_PRODUCT_TYPES: Array<{
  value: SupportedCategoryProductType;
  label: string;
}> = [
  { value: "CHAIR", label: "Chairs & Stools (Seating)" },
  { value: "TABLE", label: "Tables" },
  { value: "BENCH_DESK", label: "Benches & Desks" },
  { value: "CHAIR_TABLE_SET", label: "Dining Sets" },
  { value: "STAND", label: "Stands & Utility" },
  { value: "RACK", label: "Racks & Shelving" },
  { value: "SS_UNIT", label: "Stainless Steel Units" },
  { value: "CUSTOM", label: "Custom Fabrication" },
];

export const DEFAULT_CATALOG_CATEGORIES: CatalogCategoryConfig[] = [
  {
    id: "chairs",
    name: "Chairs",
    product_type: "CHAIR",
    sku_prefix: "SANRA-CH",
    is_active: true,
    sort_order: 10,
    aliases: ["SS & MS Chairs"],
  },
  {
    id: "stools",
    name: "Stools",
    product_type: "CHAIR",
    sku_prefix: "SANRA-ST",
    is_active: true,
    sort_order: 20,
    aliases: ["SS & MS Chairs / Bar Stools"],
  },
  {
    id: "tables",
    name: "Tables",
    product_type: "TABLE",
    sku_prefix: "SANRA-TB",
    is_active: true,
    sort_order: 30,
    aliases: ["SS & MS Tables", "Cafe & Dining Tables"],
  },
  {
    id: "benches",
    name: "Benches",
    product_type: "BENCH_DESK",
    sku_prefix: "SANRA-BN",
    is_active: true,
    sort_order: 40,
    aliases: [],
  },
  {
    id: "dining-sets",
    name: "Dining Sets",
    product_type: "CHAIR_TABLE_SET",
    sku_prefix: "SANRA-DS",
    is_active: true,
    sort_order: 50,
    aliases: ["SS & MS Chair & Table Sets", "Combo & Dining Sets"],
  },
];

export const PRODUCT_CATEGORY_OPTIONS = DEFAULT_CATALOG_CATEGORIES.map((c) => ({
  value: c.name,
  label: c.name,
}));

export const CUSTOM_CATEGORY_VALUE = "__CUSTOM__";
export const CUSTOM_PRODUCT_TYPE_VALUE = "CUSTOM";

export const PRODUCT_CATEGORIES = PRODUCT_CATEGORY_OPTIONS.map((option) => option.value);

const LEGACY_CATEGORY_TO_CANONICAL: Record<string, string> = {
  "ss & ms chairs": "Chairs",
  "ss & ms chairs / bar stools": "Stools",
  "ss & ms tables": "Tables",
  "cafe & dining tables": "Tables",
  "ss & ms chair & table sets": "Dining Sets",
  "combo & dining sets": "Dining Sets",
};

export function normalizeCategorySlug(name: string): string {
  const slug = name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
  return slug || "category";
}

export function findCategoryConfig(
  rawCategory: string | null | undefined,
  categories: ReadonlyArray<CatalogCategoryConfig> = DEFAULT_CATALOG_CATEGORIES
): CatalogCategoryConfig | undefined {
  const normalized = (rawCategory ?? "").trim().toLowerCase();
  if (!normalized) return undefined;

  const direct = categories.find(
    (c) =>
      c.name.trim().toLowerCase() === normalized ||
      c.id.trim().toLowerCase() === normalized ||
      (c.aliases ?? []).some((alias) => alias.trim().toLowerCase() === normalized)
  );
  if (direct) return direct;

  const mappedLegacy = LEGACY_CATEGORY_TO_CANONICAL[normalized];
  if (mappedLegacy) {
    return categories.find(
      (c) => c.name.trim().toLowerCase() === mappedLegacy.toLowerCase()
    );
  }
  return undefined;
}

export function canonicalizeCategoryName(
  rawCategory: string | null | undefined,
  categories: ReadonlyArray<CatalogCategoryConfig> = DEFAULT_CATALOG_CATEGORIES
): string {
  const trimmed = (rawCategory ?? "").trim();
  if (!trimmed) return "";
  const found = findCategoryConfig(trimmed, categories);
  if (found) return found.name;
  return LEGACY_CATEGORY_TO_CANONICAL[trimmed.toLowerCase()] ?? trimmed;
}

export function getCategoryMatchValues(
  rawCategory: string,
  categories: ReadonlyArray<CatalogCategoryConfig> = DEFAULT_CATALOG_CATEGORIES
): string[] {
  const found = findCategoryConfig(rawCategory, categories);
  if (!found) {
    const canon = canonicalizeCategoryName(rawCategory, categories);
    return [...new Set([rawCategory.trim(), canon].filter(Boolean))];
  }
  return [...new Set([found.name, ...(found.aliases ?? [])].map((s) => s.trim()).filter(Boolean))];
}

export function inferProductTypeForCategory(
  categoryName: string,
  categories: ReadonlyArray<CatalogCategoryConfig> = DEFAULT_CATALOG_CATEGORIES
): SupportedCategoryProductType {
  const config = findCategoryConfig(categoryName, categories);
  if (config) return config.product_type;

  const lower = categoryName.toLowerCase();
  if (/\b(set|combo)s?\b/.test(lower)) return "CHAIR_TABLE_SET";
  if (/\b(bench|benches|desk|desks)\b/.test(lower)) return "BENCH_DESK";
  if (/\b(chair|chairs|stool|stools|seating)\b/.test(lower)) return "CHAIR";
  if (/\b(table|tables)\b/.test(lower)) return "TABLE";
  if (/\b(rack|racks|shelf|shelving)\b/.test(lower)) return "RACK";
  if (/\b(stand|stands)\b/.test(lower)) return "STAND";
  if (/\b(ss unit|ss units|canteen unit)\b/.test(lower)) return "SS_UNIT";
  return "CUSTOM";
}

export function getSkuPrefixForCategory(
  categoryName: string,
  categories: ReadonlyArray<CatalogCategoryConfig> = DEFAULT_CATALOG_CATEGORIES
): string {
  const config = findCategoryConfig(categoryName, categories);
  if (config?.sku_prefix) return config.sku_prefix;
  const words = categoryName
    .toUpperCase()
    .replace(/[^A-Z0-9\s]+/g, " ")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (words.length >= 2) {
    return `SANRA-${words.slice(0, 2).map((w) => w[0]).join("")}`;
  }
  const single = (words[0] ?? "PD").slice(0, 2);
  return `SANRA-${single || "PD"}`;
}

export function generateAutoProductDescription(params: {
  name: string;
  category: string;
  availableMaterials?: ReadonlyArray<"MS" | "SS">;
}): string {
  const cleanName = params.name.trim() || "Custom Steel Product";
  const cleanCategory = canonicalizeCategoryName(params.category) || "Commercial Furniture";
  const mats = params.availableMaterials && params.availableMaterials.length > 0
    ? params.availableMaterials
    : (["MS"] as const);
  const matText =
    mats.includes("MS") && mats.includes("SS")
      ? "Mild Steel (MS) and Stainless Steel (SS)"
      : mats.includes("SS")
        ? "Stainless Steel (SS)"
        : "Mild Steel (MS)";

  return `${cleanName} (${cleanCategory}) in ${matText} frame construction, manufactured by SANRA LIVING (Indian Make Steel Industries, Coimbatore) for commercial and residential requirements.`;
}

export function isAutoGeneratedDescription(
  description: string | null | undefined,
  oldName?: string | null
): boolean {
  const trimmed = (description ?? "").trim();
  if (!trimmed) return true;
  if (
    /manufactured by SANRA LIVING \(Indian Make Steel Industries, Coimbatore\) for commercial and residential (use|requirements)\.?$/i.test(
      trimmed
    )
  ) {
    return true;
  }
  if (oldName && trimmed.toLowerCase().startsWith(oldName.trim().toLowerCase()) && trimmed.includes("SANRA LIVING")) {
    return true;
  }
  return false;
}

export function buildAutoSeoFields(params: {
  name: string;
  category: string;
}) {
  const cleanName = params.name.trim();
  const cleanCategory = canonicalizeCategoryName(params.category) || params.category.trim();
  return {
    seo_title: `${cleanName} | ${cleanCategory} | SANRA LIVING`,
    meta_description: `${cleanName} (${cleanCategory}) manufactured in Coimbatore by SANRA LIVING (Indian Make Steel Industries). Factory-direct pricing and bulk orders.`,
    product_h1: cleanName,
    image_alt_text: `${cleanName} — factory-direct steel furniture by SANRA LIVING`,
  };
}

export function isAutoGeneratedSeoValue(
  currentValue: string | null | undefined,
  kind: "product_h1" | "seo_title" | "meta_description" | "image_alt_text",
  oldName: string
): boolean {
  const cur = (currentValue ?? "").trim();
  if (!cur) return true;
  const prev = oldName.trim();
  if (!prev) return false;

  const curLower = cur.toLowerCase();
  const prevLower = prev.toLowerCase();

  switch (kind) {
    case "product_h1":
      return curLower === prevLower;
    case "seo_title":
      return curLower.startsWith(`${prevLower} | `) && curLower.endsWith("| sanra living");
    case "meta_description":
      return (
        curLower.startsWith(prevLower) &&
        (cur.includes("manufactured in Coimbatore by SANRA LIVING") ||
          cur.includes("manufactured by SANRA LIVING"))
      );
    case "image_alt_text":
      return (
        curLower.startsWith(prevLower) &&
        (cur.includes("factory-direct steel furniture by SANRA LIVING") ||
          cur.includes("commercial steel furniture by SANRA LIVING"))
      );
  }
}
