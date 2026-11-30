import { describe, expect, it, vi } from "vitest";
import sharp from "sharp";
import { PDFDocument, PDFName, PDFRawStream } from "pdf-lib";

vi.mock("server-only", () => ({}));

const { fakeStore, logoPromise } = vi.hoisted(() => {
  const order = {
    id: "11111111-1111-4111-8111-111111111111",
    tracking_code: "SANRA-AAAA",
    customer_name_masked: "R***sh",
    phone_last_4: "5303",
    current_stage: "WELDED",
    configured_items_json: [{ name: "Cafe Table", size: "4x2 ft", quantity: 1 }],
    warranty_years: 10,
    warranty_terms: "10-year SS structural TIG weld guarantee.",
    delivered_on: null as string | null,
    warranty_expiry_date: null as string | null,
    created_at: "2026-11-17T10:00:00.000Z",
    archived: false,
  };

  return {
    logoPromise: import("sharp").then((mod) =>
      mod.default({
        create: { width: 96, height: 32, channels: 4, background: { r: 162, g: 67, b: 43, alpha: 1 } },
      }).png().toBuffer()
    ),
    fakeStore: {
      async findOrderByCode(code: string) {
        if (code === order.tracking_code) return order;
        if (code === "SLO-B1B2C3D4") {
          return { ...order, tracking_code: code, current_stage: "READY", delivered_on: null, warranty_expiry_date: null };
        }
        return code === "SLO-A1B2C3D4"
          ? {
              ...order,
              tracking_code: code,
              current_stage: "DELIVERED",
              delivered_on: "2026-11-17",
              warranty_expiry_date: "2036-11-17",
            }
          : null;
      },
      async countRecentFailures() {
        return 0;
      },
      async logAttempt() {},
      async getStageEvents() {
        return [];
      },
      async getVisiblePhotos() {
        return [];
      },
    },
  };
});

vi.mock("@/lib/supabase/server", () => ({
  createServerClient: vi.fn(() => ({
    storage: {
      from: (bucket: string) => ({
        download: async (key: string) => {
          if (bucket === "sanra-image-originals" && key === "branding/logo.png") {
            const buf = await logoPromise;
            return { data: new Blob([new Uint8Array(buf)], { type: "image/png" }), error: null };
          }
          return { data: null, error: { message: "Not found" } };
        },
      }),
    },
  })),
}));

vi.mock("@/lib/tracking/supabaseStore", () => ({
  createTrackingStore: vi.fn(() => fakeStore),
}));

vi.mock("@/lib/tracking/rateLimit", () => ({
  checkTrackIpRateLimit: vi.fn(async () => true),
}));

describe("customer tracking and warranty routes", () => {
  it("serves a Ready SLO order and its certificate only with the correct phone digits", async () => {
    const { POST: track } = await import("@/app/api/track/route");
    const { POST: warranty } = await import("@/app/api/warranty-pdf/route");
    const request = (path: string, last4: string) => new Request(`http://localhost/api/${path}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-forwarded-for": "198.51.100.202",
      },
      body: JSON.stringify({ tracking_code: "slo-a1b2c3d4", phone_last_4: last4 }),
    });

    for (const [path, route] of [["track", track], ["warranty-pdf", warranty]] as const) {
      const denied = await route(request(path, "1111") as never);
      expect(denied.status).toBe(404);
      expect(denied.headers.get("cache-control")).toBe("no-store");
      await expect(denied.json()).resolves.toEqual({ error: "No order found. Please check your code and phone digits." });
    }

    const tracking = await track(request("track", "5303") as never);
    expect(tracking.status).toBe(200);
    expect(tracking.headers.get("cache-control")).toBe("no-store");
    const result = await tracking.json();
    expect(result).toMatchObject({
      current_stage: "DELIVERED",
      warranty_available: true,
      warranty_start_date: "2026-11-17",
      warranty_expiry_date: "2036-11-17",
      warranty_years: 10,
      customer_phone_masked: "+91 ******5303",
    });
    expect(result).not.toHaveProperty("tracking_code");
    expect(result).not.toHaveProperty("customer_phone_full");

    const pdf = await warranty(request("warranty-pdf", "5303") as never);
    expect(pdf.status).toBe(200);
    expect(pdf.headers.get("content-disposition")).toContain("SANRA-Warranty-SLO-A1B2C3D4.pdf");
    const pdfBuf = Buffer.from(await pdf.arrayBuffer());
    expect(pdfBuf.subarray(0, 4).toString()).toBe("%PDF");
    const loadedPdf = await PDFDocument.load(pdfBuf);
    let hasUploadedLogo = false;
    for (const [, obj] of loadedPdf.context.enumerateIndirectObjects()) {
      if (obj instanceof PDFRawStream && obj.dict.get(PDFName.of("Subtype")) === PDFName.of("Image")) {
        if (Number(obj.dict.get(PDFName.of("Width"))?.toString()) === 96 && Number(obj.dict.get(PDFName.of("Height"))?.toString()) === 32) {
          hasUploadedLogo = true;
        }
      }
    }
    expect(hasUploadedLogo).toBe(true);
    void sharp;
  }, 10000);

  it("refuses to issue a warranty certificate before DELIVERED handover", async () => {
    const { POST } = await import("@/app/api/warranty-pdf/route");

    for (const code of ["SANRA-AAAA", "SLO-B1B2C3D4"]) {
      const request = new Request("http://localhost/api/warranty-pdf", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-forwarded-for": "198.51.100.201",
        },
        body: JSON.stringify({
          tracking_code: code,
          phone_last_4: "5303",
        }),
      });

      const response = await POST(request as never);

      expect(response.status).toBe(409);
      expect(response.headers.get("cache-control")).toBe("no-store");
      await expect(response.json()).resolves.toEqual({
        error: "Warranty certificate is not available yet.",
      });
    }
  });
});
