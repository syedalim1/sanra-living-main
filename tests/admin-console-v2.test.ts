import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import {
  findDuplicateCandidates,
  normalizeProductNameForDedupe,
  parseQuickIntakePrompt,
} from "../lib/admin/productIntake";

const ROOT = path.resolve(__dirname, "..");

describe("Admin Console V2 — intake & duplicate detection", () => {
  it("parses structured product notes without fabricating specs or warranties", () => {
    const res = parseQuickIntakePrompt(
      "Classic dining chair, MS, Particle Board, ₹1,400 + GST",
      ["Dining Chairs", "Tables", "Stools"]
    );
    expect(res).not.toBeNull();
    expect(res?.name).toBe("Classic Dining Chair");
    expect(res?.category).toBe("Dining Chairs");
    expect(res?.frameMaterials).toEqual(["MS"]);
    expect(res?.surfaceCode).toBe("PARTICLE_BOARD");
    expect(res?.priceExGst).toBe(1400);
    // Must not invent gauge, mm, kg, warranty years, or waterproof claims
    expect(res?.description.toLowerCase()).not.toMatch(/gauge|waterproof|warranty|years|\d+mm/);
  });

  it("handles empty prompt safely", () => {
    expect(parseQuickIntakePrompt("   ", ["Dining Chairs"])).toBeNull();
  });

  it("normalizes MS/SS/style words for duplicate design detection", () => {
    expect(normalizeProductNameForDedupe("Classic MS Dining Chair")).toBe("dining chair");
    expect(normalizeProductNameForDedupe("Stainless Steel Dining Chair")).toBe("dining chair");
  });

  it("flags exact SKU and similar names without matching unrelated products", () => {
    const existing = [
      { id: "1", sku: "SANRA-CHAIR-036", name: "Classic Dining Chair", category: "Chairs" },
      { id: "2", sku: "SANRA-TABLE-001", name: "X-Frame Dining Table", category: "Tables" },
    ];
    const skuMatch = findDuplicateCandidates("Something Else", "sanra-chair-036", existing);
    expect(skuMatch).toHaveLength(1);
    expect(skuMatch[0].reason).toBe("Exact SKU match");

    const nameMatch = findDuplicateCandidates("MS Classic Dining Chair", "", existing);
    expect(nameMatch.map((m) => m.id)).toEqual(["1"]);

    const noMatch = findDuplicateCandidates("Modular Bar Cabinet", "SANRA-CAB-999", existing);
    expect(noMatch).toEqual([]);
  });
});

describe("Admin Console V2 — authorization & security guards", () => {
  const serverPages = [
    "app/admin/(dashboard)/page.tsx",
    "app/admin/(dashboard)/business/page.tsx",
    "app/admin/(dashboard)/settings/page.tsx",
    "app/admin/(dashboard)/products/page.tsx",
    "app/admin/(dashboard)/products/health/page.tsx",
    "app/admin/(dashboard)/products/pricing-manager/page.tsx",
    "app/admin/(dashboard)/products/quick-add/page.tsx",
  ];

  it("guards every Admin V2 server page with requireAdmin()", () => {
    for (const rel of serverPages) {
      const content = fs.readFileSync(path.join(ROOT, rel), "utf8");
      expect(content, `${rel} must import server-only`).toContain('"server-only"');
      expect(content, `${rel} must enforce requireAdmin()`).toContain("await requireAdmin()");
      expect(content, `${rel} must never expose service role key`).not.toContain(
        "SUPABASE_SERVICE_ROLE_KEY"
      );
    }
  });

  it("never uses forced camera-only capture attribute in Quick Add photo upload", () => {
    const form = fs.readFileSync(
      path.join(ROOT, "app/admin/(dashboard)/products/quick-add/QuickAddForm.tsx"),
      "utf8"
    );
    expect(form).not.toMatch(/capture\s*=/);
  });
});
