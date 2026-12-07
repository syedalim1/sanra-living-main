"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdmin } from "@/lib/admin/auth";
import { writeAudit } from "@/lib/admin/audit";
import { createServerClient } from "@/lib/supabase/server";
import { DRAFT_KNOWLEDGE_ARTICLES } from "@/lib/cms/knowledgeSeed";

export interface KnowledgeActionState {
  error?: string;
  message?: string;
}

const ArticleSchema = z.object({
  slug: z
    .string()
    .trim()
    .min(3)
    .max(120)
    .regex(/^[a-z0-9-]+$/, { message: "Slug must be lowercase letters, numbers, and hyphens." }),
  title: z.string().trim().min(3).max(160),
  category: z.string().trim().min(2).max(80),
  excerpt: z.string().trim().max(400).optional().default(""),
  body_markdown: z.string().trim().min(10).max(20000),
  cover_image_url: z.string().trim().max(500).optional().default(""),
  media_provenance: z.string().trim().max(80).optional().default("ORIGINAL_COMPANY_MEDIA"),
  author_name: z.string().trim().max(120).optional().default(""),
  reviewer_name: z.string().trim().max(120).optional().default(""),
  sources_text: z.string().trim().max(400).optional().default(""),
  status: z.enum(["DRAFT", "PUBLISHED", "ARCHIVED"]),
  seo_title: z.string().trim().max(180).optional().default(""),
  meta_description: z.string().trim().max(320).optional().default(""),
  og_image_url: z.string().trim().max(500).optional().default(""),
});

export async function saveKnowledgeArticleAction(
  _: KnowledgeActionState,
  formData: FormData
): Promise<KnowledgeActionState> {
  const admin = await requireAdmin();

  const parsed = ArticleSchema.safeParse({
    slug: formData.get("slug"),
    title: formData.get("title"),
    category: formData.get("category") || "Technical Guide",
    excerpt: formData.get("excerpt") ?? "",
    body_markdown: formData.get("body_markdown"),
    cover_image_url: formData.get("cover_image_url") ?? "",
    media_provenance: formData.get("media_provenance") || "ORIGINAL_COMPANY_MEDIA",
    author_name: formData.get("author_name") ?? "",
    reviewer_name: formData.get("reviewer_name") ?? "",
    sources_text: formData.get("sources_text") ?? "",
    status: formData.get("status") || "DRAFT",
    seo_title: formData.get("seo_title") ?? "",
    meta_description: formData.get("meta_description") ?? "",
    og_image_url: formData.get("og_image_url") ?? "",
  });

  if (!parsed.success) {
    return {
      error: parsed.error.issues[0]?.message || "Please check article fields.",
    };
  }

  const db = createServerClient();
  const payload = {
    slug: parsed.data.slug,
    title: parsed.data.title,
    category: parsed.data.category,
    excerpt: parsed.data.excerpt || null,
    body_markdown: parsed.data.body_markdown,
    cover_image_url: parsed.data.cover_image_url || null,
    media_provenance: parsed.data.media_provenance,
    author_name: parsed.data.author_name || null,
    reviewer_name: parsed.data.reviewer_name || null,
    sources_text: parsed.data.sources_text || null,
    status: parsed.data.status,
    seo_title: parsed.data.seo_title || null,
    meta_description: parsed.data.meta_description || null,
    og_image_url: parsed.data.og_image_url || null,
    published_at:
      parsed.data.status === "PUBLISHED" ? new Date().toISOString() : null,
    updated_by: admin.email,
    updated_at: new Date().toISOString(),
  };

  const { error } = await db
    .from("knowledge_articles")
    .upsert(payload, { onConflict: "slug" });

  if (error) {
    return {
      error:
        "Could not save article. Ensure the CMS & Knowledge migration is applied.",
    };
  }

  await writeAudit(db, admin.email, {
    action: "UPSERT_KNOWLEDGE_ARTICLE",
    target_table: "knowledge_articles",
    record_id: payload.slug,
    summary: `Knowledge article "${payload.title}" saved as ${payload.status}`,
  });

  revalidatePath("/admin/knowledge");
  revalidatePath("/knowledge");
  revalidatePath(`/knowledge/${payload.slug}`);

  return { message: `Saved "${payload.title}" (${payload.status}).` };
}

export async function seedDraftKnowledgeArticlesAction(): Promise<KnowledgeActionState> {
  const admin = await requireAdmin();
  const db = createServerClient();

  const rows = DRAFT_KNOWLEDGE_ARTICLES.map((art) => ({
    ...art,
    media_provenance: "ORIGINAL_COMPANY_MEDIA",
    updated_by: admin.email,
    updated_at: new Date().toISOString(),
  }));

  const { error } = await db
    .from("knowledge_articles")
    .upsert(rows, { onConflict: "slug", ignoreDuplicates: true });

  if (error) {
    return {
      error: "Could not seed draft articles. Ensure the Knowledge Centre migration is applied.",
    };
  }

  await writeAudit(db, admin.email, {
    action: "SEED_KNOWLEDGE_DRAFTS",
    target_table: "knowledge_articles",
    record_id: "seed-12-drafts",
    summary: `Initialized ${rows.length} draft Knowledge Centre articles`,
  });

  revalidatePath("/admin/knowledge");
  return { message: `Synced ${rows.length} draft articles (existing articles preserved).` };
}
