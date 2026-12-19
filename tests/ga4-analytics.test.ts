import { beforeEach, describe, expect, it, vi } from "vitest";
import fs from "node:fs";
import path from "node:path";
import {
  captureAttribution,
  isPrivateTrackingPath,
  isValidGa4MeasurementId,
  trackEvent,
  trackPageView,
} from "../lib/analytics";

const ROOT = path.resolve(__dirname, "..");

function createMockWindow(search = "", pathname = "/products") {
  const store = new Map<string, string>();
  const gtagCalls: unknown[][] = [];
  const fbqCalls: unknown[][] = [];
  const mockWin = {
    location: {
      search,
      pathname,
      href: `https://www.sanraliving.com${pathname}${search}`,
    },
    sessionStorage: {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => {
        store.set(k, v);
      },
    },
    gtag: vi.fn((...args: unknown[]) => gtagCalls.push(args)),
    fbq: vi.fn((...args: unknown[]) => fbqCalls.push(args)),
    dataLayer: [] as unknown[],
  };
  return { mockWin, gtagCalls, fbqCalls, store };
}

describe("GA4 Analytics & Meta Ads UTM Attribution", () => {
  beforeEach(() => {
    vi.unstubAllGlobals();
  });

  it("validates GA4 Measurement IDs strictly", () => {
    expect(isValidGa4MeasurementId("G-ABCD1234EF")).toBe(true);
    expect(isValidGa4MeasurementId("G-123456")).toBe(true);
    expect(isValidGa4MeasurementId("UA-12345-1")).toBe(false);
    expect(isValidGa4MeasurementId("GTM-PLQWJT6F")).toBe(false);
    expect(isValidGa4MeasurementId("';alert(1);//")).toBe(false);
    expect(isValidGa4MeasurementId(undefined)).toBe(false);
  });

  it("blocks tracking on /admin and /track routes", () => {
    expect(isPrivateTrackingPath("/admin")).toBe(true);
    expect(isPrivateTrackingPath("/admin/products")).toBe(true);
    expect(isPrivateTrackingPath("/track")).toBe(true);
    expect(isPrivateTrackingPath("/track/ORD-123")).toBe(true);
    expect(isPrivateTrackingPath("/products")).toBe(false);
    expect(isPrivateTrackingPath("/enquiry")).toBe(false);
  });

  it("captures and forwards all Meta Ads UTM parameters and fbclid", () => {
    const { mockWin, gtagCalls, fbqCalls } = createMockWindow(
      "?utm_source=meta&utm_medium=paid_social&utm_campaign=chairs_q4&utm_term=dining&utm_content=reel_1&fbclid=fb123"
    );
    vi.stubGlobal("window", mockWin);
    vi.stubGlobal("document", {
      referrer: "https://l.facebook.com/",
      title: "Catalog | SANRA LIVING",
      documentElement: { dataset: {} },
    });

    const attr = captureAttribution();
    expect(attr).toMatchObject({
      utm_source: "meta",
      utm_medium: "paid_social",
      utm_campaign: "chairs_q4",
      utm_term: "dining",
      utm_content: "reel_1",
      fbclid: "fb123",
      landing_page: "/products",
    });

    trackPageView("/products?utm_source=meta");
    expect(gtagCalls).toHaveLength(1);
    expect(gtagCalls[0][1]).toBe("page_view");
    expect(gtagCalls[0][2]).toMatchObject({
      page_path: "/products?utm_source=meta",
      utm_source: "meta",
      utm_term: "dining",
      utm_content: "reel_1",
      fbclid: "fb123",
    });
    expect(fbqCalls).toEqual([["track", "PageView"]]);
  });

  it("emits GA4 standard add_to_cart and generate_lead without duplicating Meta Pixel events", () => {
    const { mockWin, gtagCalls, fbqCalls } = createMockWindow("", "/products/sanra-chair-001");
    vi.stubGlobal("window", mockWin);
    vi.stubGlobal("document", {
      referrer: "",
      title: "Chair",
      documentElement: { dataset: {} },
    });

    trackEvent("add_to_enquiry_list", { sku: "SANRA-CHAIR-001", quantity: 10 });
    expect(gtagCalls.map((c) => c[1])).toEqual(["add_to_enquiry_list", "add_to_cart"]);
    expect(fbqCalls).toHaveLength(1);
    expect(fbqCalls[0][1]).toBe("AddToCart");

    gtagCalls.length = 0;
    fbqCalls.length = 0;
    trackEvent("quote_submit", { reference: "SLQ-1", value: 14000 });
    expect(gtagCalls.map((c) => c[1])).toEqual(["quote_submit", "generate_lead"]);
    expect(gtagCalls[1][2]).toMatchObject({ currency: "INR", value: 14000 });
    expect(fbqCalls).toHaveLength(1);
    expect(fbqCalls[0][1]).toBe("Lead");
  });

  it("allows GA4 regional/analytics endpoints in next.config.ts CSP and disables auto page_view dup", () => {
    const nextConfig = fs.readFileSync(path.join(ROOT, "next.config.ts"), "utf8");
    expect(nextConfig).toContain("https://*.google-analytics.com");
    expect(nextConfig).toContain("https://*.analytics.google.com");
    expect(nextConfig).toContain("https://www.googletagmanager.com");
    expect(nextConfig).toContain("https://stats.g.doubleclick.net");

    const tracker = fs.readFileSync(
      path.join(ROOT, "components/public/AnalyticsTracker.tsx"),
      "utf8"
    );
    expect(tracker).toContain("send_page_view: false");
    expect(tracker).toContain("RoutePageViewTracker");
    expect(tracker).toContain("Suspense");
  });
});
