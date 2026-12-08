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

export const DESIGN_CONCEPTS: ConceptStudy[] = [
  {
    id: "concept-arch-metalwork",
    category: "Architectural metalwork",
    title: "Steel & Glass Architectural Partition Concept",
    summary:
      "Illustrative architectural framing concept demonstrating slim welded steel profiles for interior partitions, lobbies, and office dividers.",
    materials: "Mild Steel (MS) hollow sections",
    finishes: "Matte black / charcoal architectural powder coat",
    imageSrc: "/images/concepts/architectural-steel-glass-partition.webp",
    imageAlt: "Illustrative steel and glass architectural partition concept",
    serviceHref: "/services/architectural-interior-metalwork",
    serviceLabel: "Architectural Interior Metalwork",
  },
  {
    id: "concept-hospitality-dining",
    category: "Hospitality",
    title: "Contemporary Hospitality Interior & Dining Concept",
    summary:
      "Illustrative dining room concept combining custom steel table frames with warm timber and stone surfaces for hotels and restaurants.",
    materials: "Mild Steel / Stainless Steel · Wood & Stone",
    finishes: "Powder-coated matte frames · Brushed SS accents",
    imageSrc: "/images/concepts/hospitality-interior.webp",
    imageAlt: "Illustrative contemporary hospitality dining interior concept",
    serviceHref: "/services/commercial-furniture-manufacturing",
    serviceLabel: "Commercial Furniture Manufacturing",
  },
  {
    id: "concept-retail-fixtures",
    category: "Retail",
    title: "Boutique Display & Garment Rack Concept",
    summary:
      "Illustrative showroom fixture study for custom garment rails, perimeter frames, and modular retail displays.",
    materials: "Mild Steel (MS) & Stainless Steel (SS)",
    finishes: "Powder-coated matte black · Brushed SS hanging rails",
    imageSrc: "/images/concepts/custom-retail-metal-display-fixture.webp",
    imageAlt: "Illustrative boutique retail display fixture concept",
    serviceHref: "/services/retail-display-fixtures",
    serviceLabel: "Retail Display Fixtures",
  },
  {
    id: "concept-institutional-canteen",
    category: "Institutional",
    title: "Stainless Steel Workshop & Institutional Fabrication",
    summary:
      "Illustrative heavy-duty stainless steel fabrication reference for wet-wash canteens, campus dining halls, and utility areas.",
    materials: "Stainless Steel (SS) tubular frame",
    finishes: "Easy-clean brushed Stainless Steel",
    imageSrc: "/images/concepts/metal-fabrication-welding-process.webp",
    imageAlt: "Illustrative stainless steel TIG welding fabrication concept",
    serviceHref: "/services/stainless-steel-fabrication",
    serviceLabel: "Stainless Steel Fabrication",
  },
  {
    id: "concept-commercial-interiors",
    category: "Commercial interiors",
    title: "Hotel Reception & Console Substructure Concept",
    summary:
      "Illustrative steel underframe study for commercial lobby counters, concierge desks, and stone-clad consoles.",
    materials: "Mild Steel (MS) structural box sections",
    finishes: "Concealed primer / architectural powder coat",
    imageSrc: "/images/concepts/console-counter-frame.webp",
    imageAlt: "Illustrative commercial reception console counter concept",
    serviceHref: "/services/custom-console-and-counter-frames",
    serviceLabel: "Custom Console & Counter Frames",
  },
  {
    id: "concept-custom-furniture",
    category: "Custom furniture",
    title: "Custom Steel-and-Wood Table Concept",
    summary:
      "Illustrative custom table configuration pairing welded steel bases with seasoned timber or natural stone tops.",
    materials: "Heavy-gauge Mild Steel (MS) & Timber",
    finishes: "Textured matte black powder coat",
    imageSrc: "/images/concepts/steel-wood-furniture.webp",
    imageAlt: "Illustrative steel and wood dining table concept",
    serviceHref: "/services/custom-table-bases-and-furniture-frames",
    serviceLabel: "Custom Table Bases & Frames",
  },
];
