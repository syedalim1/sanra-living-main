import "server-only";

import { readFile } from "node:fs/promises";
import path from "node:path";
import type { SupabaseClient } from "@supabase/supabase-js";
import sharp from "sharp";
import { validateImageSize } from "@/lib/admin/validation";
import { MEDIA_DERIVATIVES_BUCKET, MEDIA_ORIGINALS_BUCKET, isMediaKey, isOriginalKey, mediaUrl } from "./paths";
import { renderProtectedImage, type MediaProfile, type ProtectedImage } from "./watermark";

export const LOGO_PATH = "branding/logo.png";

const LOGO_CACHE_TTL_MS = 5 * 60 * 1000;
let cachedLogo: { buffer: Buffer | null; expiresAt: number } | null = null;
let bundledLogoPromise: Promise<Buffer | null> | null = null;

async function readBundledLogo(): Promise<Buffer | null> {
  bundledLogoPromise ??= readFile(
    path.join(process.cwd(), "public", "SANRA Living Geometric Logo.png")
  )
    .then((raw) =>
      sharp(raw)
        .resize({ width: 480, height: 240, fit: "inside", withoutEnlargement: true })
        .png()
        .toBuffer()
    )
    .catch(() => null);
  return bundledLogoPromise;
}

export async function readWatermarkLogo(db: SupabaseClient) {
  const now = Date.now();
  if (cachedLogo && cachedLogo.expiresAt > now) {
    return cachedLogo.buffer;
  }
  const { data } = await db.storage.from(MEDIA_ORIGINALS_BUCKET).download(LOGO_PATH);
  const buffer = data ? Buffer.from(await data.arrayBuffer()) : await readBundledLogo();
  cachedLogo = { buffer, expiresAt: now + LOGO_CACHE_TTL_MS };
  return buffer;
}

export async function saveWatermarkLogo(db: SupabaseClient, file: File) {
  validateImageSize(file.size);
  const input = Buffer.from(await file.arrayBuffer());
  const image = sharp(input, { failOn: "error", limitInputPixels: 8_000_000 });
  const meta = await image.metadata();
  if (!["jpeg", "png", "webp"].includes(meta.format ?? "") || (meta.pages ?? 1) !== 1) {
    throw new Error("Upload a still JPG, PNG or WebP logo.");
  }
  const png = await image.rotate().resize({ width: 480, height: 240, fit: "inside", withoutEnlargement: true }).png().toBuffer();
  const { error } = await db.storage.from(MEDIA_ORIGINALS_BUCKET).upload(LOGO_PATH, png, {
    contentType: "image/png", upsert: true,
  });
  if (error) throw new Error("The logo could not be saved.");
  cachedLogo = { buffer: png, expiresAt: Date.now() + LOGO_CACHE_TTL_MS };
}

async function archiveOriginal(db: SupabaseClient, key: string, bytes: Buffer, contentType: string) {
  const { error } = await db.storage.from(MEDIA_ORIGINALS_BUCKET).upload(key, bytes, {
    contentType, cacheControl: "0", upsert: false,
  });
  if (error) throw new Error("Could not save the private original. Use regeneration if this image was already processed.");
}

async function writeDerivatives(db: SupabaseClient, key: string, image: ProtectedImage, upsert: boolean) {
  const bucket = db.storage.from(MEDIA_DERIVATIVES_BUCKET);
  const options = { contentType: "image/webp", cacheControl: "31536000", upsert };
  const [mobile, full] = await Promise.all([
    bucket.upload("mobile/" + key, image.mobile, options),
    bucket.upload(key, image.buffer, options),
  ]);
  if (mobile.error || full.error) {
    if (!upsert) {
      const toRemove = [mobile.error ? null : "mobile/" + key, full.error ? null : key].filter(Boolean) as string[];
      if (toRemove.length > 0) await bucket.remove(toRemove).catch(() => undefined);
    }
    throw new Error(mobile.error ? "Could not save the mobile image." : "Could not save the protected image.");
  }
}

export async function archiveAndRender(
  db: SupabaseClient,
  key: string,
  bytes: Buffer,
  profile: MediaProfile,
  logo?: Buffer | null
) {
  if (!isOriginalKey(key)) throw new Error("Invalid image key.");
  validateImageSize(bytes.length);
  const applyWatermark = profile !== "catalog";
  const image = await renderProtectedImage(
    bytes,
    profile,
    !applyWatermark ? null : logo === undefined ? await readWatermarkLogo(db) : logo,
    { watermark: applyWatermark }
  );
  await archiveOriginal(db, key, bytes, image.sourceType);
  return image;
}

export async function storeProtectedMedia(
  db: SupabaseClient,
  key: string,
  bytes: Buffer,
  profile: MediaProfile,
  logo?: Buffer | null
) {
  if (!isMediaKey(key)) throw new Error("Invalid protected image key.");
  validateImageSize(bytes.length);
  const applyWatermark = profile !== "catalog";
  const image = await renderProtectedImage(
    bytes,
    profile,
    !applyWatermark ? null : logo === undefined ? await readWatermarkLogo(db) : logo,
    { watermark: applyWatermark }
  );
  try {
    await Promise.all([
      archiveOriginal(db, key, bytes, image.sourceType),
      writeDerivatives(db, key, image, false),
    ]);
    return mediaUrl(key);
  } catch (error) {
    await Promise.all([
      removeOriginal(db, key).catch(() => undefined),
      db.storage.from(MEDIA_DERIVATIVES_BUCKET).remove([key, "mobile/" + key]).catch(() => undefined),
    ]);
    throw error;
  }
}

export async function regenerateMedia(db: SupabaseClient, key: string, profile: MediaProfile, logo?: Buffer | null) {
  if (!isMediaKey(key)) throw new Error("Invalid protected image key.");
  const original = await db.storage.from(MEDIA_ORIGINALS_BUCKET).download(key);
  if (!original.data) throw new Error("A clean private original is required for regeneration.");
  const applyWatermark = profile !== "catalog";
  const image = await renderProtectedImage(
    Buffer.from(await original.data.arrayBuffer()),
    profile,
    !applyWatermark ? null : logo === undefined ? await readWatermarkLogo(db) : logo,
    { watermark: applyWatermark }
  );
  await writeDerivatives(db, key, image, true);
}

export async function removeOriginal(db: SupabaseClient, key: string) {
  if (!isOriginalKey(key)) return null;
  const { error } = await db.storage.from(MEDIA_ORIGINALS_BUCKET).remove([key]);
  return error;
}

export async function removeProtectedMedia(db: SupabaseClient, key: string) {
  if (!isMediaKey(key)) return;
  const { error } = await db.storage.from(MEDIA_DERIVATIVES_BUCKET).remove([key, "mobile/" + key]);
  if (error) throw new Error("Image cleanup failed.");
  const originalError = await removeOriginal(db, key);
  if (originalError) throw new Error("Original image cleanup failed.");
}
