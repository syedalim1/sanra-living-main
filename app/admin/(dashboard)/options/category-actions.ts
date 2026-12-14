"use server";

import "server-only";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdmin } from "@/lib/admin/auth";
import { writeAudit } from "@/lib/admin/audit";
import { createServerClient } from "@/lib/supabase/server";
import {
  DEFAULT_CATALOG_CATEGORIES,
  getCategoryMatchValues,
  normalizeCategorySlug,
  type CatalogCategoryConfig,
  type SupportedCategoryProductType,
} from "@/lib/catalogCategories";
import {
  CATALOG_CATEGORIES_SECTION_KEY,
  invalidateCatalogCategoriesCache,
  parseStoredCatalogCategories,
} from "@/lib/catalogCategoriesServer";
import { invalidatePricingCaches } from "@/lib/pricing/costImport";

export interface CategoryActionState {
  ok?: boolean;
  error?: string;
  message?: string;
}

const ProductTypeEnum = z.enum([
  "CHAIR",
  "TABLE",
  "BENCH_DESK",
  "CHAIR_TABLE_SET",
  "STAND",
  "RACK",
  "SS_UNIT",
  "CUSTOM",
]);

function normalizeSkuPrefix(raw: string | undefined, fallbackName: string): string {
  const clean = (raw ?? "")
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9-]+/g, "")
    .slice(0, 16);
  if (clean.length >= 3) return clean.startsWith("SANRA-") ? clean : `SANRA-${clean}`;
  const letters = fallbackName
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "")
    .slice(0, 2);
  return `SANRA-${letters || "PD"}`;
}

async function readMutableCategories(db: ReturnType<typeof createServerClient>) {
  const { data } = await db
    .from("cms_sections")
    .select("published_json, draft_json")
    .eq("section_key", CATALOG_CATEGORIES_SECTION_KEY)
    .maybeSingle();

  if (!data) return [...DEFAULT_CATALOG_CATEGORIES];
  return parseStoredCatalogCategories(data.published_json ?? data.draft_json);
}

async function persistCategories(
  db: ReturnType<typeof createServerClient>,
  categories: CatalogCategoryConfig[],
  actor: string,
  summary: string
) {
  const ordered = [...categories]
    .sort((a, b) => a.sort_order - b.sort_order)
    .map((c, idx) => ({ ...c, sort_order: (idx + 1) * 10 }));

  const payload = { categories: ordered };
  const now = new Date().toISOString();

  const { error } = await db.from("cms_sections").upsert(
    {
      section_kind: "WEBSITE_SETTINGS",
      section_key: CATALOG_CATEGORIES_SECTION_KEY,
      title: "Product Categories",
      status: "PUBLISHED",
      sort_order: 5,
      draft_json: payload,
      published_json: payload,
      updated_by: actor,
      updated_at: now,
    },
    { onConflict: "section_key" }
  );

  if (error) {
    throw new Error(error.message);
  }

  await writeAudit(db, actor, {
    action: "UPDATE_CATEGORIES",
    target_table: "cms_sections",
    target_id: CATALOG_CATEGORIES_SECTION_KEY,
    summary,
  });

  invalidateCatalogCategoriesCache();
  invalidatePricingCaches();
  revalidatePath("/admin/options");
  revalidatePath("/admin/products");
  revalidatePath("/admin/products/quick-add");
  revalidatePath("/admin/products/[id]", "page");
  revalidatePath("/products");
  revalidatePath("/");
}

export async function addCategoryAction(input: {
  name: string;
  product_type: SupportedCategoryProductType;
  sku_prefix?: string;
}): Promise<CategoryActionState> {
  const session = await requireAdmin();
  const parsed = z
    .object({
      name: z.string().trim().min(2, "Category name must be at least 2 characters.").max(60),
      product_type: ProductTypeEnum,
      sku_prefix: z.string().max(20).optional(),
    })
    .safeParse(input);

  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Check category fields." };
  }

  try {
    const db = createServerClient();
    const list = await readMutableCategories(db);
    const nameLower = parsed.data.name.toLowerCase();

    if (
      list.some(
        (c) =>
          c.name.toLowerCase() === nameLower ||
          (c.aliases ?? []).some((a) => a.toLowerCase() === nameLower)
      )
    ) {
      return { ok: false, error: `Category "${parsed.data.name}" already exists.` };
    }

    const baseId = normalizeCategorySlug(parsed.data.name);
    let nextId = baseId;
    let suffix = 2;
    while (list.some((c) => c.id === nextId)) {
      nextId = `${baseId}-${suffix}`;
      suffix += 1;
    }

    const maxOrder = list.reduce((acc, c) => Math.max(acc, c.sort_order), 0);
    const nextItem: CatalogCategoryConfig = {
      id: nextId,
      name: parsed.data.name,
      product_type: parsed.data.product_type,
      sku_prefix: normalizeSkuPrefix(parsed.data.sku_prefix, parsed.data.name),
      is_active: true,
      sort_order: maxOrder + 10,
      aliases: [],
    };

    await persistCategories(
      db,
      [...list, nextItem],
      session.email,
      `Added category "${nextItem.name}" (${nextItem.product_type})`
    );
    return { ok: true, message: `Added category "${nextItem.name}".` };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "Unable to add category." };
  }
}

export async function updateCategoryAction(input: {
  id: string;
  name: string;
  product_type: SupportedCategoryProductType;
  sku_prefix?: string;
}): Promise<CategoryActionState> {
  const session = await requireAdmin();
  const parsed = z
    .object({
      id: z.string().trim().min(1),
      name: z.string().trim().min(2, "Category name must be at least 2 characters.").max(60),
      product_type: ProductTypeEnum,
      sku_prefix: z.string().max(20).optional(),
    })
    .safeParse(input);

  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Check category fields." };
  }

  try {
    const db = createServerClient();
    const list = await readMutableCategories(db);
    const index = list.findIndex((c) => c.id === parsed.data.id);
    if (index === -1) {
      return { ok: false, error: "Category not found." };
    }

    const current = list[index];
    const nameLower = parsed.data.name.toLowerCase();
    const conflict = list.some(
      (c, i) => i !== index && c.name.toLowerCase() === nameLower
    );
    if (conflict) {
      return { ok: false, error: `Another category named "${parsed.data.name}" already exists.` };
    }

    const nextAliases =
      current.name.toLowerCase() !== nameLower
        ? [...new Set([...(current.aliases ?? []), current.name])]
        : [...(current.aliases ?? [])];

    const updated: CatalogCategoryConfig = {
      ...current,
      name: parsed.data.name,
      product_type: parsed.data.product_type,
      sku_prefix: normalizeSkuPrefix(parsed.data.sku_prefix, parsed.data.name),
      aliases: nextAliases,
    };

    const nextList = [...list];
    nextList[index] = updated;

    await persistCategories(
      db,
      nextList,
      session.email,
      `Updated category "${current.name}" -> "${updated.name}"`
    );
    return { ok: true, message: `Saved category "${updated.name}".` };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "Unable to update category." };
  }
}

export async function toggleCategoryActiveAction(id: string): Promise<CategoryActionState> {
  const session = await requireAdmin();
  try {
    const db = createServerClient();
    const list = await readMutableCategories(db);
    const index = list.findIndex((c) => c.id === id);
    if (index === -1) return { ok: false, error: "Category not found." };

    const target = list[index];
    const nextActive = !target.is_active;
    if (!nextActive && list.filter((c) => c.is_active).length <= 1) {
      return { ok: false, error: "Keep at least one active product category." };
    }

    const nextList = [...list];
    nextList[index] = { ...target, is_active: nextActive };

    await persistCategories(
      db,
      nextList,
      session.email,
      `${nextActive ? "Activated" : "Deactivated"} category "${target.name}"`
    );
    return {
      ok: true,
      message: `${target.name} ${nextActive ? "activated" : "deactivated"}.`,
    };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "Unable to update status." };
  }
}

export async function moveCategoryOrderAction(
  id: string,
  direction: "up" | "down"
): Promise<CategoryActionState> {
  const session = await requireAdmin();
  try {
    const db = createServerClient();
    const list = await readMutableCategories(db);
    const sorted = [...list].sort((a, b) => a.sort_order - b.sort_order);
    const index = sorted.findIndex((c) => c.id === id);
    if (index === -1) return { ok: false, error: "Category not found." };

    const targetIndex = direction === "up" ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= sorted.length) {
      return { ok: true };
    }

    const next = [...sorted];
    const [moved] = next.splice(index, 1);
    next.splice(targetIndex, 0, moved);
    const reindexed = next.map((item, idx) => ({ ...item, sort_order: (idx + 1) * 10 }));

    await persistCategories(
      db,
      reindexed,
      session.email,
      `Reordered category "${moved.name}"`
    );
    return { ok: true, message: "Category order updated." };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "Unable to reorder categories." };
  }
}

export async function deleteUnusedCategoryAction(id: string): Promise<CategoryActionState> {
  const session = await requireAdmin();
  try {
    const db = createServerClient();
    const list = await readMutableCategories(db);
    const target = list.find((c) => c.id === id);
    if (!target) return { ok: false, error: "Category not found." };
    if (list.length <= 1) {
      return { ok: false, error: "Keep at least one product category." };
    }

    const matchValues = getCategoryMatchValues(target.name, list).map((v) => v.toLowerCase());
    const { data: prodRows, error: prodErr } = await db.from("products").select("id, category");
    if (prodErr) return { ok: false, error: "Unable to verify category references." };

    const refCount = (prodRows ?? []).filter(
      (r) => typeof r.category === "string" && matchValues.includes(r.category.trim().toLowerCase())
    ).length;

    if (refCount > 0) {
      return {
        ok: false,
        error: `${refCount} product(s) still reference "${target.name}". Deactivate it instead so existing records remain intact.`,
      };
    }

    const nextList = list.filter((c) => c.id !== id);
    await persistCategories(
      db,
      nextList,
      session.email,
      `Removed unused category "${target.name}"`
    );
    return { ok: true, message: `Removed category "${target.name}".` };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "Unable to remove category." };
  }
}
