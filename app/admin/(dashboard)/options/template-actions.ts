"use server";

import "server-only";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdmin } from "@/lib/admin/auth";
import { createServerClient } from "@/lib/supabase/server";
import { writeAudit } from "@/lib/admin/audit";
import type { ProductConfigTemplate } from "@/lib/productTemplates";
import {
  CATALOG_TEMPLATES_SECTION_KEY,
  getProductConfigTemplates,
  invalidateProductTemplatesCache,
} from "@/lib/productTemplatesServer";

export interface TemplateActionState {
  ok?: boolean;
  error?: string;
  message?: string;
}

const SaveTemplateSchema = z.object({
  id: z.string().trim().max(60).optional(),
  name: z.string().trim().min(2).max(90),
  category: z.string().trim().min(2).max(60),
  frame_materials: z.array(z.enum(["MS", "SS"])).min(1),
  surface_codes: z.string().trim().max(300).optional(),
  sizes: z.string().trim().max(200).optional(),
  moq_qty: z.coerce.number().int().min(1).max(5000).optional(),
  notes: z.string().trim().max(240).optional(),
});

async function persistTemplates(
  templates: ProductConfigTemplate[],
  actorEmail: string,
  summary: string
): Promise<TemplateActionState> {
  const db = createServerClient();
  const payload = { templates };
  const { error } = await db.from("cms_sections").upsert(
    {
      section_key: CATALOG_TEMPLATES_SECTION_KEY,
      draft_json: payload,
      published_json: payload,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "section_key" }
  );

  if (error) {
    return { ok: false, error: `Unable to save template: ${error.message}` };
  }

  await writeAudit(db, actorEmail, {
    action: "UPSERT_PRODUCT_TEMPLATES",
    target_table: "cms_sections",
    target_id: CATALOG_TEMPLATES_SECTION_KEY,
    summary,
  });

  invalidateProductTemplatesCache();
  revalidatePath("/admin/options");
  revalidatePath("/admin/products/quick-add");
  return { ok: true, message: summary };
}

export async function saveProductTemplateAction(
  _prev: TemplateActionState,
  formData: FormData
): Promise<TemplateActionState> {
  const session = await requireAdmin();
  const frames = formData.getAll("frame_materials").map(String);
  const parsed = SaveTemplateSchema.safeParse({
    id: formData.get("id") || undefined,
    name: formData.get("name"),
    category: formData.get("category"),
    frame_materials: frames.length > 0 ? frames : ["MS"],
    surface_codes: formData.get("surface_codes") || undefined,
    sizes: formData.get("sizes") || undefined,
    moq_qty: formData.get("moq_qty") || undefined,
    notes: formData.get("notes") || undefined,
  });

  if (!parsed.success) {
    return { ok: false, error: "Check template name, category, and frame materials." };
  }

  const d = parsed.data;
  const current = await getProductConfigTemplates();
  const id =
    d.id && d.id.trim()
      ? d.id.trim()
      : `tpl-${d.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 32)}-${Date.now().toString(36).slice(-4)}`;

  const surfaces = (d.surface_codes ?? "")
    .split(",")
    .map((s) => s.trim().toUpperCase())
    .filter(Boolean);
  const sizes = (d.sizes ?? "STANDARD")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

  const entry: ProductConfigTemplate = {
    id,
    name: d.name,
    category: d.category,
    frame_materials: [...new Set(d.frame_materials)],
    build_levels: ["STANDARD"],
    surface_codes: surfaces,
    sizes: sizes.length > 0 ? sizes : ["STANDARD"],
    moq_qty: d.moq_qty ?? null,
    notes: d.notes || undefined,
  };

  const next = current.some((t) => t.id === id)
    ? current.map((t) => (t.id === id ? entry : t))
    : [...current, entry];

  return persistTemplates(next, session.email, `Saved configuration template "${entry.name}".`);
}

export async function deleteProductTemplateAction(
  _prev: TemplateActionState,
  formData: FormData
): Promise<TemplateActionState> {
  const session = await requireAdmin();
  const id = String(formData.get("id") ?? "").trim();
  if (!id) return { ok: false, error: "Missing template ID." };

  const current = await getProductConfigTemplates();
  const filtered = current.filter((t) => t.id !== id);
  if (filtered.length === current.length) {
    return { ok: false, error: "Template not found." };
  }
  return persistTemplates(filtered, session.email, "Deleted product configuration template.");
}
