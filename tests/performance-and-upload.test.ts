import { beforeEach, describe, expect, it, vi } from "vitest";
import sharp from "sharp";

const { requireAdmin, uploadImageFile, rpc, from, revalidatePath, revalidateTag } = vi.hoisted(() => ({
  requireAdmin: vi.fn(),
  uploadImageFile: vi.fn(),
  rpc: vi.fn(),
  from: vi.fn(),
  revalidatePath: vi.fn(),
  revalidateTag: vi.fn(),
}));

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath, revalidateTag }));
vi.mock("next/navigation", () => ({ redirect: vi.fn() }));
vi.mock("@/lib/admin/auth", () => ({ requireAdmin }));
vi.mock("@/lib/supabase/server", () => ({
  createServerClient: () => ({ from, rpc }),
  supabaseServer: {},
}));
vi.mock("@/lib/admin/images", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/admin/images")>();
  return {
    ...actual,
    uploadImageFile,
    removeStoredImage: vi.fn(),
  };
});

import { POST as uploadImagePost } from "@/app/api/admin/products/upload-image/route";
import { saveProductAction } from "@/app/admin/(dashboard)/products/actions";
import { renderProtectedImage } from "@/lib/media/watermark";
import { runWithConcurrency } from "@/lib/admin/clientImageUpload";

const productId = "9c64f616-6c6b-4d7c-b6cd-f6ec0d3bd707";
const validMsUrl = "/api/media/catalog/products/SANRA-T-1/ms-main-11111111-1111-4111-8111-111111111111.webp";

describe("admin immediate upload endpoint & metadata save optimization", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    requireAdmin.mockResolvedValue({ email: "admin@example.test" });
    uploadImageFile.mockResolvedValue(validMsUrl);
    rpc.mockResolvedValue({ data: productId, error: null });
    from.mockReturnValue({
      select: () => ({
        eq: (column: string) => ({
          maybeSingle: async () => ({
            data:
              column === "id"
                ? {
                    id: productId,
                    sku: "SANRA-T-1",
                    main_image_url: validMsUrl,
                    ms_main_image_url: validMsUrl,
                    ss_main_image_url: null,
                    hover_blueprint_img: null,
                    top_category_images: {},
                  }
                : null,
            error: null,
          }),
        }),
      }),
    });
  });

  it("rejects unauthenticated image upload requests", async () => {
    requireAdmin.mockRejectedValueOnce(new Error("Unauthorized"));
    const body = new FormData();
    body.set("kind", "ms-main");
    body.set("sku", "SANRA-T-1");
    body.set("file", new File([new Uint8Array([1, 2, 3])], "test.webp", { type: "image/webp" }));

    const res = await uploadImagePost(new Request("http://localhost/api/admin/products/upload-image", { method: "POST", body }));
    expect(res.status).toBe(401);
  });

  it("uploads a single image immediately for an authenticated admin", async () => {
    const body = new FormData();
    body.set("kind", "ms-main");
    body.set("sku", "SANRA-T-1");
    body.set("file", new File([new Uint8Array(1024)], "table.webp", { type: "image/webp" }));

    const res = await uploadImagePost(new Request("http://localhost/api/admin/products/upload-image", { method: "POST", body }));
    const json = await res.json();
    expect(res.status).toBe(200);
    expect(json).toEqual({ ok: true, url: validMsUrl });
    expect(uploadImageFile).toHaveBeenCalledTimes(1);
  });

  it("saves metadata using pre-uploaded URLs without re-uploading images and uses targeted revalidation", async () => {
    const form = new FormData();
    form.set("id", productId);
    form.set("sku", "SANRA-T-1");
    form.set("name", "Commercial Table");
    form.set("category", "SS & MS Tables");
    form.set("product_type", "TABLE");
    form.set("warranty_text", "5-Yr Warranty");
    form.set("ms_main_image_url", validMsUrl);

    const t0 = performance.now();
    const res = await saveProductAction({}, form);
    const elapsedMs = performance.now() - t0;

    expect(res).toEqual({ ok: true });
    expect(uploadImageFile).not.toHaveBeenCalled();
    expect(revalidatePath).toHaveBeenCalledWith("/products/sanra-t-1");
    expect(revalidatePath).not.toHaveBeenCalledWith("/products/[sku]", "page");
    expect(elapsedMs).toBeLessThan(1000);
  });

  it("bounds parallel upload concurrency to the configured limit", async () => {
    let active = 0;
    let peak = 0;
    const tasks = Array.from({ length: 8 }, (_, i) => async () => {
      active += 1;
      peak = Math.max(peak, active);
      await new Promise((r) => setTimeout(r, 15));
      active -= 1;
      return i;
    });

    const results = await runWithConcurrency(tasks, 3);
    expect(peak).toBeLessThanOrEqual(3);
    expect(results.every((r) => r.status === "fulfilled")).toBe(true);
  });

  it("renders watermarked full + mobile WebP derivatives quickly without intermediate PNG", async () => {
    const raw = await sharp({
      create: { width: 2000, height: 1500, channels: 3, background: { r: 215, g: 215, b: 215 } },
    })
      .jpeg({ quality: 90 })
      .toBuffer();

    const t0 = performance.now();
    const out = await renderProtectedImage(raw, "catalog", null);
    const ms = performance.now() - t0;

    expect(out.width).toBe(1600);
    expect(out.height).toBe(1200);
    expect(out.buffer.length).toBeGreaterThan(0);
    expect(out.mobile.length).toBeGreaterThan(0);
    expect(out.mobile.length).toBeLessThan(out.buffer.length);
    expect(ms).toBeLessThan(1500);
  });
});
