import { describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import path from "node:path";
import sharp from "sharp";

vi.mock("server-only", () => ({}));

import { evaluateProductStartingPrice } from "../lib/pricing/fromPriceHelper";
import { renderProtectedImage, WATERMARK_MARKER } from "../lib/media/watermark";
import type {
  PrivateBulkRule,
  PrivatePricingProfile,
  PrivateVariantPricing,
} from "../lib/variants/types";

describe("Launch refinements regression suite", () => {
  it("Test A: computes valid catalogue starting price when product has MOQ > 1 (e.g. 20 pcs)", () => {
    const bulkRule: PrivateBulkRule = {
      id: "br-1",
      product_type: "CHAIR",
      min_qty: 20,
      below_min_action: "QUOTE_REQUIRED",
      below_min_value: null,
      special_quote_qty: 100,
      special_quote_action: "QUOTE_REQUIRED",
      scope: "LINE",
      is_active: true,
    };

    const profile: PrivatePricingProfile = {
      id: "prof-1",
      code: "STD",
      name: "Standard",
      channel: "RETAIL",
      margin_type: "MARKUP",
      default_margin_pct: 30,
      min_margin_pct: 15,
      rounding_rule: "UP_10",
      gst_rate: 18,
      gst_mode: "EXCLUSIVE",
      is_active: true,
    };

    const vpMap = new Map<string, PrivateVariantPricing>([
      [
        "v-ms",
        {
          variant_id: "v-ms",
          manufacturing_cost: 700,
          cost_source: "MANUAL",
          cost_effective_from: null,
          pricing_profile_id: "prof-1",
          price_override_ex_gst: 1000,
          price_override_inc_gst: null,
          min_selling_price: null,
          internal_notes: null,
          updated_by: null,
          updated_at: "2026-12-14T00:00:00.000Z",
        },
      ],
      [
        "v-quote",
        {
          variant_id: "v-quote",
          manufacturing_cost: null,
          cost_source: "MANUAL",
          cost_effective_from: null,
          pricing_profile_id: "prof-1",
          price_override_ex_gst: null,
          price_override_inc_gst: null,
          min_selling_price: null,
          internal_notes: null,
          updated_by: null,
          updated_at: "2026-12-14T00:00:00.000Z",
        },
      ],
    ]);

    const startingPrice = evaluateProductStartingPrice({
      variants: [
        {
          id: "v-ms",
          product_id: "p-1",
          variant_code: "SANRA-ST-001-MS",
          availability: "MADE_TO_ORDER",
          lead_time_days: 7,
          size_code: "STANDARD",
        },
        {
          id: "v-quote",
          product_id: "p-1",
          variant_code: "SANRA-ST-001-SS",
          availability: "QUOTE_ONLY",
          lead_time_days: 10,
          size_code: "STANDARD",
        },
      ],
      vpByVariantId: vpMap,
      profileMap: new Map([[profile.id, profile]]),
      bulkRule,
      tiers: [],
      productMoqQty: 20,
    });

    expect(startingPrice).toBe(1000);
  });

  it("Test E & B: filters unpriced/quote-only variants in VariantConfigurator and preloads up to 120 schedules", () => {
    const configuratorSrc = readFileSync(
      path.join(process.cwd(), "components/VariantConfigurator.tsx"),
      "utf8"
    );
    const engineSrc = readFileSync(
      path.join(process.cwd(), "lib/pricing/variantPricingEngine.ts"),
      "utf8"
    );

    expect(configuratorSrc).toContain("validVariants");
    expect(configuratorSrc).toContain('v.availability === "UNAVAILABLE" || v.availability === "QUOTE_ONLY"');
    expect(engineSrc).toContain(".slice(0, 120)");
  });

  it("Test G: disables automatic website watermark for catalog product images while optimizing WebP", async () => {
    const input = await sharp({
      create: { width: 1800, height: 900, channels: 3, background: "#256397" },
    })
      .jpeg()
      .toBuffer();

    const image = await renderProtectedImage(input, "catalog", null, {
      watermark: false,
    });
    const fullMeta = await sharp(image.buffer).metadata();
    const mobileMeta = await sharp(image.mobile).metadata();
    const fullStats = await sharp(image.buffer).stats();

    expect([fullMeta.format, fullMeta.width, fullMeta.height]).toEqual(["webp", 1600, 800]);
    expect([mobileMeta.width, mobileMeta.height]).toEqual([640, 320]);
    expect(fullMeta.xmp?.includes(WATERMARK_MARKER) ?? false).toBe(false);
    // Solid input remains uniform without composited watermark text
    expect(fullStats.channels[0].stdev).toBeLessThan(1);

    const storageSrc = readFileSync(
      path.join(process.cwd(), "lib/media/storage.ts"),
      "utf8"
    );
    expect(storageSrc).toContain('const applyWatermark = profile !== "catalog"');
  });

  it("Test H & J: homepage restores architectural positioning and never exposes private costing fields", () => {
    const homeSrc = readFileSync(
      path.join(process.cwd(), "app/(public)/page.tsx"),
      "utf8"
    );
    expect(homeSrc).toContain("YOUR VISION. OUR FABRICATION.");
    expect(homeSrc).toContain("Discuss Your Project");
    expect(homeSrc).toContain("Explore Furniture Catalogue");
    expect(homeSrc).not.toContain("manufacturing_cost");
    expect(homeSrc).not.toContain("default_margin_pct");
  });
});
