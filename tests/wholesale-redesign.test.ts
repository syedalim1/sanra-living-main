import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import path from "node:path";

import {
  buildProductQuoteWhatsAppMessage,
  clampWholesaleQuantity,
  formatCustomerMaterialInfo,
  formatFriendlySizeLabel,
  formatQualityOptionLabel,
  simplifyProductName,
} from "../lib/materialDisplay";
import {
  evaluatePublicScheduleAtQuantity,
  type PublicVariantPriceSchedule,
} from "../lib/pricing/publicSchedule";

describe("Wholesale catalogue & product detail redesign", () => {
  it("formats customer-facing quality labels cleanly while keeping actual surface names", () => {
    expect(formatQualityOptionLabel("PARTICLE_BOARD", "Particle Board")).toBe(
      "Standard — Particle Board"
    );
    expect(formatQualityOptionLabel("RUBBERWOOD", "Rubberwood")).toBe(
      "Premium — Rubberwood"
    );
    expect(formatQualityOptionLabel("GRANITE", "Granite")).toBe("Granite");
  });

  it("enforces minimum order quantities and prevents values below MOQ", () => {
    expect(clampWholesaleQuantity(1, 20)).toBe(20);
    expect(clampWholesaleQuantity(19, 20)).toBe(20);
    expect(clampWholesaleQuantity(20, 20)).toBe(20);
    expect(clampWholesaleQuantity(35, 20)).toBe(35);
    expect(clampWholesaleQuantity(NaN, 10)).toBe(10);
    expect(clampWholesaleQuantity(50000, 10)).toBe(10000);
  });

  it("calculates instant client-side totals accurately from preloaded schedules", () => {
    const schedule: PublicVariantPriceSchedule = {
      variant_id: "v-1",
      variant_code: "SANRA-TB-001-MS-ST-PB-3X2",
      availability: "MADE_TO_ORDER",
      lead_time_days: 7,
      price_basis: "GST_EXCLUSIVE",
      gst_rate: 18,
      moq_qty: 10,
      below_moq_requires_quote: true,
      special_quote_qty: 200,
      brackets: [
        { min_qty: 10, max_qty: 49, unit_price: 2699, unit_gst_amount: 486 },
        { min_qty: 50, max_qty: 199, unit_price: 2550, unit_gst_amount: 459 },
      ],
      revision: "rev-test",
      expires_at: Date.now() + 60_000,
    };

    const atMin = evaluatePublicScheduleAtQuantity(schedule, clampWholesaleQuantity(5, 10));
    expect(atMin?.unit_price).toBe(2699);
    expect(atMin?.total_price).toBe(26990);

    const atBulk = evaluatePublicScheduleAtQuantity(schedule, clampWholesaleQuantity(50, 10));
    expect(atBulk?.unit_price).toBe(2550);
    expect(atBulk?.total_price).toBe(127500);
  });

  it("builds complete structured WhatsApp quotation messages with size, quality, actual material, qty, price and link", () => {
    const msg = buildProductQuoteWhatsAppMessage({
      productName: "Premium Dining Table",
      sku: "SANRA-TB-001",
      sizeLabel: "3 × 2 ft",
      qualityLabel: "Premium — Rubberwood",
      actualMaterial: "Mild Steel Frame · Rubberwood",
      quantity: 10,
      unitPrice: 3999,
      totalPrice: 39990,
      priceBasis: "GST_EXCLUSIVE",
      productUrl: "https://www.sanraliving.com/products/sanra-tb-001",
    });

    expect(msg).toContain("Product: Premium Dining Table");
    expect(msg).toContain("Model: SANRA-TB-001");
    expect(msg).toContain("Size: 3 × 2 ft");
    expect(msg).toContain("Quality: Premium — Rubberwood");
    expect(msg).toContain("Material: Mild Steel Frame · Rubberwood");
    expect(msg).toContain("Quantity: 10 pcs");
    expect(msg).toContain("Unit Price: ₹3,999 / pc (GST extra)");
    expect(msg).toContain("Total Estimated Price: ₹39,990 (GST extra)");
    expect(msg).toContain("Product Link: https://www.sanraliving.com/products/sanra-tb-001");
  });

  it("implements 2/3/4 responsive grid, View Options full-card links, and sticky mobile WhatsApp CTA", () => {
    const explorerSrc = readFileSync(
      path.join(process.cwd(), "components/CatalogExplorer.tsx"),
      "utf8"
    );
    const cardSrc = readFileSync(
      path.join(process.cwd(), "components/ProductCard.tsx"),
      "utf8"
    );
    const configuratorSrc = readFileSync(
      path.join(process.cwd(), "components/VariantConfigurator.tsx"),
      "utf8"
    );

    expect(explorerSrc).toContain("grid-cols-2 md:grid-cols-3 lg:grid-cols-4");
    expect(cardSrc).toContain("View Options");
    expect(cardSrc).toContain('aspectRatio="square"');
    expect(cardSrc).toContain('objectFit="contain"');
    expect(cardSrc).toContain("line-clamp-2");
    expect(cardSrc).toContain("From ₹");
    expect(configuratorSrc).toContain("Product Specifications");
    expect(configuratorSrc).toContain("Delivery &amp; Warranty Information");
    expect(configuratorSrc).toContain("Related Products");
    expect(configuratorSrc).toContain("Minimum order quantity:");
    expect(configuratorSrc).toContain("Total Estimated Price");
    expect(configuratorSrc).toContain("md:hidden fixed inset-x-0 bottom-0");
  });

  it("formats beginner-friendly material cards, friendly sizes, and clean short titles", () => {
    expect(formatCustomerMaterialInfo("PARTICLE_BOARD", "Particle Board")).toEqual({
      heading: "STANDARD",
      actualName: "Particle Board",
      subtitle: "Budget-friendly choice",
    });
    expect(formatCustomerMaterialInfo("RUBBERWOOD", "Rubberwood")).toEqual({
      heading: "PREMIUM",
      actualName: "Rubberwood",
      subtitle: "Natural solid wood",
    });
    expect(formatCustomerMaterialInfo("FRAME_ONLY", "Frame Only")).toEqual({
      heading: "FRAME ONLY",
      actualName: "Steel frame without tabletop",
      subtitle: null,
    });
    expect(formatFriendlySizeLabel("3x2", "3 × 2 ft")).toBe("3 × 2 Feet");
    expect(formatFriendlySizeLabel("CUSTOM", "Custom")).toBe("Custom Size");
    expect(simplifyProductName("Ladder-Support Dining Table – 3 × 2 Feet | Particle Board Top", ["SS"])).toBe(
      "Ladder-Support Dining Table"
    );
  });
});
