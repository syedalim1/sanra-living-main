"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath, revalidateTag } from "next/cache";
import sharp from "sharp";
import { z } from "zod";
import { requireAdmin } from "@/lib/admin/auth";
import { writeAudit } from "@/lib/admin/audit";
import { createServerClient } from "@/lib/supabase/server";
import { DEFAULT_MEDIA_REGISTRY } from "@/lib/media/registry";

export interface RegistryActionState {
  error?: string;
  message?: string;
}

const MARKETING_BUCKET = "sanra-marketing-media";
const MAX_IMAGE_BYTES = 10 * 1024 * 1024;
const MAX_VIDEO_BYTES = 25 * 1024 * 1024;

const UpsertMediaSchema = z.object({
  slot_key: z.string().trim().min(2).max(100),
  title: z.string().trim().min(2).max(160),
  media_type: z.enum(["IMAGE", "VIDEO"]),
  asset_url: z.string().trim().max(600).optional().default(""),
  mobile_asset_url: z.string().trim().max(600).optional().default(""),
  poster_url: z.string().trim().max(600).optional().default(""),
  alt_text: z.string().trim().min(2).max(300),
  caption: z.string().trim().max(400).optional().default(""),
  focal_point: z.string().trim().max(60).optional().default("center center"),
  section_target: z.string().trim().min(2).max(80),
  service_slug: z.string().trim().max(120).optional().default(""),
  provenance_type: z.enum([
    "AI_CONCEPT",
    "LICENSED_STOCK",
    "REPRESENTATIVE_FACTORY",
    "ORIGINAL_SANRA_FACTORY",
    "VERIFIED_SANRA_PROJECT",
    "ORIGINAL_PRODUCT_PHOTO",
  ]),
  replacement_status: z.enum([
    "TEMPORARY_STOCK",
    "AI_CONCEPT",
    "ORIGINAL_COMPANY_MEDIA",
    "VERIFIED_PROJECT_MEDIA",
    "REPLACEMENT_REQUIRED",
  ]),
  published: z.boolean(),
});

function revalidatePublicVisuals() {
  try {
    revalidateTag("sanra-website-visuals", { expire: 0 });
  } catch {
    // Ignore outside request context
  }
  revalidatePath("/admin/media");
  revalidatePath("/");
  revalidatePath("/services");
  revalidatePath("/services/[slug]", "page");
  revalidatePath("/architects-interior-designers");
  revalidatePath("/manufacturing");
  revalidatePath("/materials-and-finishes");
  revalidatePath("/about");
  revalidatePath("/projects");
  revalidatePath("/knowledge");
  revalidatePath("/industries/[slug]", "page");
}

function isProtectedCatalogUrl(url: string): boolean {
  const lower = url.toLowerCase();
  return (
    lower.includes("/api/media/catalog/") ||
    lower.includes("sanra-image-originals") ||
    lower.includes("sanra-image-derivatives")
  );
}

async function uploadMarketingFile(
  db: ReturnType<typeof createServerClient>,
  slotKey: string,
  file: File,
  kind: "desktop" | "mobile" | "poster",
  expectedMediaType: "IMAGE" | "VIDEO"
): Promise<string> {
  const isVideo =
    kind === "desktop" &&
    expectedMediaType === "VIDEO" &&
    (file.type === "video/mp4" || file.type === "video/webm");

  if (isVideo) {
    if (file.size > MAX_VIDEO_BYTES) {
      throw new Error("Video upload exceeds 25 MB limit.");
    }
    const ext = file.type === "video/webm" ? "webm" : "mp4";
    const storagePath = `visuals/${slotKey}/${kind}-${randomUUID()}.${ext}`;
    const buffer = Buffer.from(await file.arrayBuffer());
    const { error } = await db.storage
      .from(MARKETING_BUCKET)
      .upload(storagePath, buffer, {
        contentType: file.type,
        cacheControl: "31536000",
        upsert: false,
      });
    if (error) {
      throw new Error(
        "Marketing storage bucket is not provisioned yet. Apply the Website Visuals migration first."
      );
    }
    const { data } = db.storage.from(MARKETING_BUCKET).getPublicUrl(storagePath);
    return data.publicUrl;
  }

  // Image upload: validate and convert to compressed WebP
  if (!["image/jpeg", "image/png", "image/webp", "image/avif"].includes(file.type)) {
    throw new Error("Unsupported image format. Upload WebP, AVIF, PNG, or JPEG.");
  }
  if (file.size > MAX_IMAGE_BYTES) {
    throw new Error("Image upload exceeds 10 MB limit.");
  }
  const inputBuffer = Buffer.from(await file.arrayBuffer());
  const maxWidth = kind === "mobile" ? 900 : 1800;
  const webpBuffer = await sharp(inputBuffer)
    .rotate()
    .resize({ width: maxWidth, withoutEnlargement: true })
    .webp({ quality: 84 })
    .toBuffer();

  const storagePath = `visuals/${slotKey}/${kind}-${randomUUID()}.webp`;
  const { error } = await db.storage
    .from(MARKETING_BUCKET)
    .upload(storagePath, webpBuffer, {
      contentType: "image/webp",
      cacheControl: "31536000",
      upsert: false,
    });

  if (error) {
    throw new Error(
      "Marketing storage bucket is not provisioned yet. Apply the Website Visuals migration first."
    );
  }
  const { data } = db.storage.from(MARKETING_BUCKET).getPublicUrl(storagePath);
  return data.publicUrl;
}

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
      .upsert(rows, { onConflict: "slot_key", ignoreDuplicates: true });

    if (error) {
      return {
        error:
          "Could not sync media_assets table. Ensure the Website Visuals migrations have been applied.",
      };
    }

    await writeAudit(db, admin.email, {
      action: "SEED_MEDIA_REGISTRY",
      target_table: "media_assets",
      target_id: "default-registry",
      summary: `Synced ${rows.length} Website Visuals slots`,
    });

    revalidatePublicVisuals();
    return { message: `Synced ${rows.length} Website Visuals slots (existing edits preserved).` };
  } catch {
    return { error: "Failed to sync Website Visuals registry." };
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
    asset_url: formData.get("asset_url") ?? "",
    mobile_asset_url: formData.get("mobile_asset_url") ?? "",
    poster_url: formData.get("poster_url") ?? "",
    alt_text: formData.get("alt_text"),
    caption: formData.get("caption") ?? "",
    focal_point: formData.get("focal_point") || "center center",
    section_target: formData.get("section_target") || "GENERAL",
    service_slug: formData.get("service_slug") ?? "",
    provenance_type: formData.get("provenance_type") || "LICENSED_STOCK",
    replacement_status: formData.get("replacement_status"),
    published: formData.get("published") === "on",
  });

  if (!parsed.success) {
    return { error: "Please check all required Website Visuals fields." };
  }

  if (
    isProtectedCatalogUrl(parsed.data.asset_url) ||
    isProtectedCatalogUrl(parsed.data.mobile_asset_url)
  ) {
    return {
      error:
        "Catalogue product media cannot be linked or overwritten from Website Visuals. Use /admin/products instead.",
    };
  }

  const db = createServerClient();

  try {
    // Load existing slot to snapshot previous version before overwriting
    const { data: existingRow } = await db
      .from("media_assets")
      .select("asset_url, mobile_asset_url, poster_url, provenance_type")
      .eq("slot_key", parsed.data.slot_key)
      .maybeSingle();

    let nextAssetUrl = parsed.data.asset_url;
    let nextMobileUrl = parsed.data.mobile_asset_url;
    let nextPosterUrl = parsed.data.poster_url;

    const desktopFile = formData.get("desktop_file");
    if (desktopFile instanceof File && desktopFile.size > 0) {
      nextAssetUrl = await uploadMarketingFile(
        db,
        parsed.data.slot_key,
        desktopFile,
        "desktop",
        parsed.data.media_type
      );
    }

    const mobileFile = formData.get("mobile_file");
    if (mobileFile instanceof File && mobileFile.size > 0) {
      nextMobileUrl = await uploadMarketingFile(
        db,
        parsed.data.slot_key,
        mobileFile,
        "mobile",
        "IMAGE"
      );
    }

    const posterFile = formData.get("poster_file");
    if (posterFile instanceof File && posterFile.size > 0) {
      nextPosterUrl = await uploadMarketingFile(
        db,
        parsed.data.slot_key,
        posterFile,
        "poster",
        "IMAGE"
      );
    }

    const mediaChanged =
      existingRow &&
      (existingRow.asset_url !== nextAssetUrl ||
        (existingRow.mobile_asset_url ?? "") !== nextMobileUrl ||
        (existingRow.poster_url ?? "") !== nextPosterUrl);

    const payload: Record<string, unknown> = {
      slot_key: parsed.data.slot_key,
      title: parsed.data.title,
      media_type: parsed.data.media_type,
      asset_url: nextAssetUrl,
      mobile_asset_url: nextMobileUrl || null,
      poster_url: nextPosterUrl || null,
      alt_text: parsed.data.alt_text,
      caption: parsed.data.caption || null,
      focal_point: parsed.data.focal_point || "center center",
      section_target: parsed.data.section_target,
      service_slug: parsed.data.service_slug || null,
      provenance_type: parsed.data.provenance_type,
      replacement_status: parsed.data.replacement_status,
      published: parsed.data.published,
      updated_at: new Date().toISOString(),
    };

    if (mediaChanged && existingRow?.asset_url) {
      payload.previous_asset_url = existingRow.asset_url;
      payload.previous_mobile_asset_url = existingRow.mobile_asset_url ?? null;
      payload.previous_poster_url = existingRow.poster_url ?? null;
      payload.previous_provenance = existingRow.provenance_type ?? null;
      payload.replaced_at = new Date().toISOString();
    }

    const { error } = await db
      .from("media_assets")
      .upsert(payload, { onConflict: "slot_key" });

    if (error) {
      return {
        error:
          "Could not save visual slot. Verify the Website Visuals migrations are applied.",
      };
    }

    await writeAudit(db, admin.email, {
      action: "UPSERT_MEDIA_ASSET",
      target_table: "media_assets",
      target_id: parsed.data.slot_key,
      summary: `Updated Website Visual "${parsed.data.slot_key}" (${parsed.data.provenance_type})`,
    });

    revalidatePublicVisuals();
    return { message: `Saved & revalidated "${parsed.data.slot_key}".` };
  } catch (err) {
    return {
      error: err instanceof Error ? err.message : "Unexpected error saving Website Visual.",
    };
  }
}

export async function restorePreviousMediaAssetAction(
  _: RegistryActionState,
  formData: FormData
): Promise<RegistryActionState> {
  const admin = await requireAdmin();
  const slotKey = String(formData.get("slot_key") ?? "").trim();
  if (!slotKey) return { error: "Missing slot key." };

  const db = createServerClient();
  const { data: row, error } = await db
    .from("media_assets")
    .select("*")
    .eq("slot_key", slotKey)
    .maybeSingle();

  if (error || !row || !row.previous_asset_url) {
    return { error: "No previous version available to restore for this slot." };
  }

  const { error: updateErr } = await db
    .from("media_assets")
    .update({
      asset_url: row.previous_asset_url,
      mobile_asset_url: row.previous_mobile_asset_url ?? null,
      poster_url: row.previous_poster_url ?? null,
      provenance_type: row.previous_provenance || row.provenance_type,
      previous_asset_url: row.asset_url,
      previous_mobile_asset_url: row.mobile_asset_url ?? null,
      previous_poster_url: row.poster_url ?? null,
      previous_provenance: row.provenance_type,
      updated_at: new Date().toISOString(),
    })
    .eq("slot_key", slotKey);

  if (updateErr) {
    return { error: "Unable to restore previous version." };
  }

  await writeAudit(db, admin.email, {
    action: "RESTORE_MEDIA_ASSET",
    target_table: "media_assets",
    target_id: slotKey,
    summary: `Restored previous visual for "${slotKey}"`,
  });

  revalidatePublicVisuals();
  return { message: `Restored previous version for "${slotKey}".` };
}
