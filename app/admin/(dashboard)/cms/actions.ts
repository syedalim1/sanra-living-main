"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdmin } from "@/lib/admin/auth";
import { writeAudit } from "@/lib/admin/audit";
import { createServerClient } from "@/lib/supabase/server";
import { DEFAULT_CMS_SECTIONS } from "@/lib/cms/contentService";
import { ALL_SERVICES } from "@/lib/services";
import { DESIGN_CONCEPTS } from "@/lib/projects/concepts";

export interface CmsActionState {
  error?: string;
  message?: string;
}

const SaveCmsSchema = z.object({
  section_key: z.string().trim().min(2).max(120),
  section_kind: z.enum([
    "HOMEPAGE",
    "SERVICE",
    "PAGE",
    "DESIGN_CONCEPT",
    "MATERIAL_FINISH",
    "FAQ",
    "COMPANY_PROFILE",
    "WEBSITE_SETTINGS",
  ]),
  title: z.string().trim().min(2).max(160),
  sort_order: z.coerce.number().int().min(0).max(9999),
  seo_title: z.string().trim().max(180).optional().default(""),
  meta_description: z.string().trim().max(320).optional().default(""),
  og_image_url: z.string().trim().max(500).optional().default(""),
  draft_json_raw: z.string().trim().min(2),
  publish_mode: z.enum(["DRAFT", "PUBLISHED"]),
});

export async function seedCmsSectionsAction(): Promise<CmsActionState> {
  const admin = await requireAdmin();
  const db = createServerClient();

  const serviceRows = ALL_SERVICES.map((svc, idx) => ({
    section_kind: "SERVICE" as const,
    section_key: `service-${svc.slug}`,
    title: svc.name,
    status: "PUBLISHED" as const,
    sort_order: 10 + idx,
    draft_json: {
      slug: svc.slug,
      h1: svc.h1,
      shortSummary: svc.shortSummary,
      intro: svc.intro,
      heroImage: svc.heroImage,
    },
    published_json: {
      slug: svc.slug,
      h1: svc.h1,
      shortSummary: svc.shortSummary,
      intro: svc.intro,
      heroImage: svc.heroImage,
    },
    seo_title: svc.seoTitle,
    meta_description: svc.metaDescription,
    og_image_url: svc.heroImage,
    updated_by: admin.email,
    updated_at: new Date().toISOString(),
  }));

  const conceptRows = DESIGN_CONCEPTS.map((c, idx) => ({
    section_kind: "DESIGN_CONCEPT" as const,
    section_key: c.id,
    title: c.title,
    status: "PUBLISHED" as const,
    sort_order: 50 + idx,
    draft_json: {
      category: c.category,
      summary: c.summary,
      materials: c.materials,
      finishes: c.finishes,
      imageSrc: c.imageSrc,
      serviceHref: c.serviceHref,
    },
    published_json: {
      category: c.category,
      summary: c.summary,
      materials: c.materials,
      finishes: c.finishes,
      imageSrc: c.imageSrc,
      serviceHref: c.serviceHref,
    },
    seo_title: null,
    meta_description: null,
    og_image_url: c.imageSrc,
    updated_by: admin.email,
    updated_at: new Date().toISOString(),
  }));

  const rows = [
    ...DEFAULT_CMS_SECTIONS.map((d) => ({
      ...d,
      updated_by: admin.email,
      updated_at: new Date().toISOString(),
    })),
    ...serviceRows,
    ...conceptRows,
  ];

  const { error } = await db
    .from("cms_sections")
    .upsert(rows, { onConflict: "section_key" });

  if (error) {
    return {
      error: "Could not sync CMS sections. Ensure the CMS migration is applied.",
    };
  }

  await writeAudit(db, admin.email, {
    action: "SEED_CMS",
    target_table: "cms_sections",
    record_id: "default-cms",
    summary: `Initialized ${rows.length} CMS sections`,
  });

  revalidatePath("/admin/cms");
  return { message: `Synced ${rows.length} CMS sections to database.` };
}

export async function saveCmsSectionAction(
  _: CmsActionState,
  formData: FormData
): Promise<CmsActionState> {
  const admin = await requireAdmin();

  const parsed = SaveCmsSchema.safeParse({
    section_key: formData.get("section_key"),
    section_kind: formData.get("section_kind"),
    title: formData.get("title"),
    sort_order: formData.get("sort_order") ?? 0,
    seo_title: formData.get("seo_title") ?? "",
    meta_description: formData.get("meta_description") ?? "",
    og_image_url: formData.get("og_image_url") ?? "",
    draft_json_raw: formData.get("draft_json_raw"),
    publish_mode: formData.get("publish_mode") || "DRAFT",
  });

  if (!parsed.success) {
    return { error: "Please check required CMS fields." };
  }

  let parsedContent: Record<string, unknown>;
  try {
    parsedContent = JSON.parse(parsed.data.draft_json_raw);
    if (!parsedContent || typeof parsedContent !== "object" || Array.isArray(parsedContent)) {
      return { error: "Content payload must be a valid JSON object." };
    }
  } catch {
    return { error: "Invalid JSON syntax in content payload." };
  }

  const db = createServerClient();
  const isPublish = parsed.data.publish_mode === "PUBLISHED";

  const payload: Record<string, unknown> = {
    section_key: parsed.data.section_key,
    section_kind: parsed.data.section_kind,
    title: parsed.data.title,
    sort_order: parsed.data.sort_order,
    status: parsed.data.publish_mode,
    draft_json: parsedContent,
    seo_title: parsed.data.seo_title || null,
    meta_description: parsed.data.meta_description || null,
    og_image_url: parsed.data.og_image_url || null,
    updated_by: admin.email,
    updated_at: new Date().toISOString(),
  };

  if (isPublish) {
    payload.published_json = parsedContent;
  }

  const { error } = await db
    .from("cms_sections")
    .upsert(payload, { onConflict: "section_key" });

  if (error) {
    return { error: "Could not save CMS section. Verify CMS migration is applied." };
  }

  await writeAudit(db, admin.email, {
    action: isPublish ? "PUBLISH_CMS" : "SAVE_CMS_DRAFT",
    target_table: "cms_sections",
    record_id: parsed.data.section_key,
    summary: `${isPublish ? "Published" : "Saved draft for"} ${parsed.data.section_key}`,
  });

  revalidatePath("/admin/cms");
  revalidatePath("/");
  revalidatePath("/services");
  revalidatePath("/projects");

  return {
    message: isPublish
      ? `Published "${parsed.data.title}".`
      : `Saved draft for "${parsed.data.title}".`,
  };
}
