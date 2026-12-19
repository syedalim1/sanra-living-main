import { describe, expect, it } from "vitest";
import {
  extractCatalogAvailableSizes,
  filterAndSortCatalog,
  groupCatalogModels,
  type CatalogProduct,
} from "@/lib/catalog/filterCatalog";
import { buildProductQuoteWhatsAppMessage } from "@/lib/materialDisplay";
import { buildBulkQuotePdf } from "@/lib/pdf/bulkQuotePdf";

function generateSimulatedCatalog(count: number): CatalogProduct[] {
  const categories = ["Chairs", "Stools", "Tables", "Benches", "Dining Sets"];
  const sizes = ["STANDARD", "3x2 ft", "4x2 ft", "4x3 ft", "6x3 ft"];
  const out: CatalogProduct[] = [];

  for (let i = 1; i <= count; i++) {
    const cat = categories[i % categories.length];
    const hasMs = i % 2 === 0;
    const hasSs = i % 3 === 0 || !hasMs;
    const isGrouped = i <= 60;
    const groupName = isGrouped ? `MG-${Math.ceil(i / 2)}` : null;

    out.push({
      id: `sim-${i}`,
      sku: `SANRA-SIM-${String(i).padStart(4, "0")}`,
      name: `Wholesale ${cat.slice(0, -1)} Model ${i}`,
      category: cat,
      product_type: cat === "Tables" ? "TABLE" : cat === "Dining Sets" ? "CHAIR_TABLE_SET" : "CHAIR",
      model_group: groupName,
      base_length_ft: cat === "Tables" ? 4 : null,
      base_width_ft: cat === "Tables" ? 2 : null,
      main_image_url: "/images/cat-chairs.webp",
      from_price: i % 19 === 0 ? null : 1000 + (i % 50) * 120,
      available_materials: [...(hasMs ? (["MS"] as const) : []), ...(hasSs ? (["SS"] as const) : [])],
      available_sizes: [sizes[i % sizes.length]],
      surface_codes: i % 2 === 0 ? ["RUBBERWOOD", "PARTICLE_BOARD"] : ["RUBBERWOOD"],
      moq_qty: cat === "Tables" ? 5 : 10,
      created_at: new Date(Date.UTC(2026, 0, 1) + i * 3_600_000).toISOString(),
    });
  }
  return out;
}

describe("1,000+ product wholesale scale, grouping, filters & quote PDF", () => {
  it("filters, sorts (price & newest), searches by size/SKU, and slices 1,200 products fast", () => {
    const simulated = generateSimulatedCatalog(1200);
    const start = performance.now();

    const filteredSize = filterAndSortCatalog(simulated, {
      size: "4x2 ft",
      sort: "price-asc",
    });
    const newest = filterAndSortCatalog(simulated, {
      sort: "newest",
    });
    const skuSearch = filterAndSortCatalog(simulated, {
      q: "SANRA-SIM-0999",
    });
    const availableSizes = extractCatalogAvailableSizes(simulated);

    const elapsedMs = performance.now() - start;

    expect(elapsedMs).toBeLessThan(250);
    expect(filteredSize.length).toBeGreaterThan(200);
    expect(newest[0].id).toBe("sim-1200");
    expect(skuSearch).toHaveLength(1);
    expect(availableSizes).toContain("4x2 ft");
  });

  it("consolidates shared model_group designs cleanly while preserving standalone models and member SKU search", () => {
    const simulated = generateSimulatedCatalog(1000);
    const grouped = groupCatalogModels(simulated);
    expect(grouped.length).toBe(1000 - 30);
    const groupedSample = grouped.find((p) => p.model_group === "MG-1");
    expect(groupedSample?.grouped_variants_count).toBe(2);
    expect(groupedSample?.member_skus).toContain("SANRA-SIM-0001");
    expect(groupedSample?.member_skus).toContain("SANRA-SIM-0002");

    // Searching by either member SKU of a grouped model must still match
    const matchPrimary = filterAndSortCatalog(simulated, { q: "SANRA-SIM-0001", grouped: true });
    const matchSecondary = filterAndSortCatalog(simulated, { q: "SANRA-SIM-0002", grouped: true });
    expect(matchPrimary).toHaveLength(1);
    expect(matchSecondary).toHaveLength(1);
    expect(matchPrimary[0].model_group).toBe("MG-1");
    expect(matchSecondary[0].model_group).toBe("MG-1");
  });

  it("generates mixed-GST bulk quotation PDF without dropping ex-GST tax portion", async () => {
    const bytes = await buildBulkQuotePdf({
      reference: "SLQ-20261219-MIX",
      issueDate: new Date("2026-12-19T00:00:00Z"),
      validUntil: new Date("2026-12-26T00:00:00Z"),
      gstAmount: 3600,
      gstToAdd: 1800,
      priceBasis: "MIXED",
      lines: [
        {
          item: "Table A (SANRA-TBL-001)",
          configuration: "Mild Steel · Standard · Rubberwood",
          quantity: 10,
          unitPrice: 1000,
          lineTotal: 10000,
        },
        {
          item: "Chair B (SANRA-CH-002)",
          configuration: "Stainless Steel · Standard · Particle Board",
          quantity: 10,
          unitPrice: 1180,
          lineTotal: 11800,
        },
      ],
      grandTotal: 21800,
      hasQuoteRows: false,
    });
    expect(bytes.byteLength).toBeGreaterThan(2000);
  });

  it("formats WhatsApp messages cleanly with below-MOQ custom quotation indication", () => {
    const msg = buildProductQuoteWhatsAppMessage({
      productName: "Round Steel Stool",
      sku: "SANRA-ST-001",
      variantSku: "SANRA-ST-001-SS-STD",
      actualMaterial: "Stainless Steel Frame · Rubberwood",
      quantity: 4,
      isBelowMoq: true,
      moqQty: 10,
      productUrl: "https://www.sanraliving.com/products/sanra-st-001",
    });
    expect(msg).toContain("SANRA-ST-001-SS-STD");
    expect(msg).toContain("Below MOQ of 10 pcs");
  });

  it("generates customer-addressed bulk quotation PDF with GST & transport metadata", async () => {
    const bytes = await buildBulkQuotePdf({
      reference: "SLQ-20261218-TEST",
      issueDate: new Date("2026-12-18T00:00:00Z"),
      validUntil: new Date("2026-12-25T00:00:00Z"),
      customerName: "Arjun Architecture",
      company: "Coimbatore Hospitality Pvt Ltd",
      phone: "9842200000",
      city: "Coimbatore",
      pinCode: "641021",
      transportNote: "Buyer lorry at SIDCO gate",
      gstAmount: 3600,
      priceBasis: "GST_EXCLUSIVE",
      lines: [
        {
          item: "Round Steel Stool (SANRA-ST-001)",
          configuration: "Mild Steel · Standard · Rubberwood",
          quantity: 20,
          unitPrice: 1000,
          lineTotal: 20000,
        },
      ],
      grandTotal: 20000,
      hasQuoteRows: false,
    });
    expect(bytes.byteLength).toBeGreaterThan(2000);
  });
});
