import { describe, expect, it, vi } from "vitest";
import sharp from "sharp";
import { writeFile } from "node:fs/promises";
import {
  calculateWarrantyExpiryIST,
  formatDateIST,
  isValidIsoDate,
  todayInIST,
} from "../lib/dates";
import { encodeQrMatrix } from "../lib/pdf/qr";
import { SITE_URL, productUrl } from "../lib/site";
import { RecordPaymentSchema, getNextStage } from "../lib/admin/orderValidation";
import { applyCatalogBulkImport, previewCatalogBulkCsv } from "../lib/pricing/catalogBulkImport";
import {
  buildPublicTrackingResponse,
  resolveOrderWarrantySummary,
} from "../lib/tracking/service";
import { buildWarrantyPdf } from "../lib/pdf/warrantyPdf";
import { renderProtectedImage } from "../lib/media/watermark";
import { PDFDocument, PDFName, PDFRawStream } from "pdf-lib";

vi.mock("server-only", () => ({}));

describe("IST warranty date calculations", () => {
  it("calculates warranty expiry from recorded handover date including leap-year clamping", () => {
    expect(calculateWarrantyExpiryIST("2026-11-24", 5)).toBe("2031-11-24");
    expect(calculateWarrantyExpiryIST("2026-11-24", 10)).toBe("2036-11-24");
    expect(calculateWarrantyExpiryIST("2026-11-24", 15)).toBe("2041-11-24");
    expect(calculateWarrantyExpiryIST("2024-02-29", 3)).toBe("2027-02-28");
    expect(calculateWarrantyExpiryIST("2024-02-29", 4)).toBe("2028-02-29");
    expect(calculateWarrantyExpiryIST("2026-02-30", 5)).toBeNull();
    expect(isValidIsoDate("2026-11-24")).toBe(true);
    expect(isValidIsoDate("2026-02-29")).toBe(false);
  });

  it("formats IST dates accurately across UTC midnight boundaries", () => {
    // 2026-11-30T20:00:00Z is 2026-12-01 01:30 AM IST
    const utcEvening = new Date("2026-11-30T20:00:00.000Z");
    expect(todayInIST(utcEvening)).toBe("2026-12-01");
    expect(formatDateIST(utcEvening)).toContain("Dec");
    expect(formatDateIST("2026-11-24")).toBe("24 Nov 2026");
  });
});

describe("canonical customer links", () => {
  it("uses https://www.sanraliving.com for customer-facing links", () => {
    expect(SITE_URL).toBe("https://www.sanraliving.com");
    expect(productUrl("IMS-CF-42")).toBe("https://www.sanraliving.com/products/ims-cf-42");
  });
});

describe("verification QR matrix", () => {
  it("encodes https://sanraliving.com/track with valid finder and timing patterns", () => {
    const matrix = encodeQrMatrix("https://sanraliving.com/track");
    const size = matrix.length;
    expect(size).toBeGreaterThanOrEqual(25);
    expect(matrix.every((row) => row.length === size)).toBe(true);

    // Top-left 7x7 finder outer border must be dark
    for (let i = 0; i < 7; i += 1) {
      expect(matrix[0][i]).toBe(true);
      expect(matrix[6][i]).toBe(true);
      expect(matrix[i][0]).toBe(true);
      expect(matrix[i][6]).toBe(true);
    }
    // Timing pattern alternating bits on row 6
    expect(matrix[6][8]).toBe(true);
    expect(matrix[6][9]).toBe(false);
    expect(matrix[6][10]).toBe(true);
  });
});

describe("separated READY and DELIVERED stages & payment validation", () => {
  it("progresses READY -> DELIVERED and validates payment ledger fields", () => {
    expect(getNextStage("MASTER_CHECKED")).toBe("READY");
    expect(getNextStage("READY")).toBe("DELIVERED");
    expect(getNextStage("DELIVERED")).toBeNull();

    const ok = RecordPaymentSchema.safeParse({
      order_id: "11111111-1111-4111-8111-111111111111",
      payment_date: "2026-11-30",
      amount: 15000,
      method: "UPI",
      reference: "UTR-123456",
      note: "Booking advance",
    });
    expect(ok.success).toBe(true);

    const badDate = RecordPaymentSchema.safeParse({
      order_id: "11111111-1111-4111-8111-111111111111",
      payment_date: "2026-02-30",
      amount: 15000,
      method: "UPI",
    });
    expect(badDate.success).toBe(false);
  });
});

describe("bulk catalogue CSV preview validation", () => {
  it("parses valid draft rows, strips formula prefixes, and catches invalid rows", async () => {
    const fakeDb = {
      from: (table: string) => ({
        select: () => {
          const rows =
            table === "products"
              ? [{ id: "p1", sku: "EXISTING-01" }]
              : table === "surface_options"
              ? [{ id: "s1", code: "RUBBERWOOD" }]
              : [{ id: "pr1", code: "MS_TABLE" }];
          return {
            eq: async () => ({ data: rows, error: null }),
            then: (resolve: (val: unknown) => void) => resolve({ data: rows, error: null }),
          };
        },
      }),
    };

    const csv = [
      "sku,name,category,product_type,frame_material,base_length_ft,base_width_ft,base_height_ft,warranty_years,build_levels,sizes,manufacturing_cost,pricing_profile_code",
      '=SANRA-NEW-01,"New Cafe Table",SS & MS Tables,TABLE,MS,4,2,2.5,5,STANDARD;HEAVY_DUTY,STANDARD;4x2,3200,MS_TABLE',
      'BADSKU,"Bad Product",SS & MS Tables,TABLE,MS,4,2,2.5,5,STANDARD,STANDARD,1000,MS_TABLE',
    ].join("\n");

    const preview = await previewCatalogBulkCsv(fakeDb as never, "catalog.csv", csv);
    expect(preview.total_rows).toBe(2);
    expect(preview.valid_rows).toBe(1);
    expect(preview.invalid_rows).toBe(1);
    expect(preview.rows[0]?.sku).toBe("SANRA-NEW-01");
    expect(preview.rows[0]?.variant_count).toBe(4);
    expect(preview.rows[1]?.validation_error).toContain("Invalid SKU");
  });
});

describe("mixed-product warranty handling", () => {
  it("preserves individual item warranty durations and expiry dates without inflating shorter items", async () => {
    const mixedOrder = {
      id: "22222222-2222-4222-8222-222222222222",
      tracking_code: "SLO-1234ABCD",
      customer_name_masked: "A***a",
      phone_last_4: "5303",
      current_stage: "DELIVERED" as const,
      configured_items_json: [
        {
          name: "MS Cafe Chair",
          size: "Standard",
          quantity: 4,
          warranty_years: 3,
          warranty_terms: "3-Yr MS frame weld warranty",
        },
        {
          name: "SS 304 Canteen Table",
          size: "6x3 ft",
          quantity: 1,
          warranty_years: 10,
          warranty_terms: "10-Yr SS rust-free warranty",
        },
      ],
      warranty_years: null,
      warranty_terms: null,
      delivered_on: "2026-11-24",
      warranty_expiry_date: "2036-11-24",
      created_at: "2026-11-20T10:00:00.000Z",
      archived: false,
    };

    const summary = resolveOrderWarrantySummary(mixedOrder);
    expect(summary.isMixed).toBe(true);
    expect(summary.uniformYears).toBeNull();
    expect(summary.minYears).toBe(3);
    expect(summary.maxYears).toBe(10);
    expect(summary.periodLabel).toBe("3–10 Years (Per Item)");
    expect(summary.expiryDate).toBe("2036-11-24");

    const pub = buildPublicTrackingResponse({
      order: mixedOrder,
      events: [],
      signedPhotos: [],
    });
    expect(pub.warranty_is_mixed).toBe(true);
    expect(pub.warranty_period_label).toBe("3–10 Years (Per Item)");
    expect(pub.product_lines[0]?.warranty_years).toBe(3);
    expect(pub.product_lines[0]?.warranty_expiry_date).toBe("2029-11-24");
    expect(pub.product_lines[1]?.warranty_years).toBe(10);
    expect(pub.product_lines[1]?.warranty_expiry_date).toBe("2036-11-24");

    const pdfBytes = await buildWarrantyPdf({
      order: mixedOrder,
      issueDate: new Date("2026-11-24T10:00:00Z"),
    });
    const pdf = await PDFDocument.load(pdfBytes);
    expect(pdf.getPageCount()).toBe(1);
  });
});

describe("original uploaded SANRA LIVING logo & QR verification PDF", () => {
  it("embeds the uploaded logo PNG into the warranty PDF and photo watermark without recreating the fallback mark", async () => {
    const uploadedLogoPng = await sharp({
      create: {
        width: 140,
        height: 44,
        channels: 4,
        background: { r: 162, g: 67, b: 43, alpha: 1 },
      },
    })
      .png()
      .toBuffer();

    const order = {
      id: "33333333-3333-4333-8333-333333333333",
      tracking_code: "SLO-QR26TEST",
      customer_name_masked: "S***h",
      phone_last_4: "9876",
      current_stage: "DELIVERED" as const,
      configured_items_json: [
        {
          name: "SS 304 Worktable",
          size: "6x3 ft",
          quantity: 1,
          warranty_years: 10,
          warranty_terms: "10-Yr TIG structural weld warranty",
        },
      ],
      warranty_years: 10,
      warranty_terms: "10-Yr TIG structural weld warranty",
      delivered_on: "2026-11-25",
      warranty_expiry_date: "2036-11-25",
      created_at: "2026-11-20T10:00:00.000Z",
      archived: false,
    };

    const withLogoBytes = await buildWarrantyPdf({
      order,
      issueDate: new Date("2026-11-25T10:00:00Z"),
      logoBytes: uploadedLogoPng,
    });

    const pdfWithLogo = await PDFDocument.load(withLogoBytes);
    expect(pdfWithLogo.getPageCount()).toBe(1);

    // Count embedded Image XObjects inside the PDF (must contain the uploaded logo image)
    const imageStreams: Array<{ width?: number; height?: number }> = [];
    for (const [, obj] of pdfWithLogo.context.enumerateIndirectObjects()) {
      if (obj instanceof PDFRawStream) {
        const subtype = obj.dict.get(PDFName.of("Subtype"));
        if (subtype === PDFName.of("Image")) {
          imageStreams.push({
            width: Number(obj.dict.get(PDFName.of("Width"))?.toString()),
            height: Number(obj.dict.get(PDFName.of("Height"))?.toString()),
          });
        }
      }
    }
    expect(imageStreams.some((img) => img.width === 140 && img.height === 44)).toBe(true);

    // Confirm without uploaded logo there is no 140x44 Image XObject
    const withoutLogoBytes = await buildWarrantyPdf({
      order,
      issueDate: new Date("2026-11-25T10:00:00Z"),
      logoBytes: null,
    });
    const pdfWithoutLogo = await PDFDocument.load(withoutLogoBytes);
    const noLogoImages: Array<{ width?: number }> = [];
    for (const [, obj] of pdfWithoutLogo.context.enumerateIndirectObjects()) {
      if (obj instanceof PDFRawStream && obj.dict.get(PDFName.of("Subtype")) === PDFName.of("Image")) {
        noLogoImages.push({ width: Number(obj.dict.get(PDFName.of("Width"))?.toString()) });
      }
    }
    expect(noLogoImages.some((img) => img.width === 140)).toBe(false);

    // Verify watermark renderer also uses the uploaded logo buffer
    const samplePhoto = await sharp({
      create: { width: 800, height: 600, channels: 3, background: { r: 220, g: 220, b: 215 } },
    })
      .jpeg()
      .toBuffer();
    const watermarked = await renderProtectedImage(samplePhoto, "order", uploadedLogoPng);
    expect(watermarked.buffer.length).toBeGreaterThan(1000);

    if (process.env.CI_WARRANTY_PDF_PATH) {
      await writeFile(process.env.CI_WARRANTY_PDF_PATH, Buffer.from(withLogoBytes));
    }
  });

  it("applies validated bulk import rows into draft product & variant RPCs cleanly", async () => {
    const rpcCalls: Array<{ fn: string; args: Record<string, unknown> }> = [];
    const fakeDb = {
      from: (table: string) => ({
        select: () => {
          const rows =
            table === "products"
              ? []
              : table === "build_categories"
              ? [{ id: "bc-ms-st", frame_material: "MS", level: "STANDARD" }]
              : table === "surface_options"
              ? [{ id: "surf-rw", code: "RUBBERWOOD" }]
              : table === "pricing_profiles"
              ? [{ id: "prof-ms", code: "MS_TABLE" }]
              : [{ id: "var-1" }];
          return {
            eq: () => ({
              in: async () => ({ data: rows, error: null }),
              then: (resolve: (val: unknown) => void) => resolve({ data: rows, error: null }),
            }),
            then: (resolve: (val: unknown) => void) => resolve({ data: rows, error: null }),
          };
        },
      }),
      rpc: async (fn: string, args: Record<string, unknown>) => {
        rpcCalls.push({ fn, args });
        if (fn === "admin_save_catalog_product") return { data: "prod-uuid-1", error: null };
        if (fn === "admin_generate_catalog_variants") return { data: { created: 1 }, error: null };
        return { data: 1, error: null };
      },
    };

    const result = await applyCatalogBulkImport(
      fakeDb as never,
      [
        {
          row_number: 1,
          sku: "SANRA-BULK-01",
          name: "Bulk Cafe Table",
          category: "SS & MS Tables",
          product_type: "TABLE",
          frame_material: "MS",
          base_length_ft: 4,
          base_width_ft: 2,
          base_height_ft: 2.5,
          short_description: "Heavy gauge steel frame.",
          warranty_text: "5-Yr Welding Warranty",
          warranty_years: 5,
          warranty_terms: "5-Year structural MIG weld warranty.",
          build_levels: ["STANDARD"],
          sizes: ["STANDARD"],
          surface_codes: ["RUBBERWOOD"],
          manufacturing_cost: 3400,
          pricing_profile_code: "MS_TABLE",
          lead_time_days: 7,
          availability: "MADE_TO_ORDER",
        },
      ],
      "bulk@example.test"
    );

    expect(result).toEqual({ importedProducts: 1, generatedVariants: 1 });
    expect(rpcCalls.map((c) => c.fn)).toEqual([
      "admin_save_catalog_product",
      "admin_generate_catalog_variants",
      "admin_save_catalog_variant_costs",
    ]);
    expect(rpcCalls[0]?.args.p_patch).toMatchObject({
      sku: "SANRA-BULK-01",
      warranty_years: 5,
      warranty_terms: "5-Year structural MIG weld warranty.",
    });
    expect(rpcCalls[2]?.args.p_details).toMatchObject({
      status: "DRAFT",
      availability: "MADE_TO_ORDER",
      lead_time_days: 7,
    });
  });
});
