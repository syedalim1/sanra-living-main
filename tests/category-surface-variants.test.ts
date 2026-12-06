import { describe, expect, it } from "vitest";
import {
  getAdminSurfaceSectionTitle,
  getPublicSurfaceSectionTitle,
  resolveSurfaceCategoryKind,
  surfaceAppliesToModel,
} from "@/lib/admin/variantSetup";
import type { PublicSurfaceOption } from "@/lib/variants/types";

const SURFACES: PublicSurfaceOption[] = [
  {
    id: "11111111-1111-4111-8111-111111111111",
    code: "RUBBERWOOD",
    kind: "TABLETOP",
    label: "Rubberwood",
    material_family: "WOOD",
    public_description: null,
    applicable_product_types: ["TABLE", "CHAIR", "CHAIR_TABLE_SET", "BENCH_DESK"],
    sort_order: 10,
  },
  {
    id: "22222222-2222-4222-8222-222222222222",
    code: "PLYWOOD",
    kind: "TABLETOP",
    label: "Plywood",
    material_family: "WOOD",
    public_description: null,
    applicable_product_types: ["TABLE", "CHAIR", "CHAIR_TABLE_SET", "BENCH_DESK"],
    sort_order: 20,
  },
  {
    id: "33333333-3333-4333-8333-333333333333",
    code: "PARTICLE_BOARD",
    kind: "TABLETOP",
    label: "Particle Board",
    material_family: "WOOD",
    public_description: null,
    applicable_product_types: ["TABLE", "CHAIR", "CHAIR_TABLE_SET", "BENCH_DESK"],
    sort_order: 30,
  },
  {
    id: "44444444-4444-4444-8444-444444444444",
    code: "GRANITE",
    kind: "TABLETOP",
    label: "Granite",
    material_family: "STONE",
    public_description: null,
    applicable_product_types: ["TABLE", "CHAIR_TABLE_SET", "BENCH_DESK"],
    sort_order: 40,
  },
  {
    id: "55555555-5555-4555-8555-555555555555",
    code: "CUSHION_UPHOLSTERY",
    kind: "SEAT",
    label: "Cushion / Upholstery",
    material_family: "UPHOLSTERY",
    public_description: null,
    applicable_product_types: ["CHAIR"],
    sort_order: 50,
  },
  {
    id: "66666666-6666-4666-8666-666666666666",
    code: "METAL_SEAT",
    kind: "SEAT",
    label: "Metal Seat",
    material_family: "METAL",
    public_description: null,
    applicable_product_types: ["CHAIR"],
    sort_order: 60,
  },
  {
    id: "77777777-7777-4777-8777-777777777777",
    code: "FRAME_ONLY",
    kind: "FRAME_ONLY",
    label: "Frame Only",
    material_family: "METAL",
    public_description: null,
    applicable_product_types: ["TABLE", "CHAIR_TABLE_SET", "BENCH_DESK"],
    sort_order: 70,
  },
];

describe("category-based seat and table top surface options", () => {
  it("resolves category kinds and section titles for chair, table, and other types", () => {
    expect(resolveSurfaceCategoryKind("CHAIR", "SS & MS Chairs")).toBe("CHAIR");
    expect(resolveSurfaceCategoryKind("TABLE", "SS & MS Tables")).toBe("TABLE");
    expect(resolveSurfaceCategoryKind("CHAIR_TABLE_SET", "SS & MS Chair & Table Sets")).toBe("TABLE");
    expect(resolveSurfaceCategoryKind("BENCH_DESK", "Hostel & Institutional")).toBe("TABLE");
    expect(resolveSurfaceCategoryKind("STAND", "Home Utility Stands")).toBe("OTHER");
    expect(resolveSurfaceCategoryKind("RACK", "Boutique & Showroom Racks")).toBe("OTHER");
    expect(resolveSurfaceCategoryKind("CUSTOM", "Bar Stools")).toBe("CHAIR");
    expect(resolveSurfaceCategoryKind("CUSTOM", "Workstation Tables")).toBe("TABLE");

    expect(getAdminSurfaceSectionTitle("CHAIR")).toBe("Seat Options");
    expect(getAdminSurfaceSectionTitle("TABLE")).toBe("Table Top Options");
    expect(getAdminSurfaceSectionTitle("RACK")).toBeNull();

    expect(getPublicSurfaceSectionTitle("CHAIR")).toBe("Seat Material");
    expect(getPublicSurfaceSectionTitle("TABLE")).toBe("Table Top Material");
    expect(getPublicSurfaceSectionTitle("STAND")).toBe("Surface Material");
  });

  it("shows wood and seat options for CHAIR and hides granite/frame-only", () => {
    const chairSurfaces = SURFACES.filter((s) =>
      surfaceAppliesToModel(s, "CHAIR", ["STONE"], "SS & MS Chairs")
    ).map((s) => s.code);

    expect(chairSurfaces).toEqual([
      "RUBBERWOOD",
      "PLYWOOD",
      "PARTICLE_BOARD",
      "CUSHION_UPHOLSTERY",
      "METAL_SEAT",
    ]);
  });

  it("shows tabletop options for TABLE and hides chair-specific seat options", () => {
    const tableSurfaces = SURFACES.filter((s) =>
      surfaceAppliesToModel(s, "TABLE", ["WOOD", "STONE"], "SS & MS Tables")
    ).map((s) => s.code);

    expect(tableSurfaces).toEqual([
      "RUBBERWOOD",
      "PLYWOOD",
      "PARTICLE_BOARD",
      "GRANITE",
      "FRAME_ONLY",
    ]);

    const woodOnlyTableSurfaces = SURFACES.filter((s) =>
      surfaceAppliesToModel(s, "TABLE", ["WOOD"], "SS & MS Tables")
    ).map((s) => s.code);

    expect(woodOnlyTableSurfaces).toEqual([
      "RUBBERWOOD",
      "PLYWOOD",
      "PARTICLE_BOARD",
      "FRAME_ONLY",
    ]);
  });

  it("hides all seat and tabletop options for other product types", () => {
    for (const type of ["STAND", "RACK", "SS_UNIT", "COT_BUNK", "TROLLEY"]) {
      const matches = SURFACES.filter((s) => surfaceAppliesToModel(s, type, []));
      expect(matches).toHaveLength(0);
    }
  });

  it("produces 18 unique variant combinations for 2 materials x 3 builds x 3 seats x 1 size", () => {
    const materials = ["MS", "SS"];
    const levels = ["EC", "ST", "HD"];
    const seats = ["RUBBERWOOD", "PLYWOOD", "PARTICLE_BOARD"];
    const sizes = ["STANDARD"];
    const codes = new Set<string>();
    for (const m of materials) {
      for (const l of levels) {
        for (const s of seats) {
          for (const sz of sizes) {
            codes.add(`SL-CH-01-${m}-${l}-${s}-${sz}`);
          }
        }
      }
    }
    expect(codes.size).toBe(18);
  });
});
