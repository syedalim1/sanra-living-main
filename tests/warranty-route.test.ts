import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const { fakeStore } = vi.hoisted(() => {
  const order = {
    id: "11111111-1111-4111-8111-111111111111",
    tracking_code: "SANRA-AAAA",
    customer_name_masked: "R***sh",
    phone_last_4: "5303",
    current_stage: "WELDED",
    configured_items_json: [{ name: "Cafe Table", size: "4x2 ft", quantity: 1 }],
    warranty_years: 10,
    warranty_expiry_date: "2036-11-17",
    created_at: "2026-11-17T10:00:00.000Z",
    archived: false,
  };

  return {
    fakeStore: {
      async findOrderByCode(code: string) {
        if (code === order.tracking_code) return order;
        return code === "SLO-A1B2C3D4"
          ? { ...order, tracking_code: code, current_stage: "READY" }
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
  createServerClient: vi.fn(() => ({})),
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
      current_stage: "READY",
      warranty_available: true,
      customer_phone_masked: "+91 ******5303",
    });
    expect(result).not.toHaveProperty("tracking_code");
    expect(result).not.toHaveProperty("customer_phone_full");

    const pdf = await warranty(request("warranty-pdf", "5303") as never);
    expect(pdf.status).toBe(200);
    expect(pdf.headers.get("content-disposition")).toContain("SANRA-Warranty-SLO-A1B2C3D4.pdf");
    expect(Buffer.from(await pdf.arrayBuffer()).subarray(0, 4).toString()).toBe("%PDF");
  }, 10000);

  it("refuses to issue a warranty certificate before READY", async () => {
    const { POST } = await import("@/app/api/warranty-pdf/route");

    const request = new Request("http://localhost/api/warranty-pdf", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-forwarded-for": "198.51.100.201",
      },
      body: JSON.stringify({
        tracking_code: "SANRA-AAAA",
        phone_last_4: "5303",
      }),
    });

    const response = await POST(request as never);

    expect(response.status).toBe(409);
    expect(response.headers.get("cache-control")).toBe("no-store");
    await expect(response.json()).resolves.toEqual({
      error: "Warranty certificate is not available yet.",
    });
  });
});
