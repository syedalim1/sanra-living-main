"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdmin } from "@/lib/admin/auth";
import { writeAudit } from "@/lib/admin/audit";
import { createServerClient } from "@/lib/supabase/server";
import { DEFAULT_MEDIA_REGISTRY } from "@/lib/media/registry";

export interface RegistryActionState {
  error?: string;
  message?: string;
}

const UpsertMediaSchema = z.object({
  slot_key: z.string().trim().min(2).max(100),
  title: z.string().trim().min(2).max(160),
  media_type: z.enum(["IMAGE", "VIDEO"]),
  asset_url: z.string().trim().min(1).max(600),
  poster_url: z.string().trim().max(600).optional().default(""),
  alt_text: z.string().trim().min(2).max(300),
  caption: z.string().trim().max(400).optional().default(""),
  focal_point: z.string().trim().max(60).optional().default("center center"),
  section_target: z.string().trim().min(2).max(80),
  service_slug: z.string().trim().max(120).optional().default(""),
  project_id: z.string().trim().max(60).optional().default(""),
  replacement_status: z.enum([
    "TEMPORARY_STOCK",
    "AI_CONCEPT",
    "ORIGINAL_COMPANY_MEDIA",
    "VERIFIED_PROJECT_MEDIA",
    "REPLACEMENT_REQUIRED",
  ]),
  published: z.boolean(),
});

export async function seedDefaultMediaRegistryAction(): Promise<RegistryActionState> {
  const admin = await requireAdmin();
  const db = createServerClient();

  try {
    const rows = DEFAULT_MEDIA_REGISTRY.map((item) => ({
      ...item,
      updated_at: new Date().toISOString(),
    }));
    const { error } = await db
      .from("media_assets")
      .upsert(rows, { onConflict: "slot_key" });

    if (error) {
      return {
        error:
          "Could not initialize media_assets table. Ensure the media_assets migration has been applied.",
      };
    }

    await writeAudit(db, admin.email, {
      action: "SEED_MEDIA_REGISTRY",
      target_table: "media_assets",
      target_id: "default-registry",
      summary: `Synced ${rows.length} default media slots`,
    });

    revalidatePath("/admin/media");
    return { message: `Synced ${rows.length} default media slots to the registry.` };
  } catch {
    return { error: "Failed to sync default media registry." };
  }
}

export async function saveMediaAssetAction(
  _: RegistryActionState,
  formData: FormData
): Promise<RegistryActionState> {
  const admin = await requireAdmin();

  const parsed = UpsertMediaSchema.safeParse({
    slot_key: formData.get("slot_key"),
    title: formData.get("title"),
    media_type: formData.get("media_type"),
    asset_url: formData.get("asset_url"),
    poster_url: formData.get("poster_url") ?? "",
    alt_text: formData.get("alt_text"),
    caption: formData.get("caption") ?? "",
    focal_point: formData.get("focal_point") || "center center",
    section_target: formData.get("section_target") || "GENERAL",
    service_slug: formData.get("service_slug") ?? "",
    project_id: formData.get("project_id") ?? "",
    replacement_status: formData.get("replacement_status"),
    published: formData.get("published") === "on",
  });

  if (!parsed.success) {
    return { error: "Please check all required media asset fields." };
  }

  const db = createServerClient();
  const payload = {
    slot_key: parsed.data.slot_key,
    title: parsed.data.title,
    media_type: parsed.data.media_type,
    asset_url: parsed.data.asset_url,
    poster_url: parsed.data.poster_url || null,
    alt_text: parsed.data.alt_text,
    caption: parsed.data.caption || null,
    focal_point: parsed.data.focal_point || "center center",
    section_target: parsed.data.section_target,
    service_slug: parsed.data.service_slug || null,
    project_id:
      parsed.data.project_id && z.uuid().safeParse(parsed.data.project_id).success
        ? parsed.data.project_id
        : null,
    replacement_status: parsed.data.replacement_status,
    published: parsed.data.published,
    updated_at: new Date().toISOString(),
  };

  try {
    const { error } = await db
      .from("media_assets")
      .upsert(payload, { onConflict: "slot_key" });

    if (error) {
      return {
        error:
          "Could not save media asset. Verify the media_assets migration is applied.",
      };
    }

    await writeAudit(db, admin.email, {
      action: "UPSERT_MEDIA_ASSET",
      target_table: "media_assets",
      target_id: payload.slot_key,
      summary: `Saved media slot ${payload.slot_key} (${payload.replacement_status})`,
    });

    revalidatePath("/admin/media");
    revalidatePath("/");
    revalidatePath("/projects");
    revalidatePath("/services");
    revalidatePath("/manufacturing");
    revalidatePath("/materials-and-finishes");

    return { message: `Saved media slot "${payload.slot_key}".` };
  } catch {
    return { error: "Unexpected error saving media asset." };
  }
}
