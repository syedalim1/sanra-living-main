import { describe, expect, it, vi } from "vitest";
import {
  calculateWarrantyExpiryIST,
  formatDateIST,
  isValidIsoDate,
  todayInIST,
} from "../lib/dates";
import { encodeQrMatrix } from "../lib/pdf/qr";
import { SITE_URL, productUrl } from "../lib/site";
import { RecordPaymentSchema, getNextStage } from "../lib/admin/orderValidation";
import { previewCatalogBulkCsv } from "../lib/pricing/catalogBulkImport";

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
  it("uses https://sanraliving.com for customer-facing links", () => {
    expect(SITE_URL).toBe("https://sanraliving.com");
    expect(productUrl("IMS-CF-42")).toBe("https://sanraliving.com/products/ims-cf-42");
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
