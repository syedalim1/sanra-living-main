export const PROJECT_CATEGORIES = [
  "Residential",
  "Commercial interiors",
  "Hospitality",
  "Retail",
  "Offices",
  "Institutional",
  "Custom furniture",
  "Architectural metalwork",
] as const;

export type ProjectCategory = (typeof PROJECT_CATEGORIES)[number];

export interface ConceptStudy {
  id: string;
  category: ProjectCategory;
  title: string;
  summary: string;
  materials: string;
  finishes: string;
  imageSrc: string;
  imageAlt: string;
  serviceHref: string;
  serviceLabel: string;
}

const FRAME_IMG = "/images/sanra-pedestal-frame.webp";
const DINING_IMG = "/images/sanra-granite-dining-set.webp";

export const DESIGN_CONCEPTS: ConceptStudy[] = [
  {
    id: "concept-arch-metalwork",
    category: "Architectural metalwork",
    title: "Minimalist Welded Steel Interior Framing",
    summary:
      "Illustrative architectural frame concept demonstrating crisp tubular joinery for interior partitions, console substructures, and staircase accents.",
    materials: "Mild Steel (MS) hollow sections",
    finishes: "Matte black / charcoal architectural powder coat",
    imageSrc: FRAME_IMG,
    imageAlt: "Illustrative welded mild steel frame concept",
    serviceHref: "/services/architectural-interior-metalwork",
    serviceLabel: "Architectural Interior Metalwork",
  },
  {
    id: "concept-hospitality-dining",
    category: "Hospitality",
    title: "Hospitality Granite & Stainless Steel Dining Concept",
    summary:
      "Illustrative dining room pairing designed for hotels, restaurants, and high-turnover commercial dining floors.",
    materials: "Stainless Steel (SS) frame · Natural granite top",
    finishes: "Brushed satin SS · Polished granite",
    imageSrc: DINING_IMG,
    imageAlt: "Illustrative hospitality stainless steel and granite dining concept",
    serviceHref: "/services/commercial-furniture-manufacturing",
    serviceLabel: "Commercial Furniture Manufacturing",
  },
  {
    id: "concept-retail-fixtures",
    category: "Retail",
    title: "Boutique Display & Perimeter Steel Frame Concept",
    summary:
      "Illustrative showroom fixture study for garment rails, nesting display bases, and modular retail frames.",
    materials: "Mild Steel (MS) & Stainless Steel (SS)",
    finishes: "Powder-coated matte black · Brushed SS hanging rails",
    imageSrc: FRAME_IMG,
    imageAlt: "Illustrative retail display frame concept",
    serviceHref: "/services/retail-display-fixtures",
    serviceLabel: "Retail Display Fixtures",
  },
  {
    id: "concept-institutional-canteen",
    category: "Institutional",
    title: "Institutional Mess & Canteen Seating Concept",
    summary:
      "Illustrative heavy-duty seating and table configuration engineered for wet-wash campus canteens and industrial mess halls.",
    materials: "Stainless Steel (SS) tubular frame · Granite / SS top",
    finishes: "Easy-clean brushed Stainless Steel",
    imageSrc: DINING_IMG,
    imageAlt: "Illustrative institutional canteen dining concept",
    serviceHref: "/services/stainless-steel-fabrication",
    serviceLabel: "Stainless Steel Fabrication",
  },
  {
    id: "concept-commercial-interiors",
    category: "Commercial interiors",
    title: "Reception & Console Substructure Concept",
    summary:
      "Illustrative steel underframe study for commercial lobby counters, concierge desks, and stone-clad consoles.",
    materials: "Mild Steel (MS) structural box sections",
    finishes: "Concealed primer / architectural powder coat",
    imageSrc: FRAME_IMG,
    imageAlt: "Illustrative commercial console steel frame concept",
    serviceHref: "/services/custom-console-and-counter-frames",
    serviceLabel: "Custom Console & Counter Frames",
  },
  {
    id: "concept-custom-furniture",
    category: "Custom furniture",
    title: "Bespoke Pedestal Base & Stone Top Concept",
    summary:
      "Illustrative custom table base configuration tailored to architect-specified table footprints and stone slabs.",
    materials: "Heavy-gauge Mild Steel (MS)",
    finishes: "Textured matte black powder coat",
    imageSrc: FRAME_IMG,
    imageAlt: "Illustrative bespoke pedestal table base concept",
    serviceHref: "/services/custom-table-bases-and-furniture-frames",
    serviceLabel: "Custom Table Bases & Frames",
  },
];
