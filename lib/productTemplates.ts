export interface ProductConfigTemplate {
  id: string;
  name: string;
  category: string;
  frame_materials: Array<"MS" | "SS">;
  build_levels: Array<"ECONOMY" | "STANDARD" | "HEAVY_DUTY">;
  surface_codes: string[];
  sizes: string[];
  moq_qty?: number | null;
  notes?: string;
}

export const DEFAULT_PRODUCT_TEMPLATES: ProductConfigTemplate[] = [
  {
    id: "tpl-chair-dual",
    name: "Commercial Chair (MS + SS, Rubberwood & Particle Board)",
    category: "Chairs",
    frame_materials: ["MS", "SS"],
    build_levels: ["STANDARD"],
    surface_codes: ["RUBBERWOOD", "PARTICLE_BOARD"],
    sizes: ["STANDARD"],
    moq_qty: 10,
    notes: "Standard cafe/restaurant seating setup with dual metal options.",
  },
  {
    id: "tpl-stool-ms-ss",
    name: "Utility / Counter Stool (MS + SS)",
    category: "Stools",
    frame_materials: ["MS", "SS"],
    build_levels: ["STANDARD"],
    surface_codes: ["RUBBERWOOD", "PARTICLE_BOARD"],
    sizes: ["STANDARD"],
    moq_qty: 10,
    notes: "Clean stool setup without redundant size combinations.",
  },
  {
    id: "tpl-table-sizes",
    name: "Commercial Table (3x2 & 4x2 ft, Particle Board & Rubberwood)",
    category: "Tables",
    frame_materials: ["MS"],
    build_levels: ["STANDARD"],
    surface_codes: ["PARTICLE_BOARD", "RUBBERWOOD"],
    sizes: ["3x2", "4x2"],
    moq_qty: 5,
    notes: "Standard hospitality table starter configuration.",
  },
  {
    id: "tpl-dining-set",
    name: "4-Seater Dining Set (Standard Sizes)",
    category: "Dining Sets",
    frame_materials: ["MS", "SS"],
    build_levels: ["STANDARD"],
    surface_codes: ["RUBBERWOOD", "GRANITE"],
    sizes: ["4x3"],
    moq_qty: 4,
    notes: "Canteen and restaurant 4-seater dining combo starter.",
  },
];
