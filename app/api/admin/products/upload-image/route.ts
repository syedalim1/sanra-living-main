import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin/auth";
import { buildStoragePath, uploadImageFile } from "@/lib/admin/images";
import { validateImageSize } from "@/lib/admin/validation";
import { createServerClient } from "@/lib/supabase/server";

const ALLOWED_KINDS = new Set([
  "ms-main",
  "ss-main",
  "ms-gallery",
  "ss-gallery",
  "gallery",
  "top-wood",
  "top-stone",
]);

export async function POST(request: Request) {
  try {
    await requireAdmin();
  } catch {
    return NextResponse.json(
      { ok: false, error: "Unauthorized." },
      { status: 401, headers: { "Cache-Control": "no-store" } }
    );
  }

  try {
    const formData = await request.formData();
    const file = formData.get("file");
    const rawSku = String(formData.get("sku") ?? "").trim().toUpperCase();
    const kind = String(formData.get("kind") ?? "").trim().toLowerCase();

    if (!ALLOWED_KINDS.has(kind)) {
      return NextResponse.json(
        { ok: false, error: "Invalid image upload kind." },
        { status: 400, headers: { "Cache-Control": "no-store" } }
      );
    }

    if (!(file instanceof File) || file.size <= 0) {
      return NextResponse.json(
        { ok: false, error: "Choose a valid image file." },
        { status: 400, headers: { "Cache-Control": "no-store" } }
      );
    }

    validateImageSize(file.size);

    const skuSegment = rawSku || "DRAFT";
    const db = createServerClient();
    const url = await uploadImageFile(db, buildStoragePath(skuSegment, kind), file);

    return NextResponse.json(
      { ok: true, url },
      { status: 200, headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Image upload failed. Try a JPG, PNG or WEBP.";
    return NextResponse.json(
      { ok: false, error: message },
      { status: 400, headers: { "Cache-Control": "no-store" } }
    );
  }
}
