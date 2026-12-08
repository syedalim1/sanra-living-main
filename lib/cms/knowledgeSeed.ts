export const KNOWLEDGE_CATEGORIES = [
  "Steel Materials",
  "Architectural Metalwork",
  "Custom Fabrication",
  "Furniture Manufacturing",
  "Architect Resources",
  "Commercial Project Planning",
  "Finishing and Maintenance",
] as const;

export type KnowledgeCategory = (typeof KNOWLEDGE_CATEGORIES)[number];

export interface SeedKnowledgeArticle {
  slug: string;
  title: string;
  category: KnowledgeCategory;
  excerpt: string;
  body_markdown: string;
  author_name: string;
  reviewer_name: string;
  sources_text: string;
  status: "DRAFT";
  seo_title: string;
  meta_description: string;
}

export const DRAFT_KNOWLEDGE_ARTICLES: SeedKnowledgeArticle[] = [
  {
    slug: "mild-steel-vs-stainless-steel-for-interior-projects",
    title: "Mild Steel vs Stainless Steel for Interior Projects",
    category: "Steel Materials",
    excerpt:
      "Practical comparison of Mild Steel and Stainless Steel frames for indoor hospitality, retail, office, and wet-wash commercial spaces.",
    body_markdown:
      "Choosing between Mild Steel (MS) and Stainless Steel (SS) depends on moisture exposure, desired finish, and project budget.\n\nMild Steel is widely specified for dry indoor interiors, cafes, offices, and retail display fixtures where matte or colour powder-coated finishes are required. Stainless Steel is preferred for wet-wash canteens, commercial kitchens, and high-hygiene environments where bare metal corrosion resistance is needed without relying on surface paint.\n\nBefore finalizing specifications, confirm the exact environment and finish requirements with your fabrication desk.",
    author_name: "SANRA Editorial Desk",
    reviewer_name: "Pending Technical Review",
    sources_text: "Indian Make Steel Industries fabrication practice",
    status: "DRAFT",
    seo_title: "Mild Steel vs Stainless Steel for Interior Projects | SANRA LIVING",
    meta_description:
      "Compare Mild Steel and Stainless Steel for interior metalwork and commercial furniture applications.",
  },
  {
    slug: "how-architects-can-work-with-custom-metal-fabricators",
    title: "How Architects Can Work with Custom Metal Fabricators",
    category: "Architect Resources",
    excerpt:
      "Key drawing details, finish references, and site-access checks that reduce fabrication revisions.",
    body_markdown:
      "Clear communication between the design studio and the fabrication workshop keeps custom metalwork on schedule.\n\nShare dimensioned elevations, section profiles, expected infill materials (wood, stone, or glass), and site elevator/stairwell clearance limits early. Confirming whether large frames should be welded as one piece or bolted in knock-down sections avoids delivery bottlenecks.",
    author_name: "SANRA Editorial Desk",
    reviewer_name: "Pending Technical Review",
    sources_text: "Indian Make Steel Industries trade workflow",
    status: "DRAFT",
    seo_title: "How Architects Work with Custom Metal Fabricators | SANRA LIVING",
    meta_description:
      "Practical guide for architects and interior designers collaborating with custom steel fabricators.",
  },
  {
    slug: "powder-coated-steel-furniture-applications-and-maintenance",
    title: "Powder-Coated Steel Furniture: Applications and Maintenance",
    category: "Finishing and Maintenance",
    excerpt:
      "Where powder-coated Mild Steel performs best and simple care routines for commercial venues.",
    body_markdown:
      "Powder coating gives Mild Steel furniture a uniform matte or textured surface suitable for restaurants, offices, and retail interiors.\n\nFor daily maintenance, wipe frames with a soft damp cloth and mild neutral detergent. Avoid abrasive scouring pads or harsh acidic cleaners that can dull the coating over time, and address deep scratches promptly to protect the underlying steel in humid climates.",
    author_name: "SANRA Editorial Desk",
    reviewer_name: "Pending Technical Review",
    sources_text: "General commercial furniture care guidelines",
    status: "DRAFT",
    seo_title: "Powder-Coated Steel Furniture Maintenance | SANRA LIVING",
    meta_description:
      "Applications and care guidelines for powder-coated Mild Steel commercial furniture.",
  },
  {
    slug: "choosing-steel-frames-for-commercial-furniture",
    title: "Choosing Steel Frames for Commercial Furniture",
    category: "Furniture Manufacturing",
    excerpt:
      "Evaluating base geometry, floor leveling, and top-pairing requirements for high-traffic venues.",
    body_markdown:
      "Commercial dining and hospitality venues place continuous daily stress on chair and table frames.\n\nWhen specifying frames, consider base stability on tiled floors (adjustable levelers), under-table knee clearance, and whether the frame will support lightweight laminate or heavy natural granite slabs. Matching frame duty (Economy, Standard, or Heavy Duty) to venue traffic helps balance budget and longevity.",
    author_name: "SANRA Editorial Desk",
    reviewer_name: "Pending Technical Review",
    sources_text: "SANRA LIVING commercial furniture specifications",
    status: "DRAFT",
    seo_title: "Choosing Steel Frames for Commercial Furniture | SANRA LIVING",
    meta_description:
      "How to select commercial steel table bases and chair frames for hospitality and institutional spaces.",
  },
  {
    slug: "how-to-prepare-a-boq-for-custom-metal-fabrication",
    title: "How to Prepare a BOQ for Custom Metal Fabrication",
    category: "Commercial Project Planning",
    excerpt:
      "Structuring item codes, dimensions, material grades, and quantities for faster, accurate quotations.",
    body_markdown:
      "A well-structured Bill of Quantities (BOQ) allows a fabrication desk to quote accurately without repeated back-and-forth.\n\nInclude an item reference code, brief description, overall L x W x H dimensions, material (MS or SS), finish preference, quantity per item, and destination city. Attach matching elevation or sketch references where possible.",
    author_name: "SANRA Editorial Desk",
    reviewer_name: "Pending Technical Review",
    sources_text: "SANRA LIVING project estimation workflow",
    status: "DRAFT",
    seo_title: "Preparing a BOQ for Custom Metal Fabrication | SANRA LIVING",
    meta_description:
      "What to include in a custom metal fabrication BOQ for accurate B2B quotations.",
  },
  {
    slug: "designing-metal-shelving-for-retail-interiors",
    title: "Designing Metal Shelving for Retail Interiors",
    category: "Architectural Metalwork",
    excerpt:
      "Practical considerations for open steel shelving, garment rails, and multi-material retail fixtures.",
    body_markdown:
      "Retail shelving and garment racks need clean visible welds, consistent finish batches, and straightforward site assembly.\n\nSpecify shelf material (wood, stone, or metal), wall-bracing vs. freestanding stability, and whether fixtures must flat-pack for multi-city store openings.",
    author_name: "SANRA Editorial Desk",
    reviewer_name: "Pending Technical Review",
    sources_text: "Retail fixture fabrication considerations",
    status: "DRAFT",
    seo_title: "Designing Metal Shelving for Retail Interiors | SANRA LIVING",
    meta_description:
      "Key specification notes for custom steel shelving and retail display fixtures.",
  },
  {
    slug: "granite-vs-wooden-tabletop-applications",
    title: "Granite vs Wooden Tabletop Applications",
    category: "Commercial Project Planning",
    excerpt:
      "Comparing natural granite, seasoned rubberwood, and plywood tops on steel dining frames.",
    body_markdown:
      "Natural granite tops are widely chosen for industrial canteens, hostel mess halls, and busy restaurants because they resist heat, spills, and frequent wet wiping.\n\nSeasoned rubberwood and laminated plywood offer warmer acoustics and lighter weight for cafes, offices, and indoor dining rooms. Steel underframes should be specified according to tabletop weight.",
    author_name: "SANRA Editorial Desk",
    reviewer_name: "Pending Technical Review",
    sources_text: "SANRA LIVING tabletop material pairing notes",
    status: "DRAFT",
    seo_title: "Granite vs Wooden Tabletops for Commercial Use | SANRA LIVING",
    meta_description:
      "Compare granite, rubberwood, and plywood tabletops for steel dining tables.",
  },
  {
    slug: "what-to-include-in-a-metal-fabrication-project-brief",
    title: "What to Include in a Metal Fabrication Project Brief",
    category: "Architect Resources",
    excerpt:
      "A concise checklist of drawings, finishes, quantities, and site constraints for accurate quoting.",
    body_markdown:
      "A complete project brief covers five essentials: (1) contact & role details, (2) dimensioned drawings or sketches, (3) material & finish direction, (4) quantities and target delivery city, and (5) any site access or knock-down assembly constraints.",
    author_name: "SANRA Editorial Desk",
    reviewer_name: "Pending Technical Review",
    sources_text: "SANRA LIVING Architect Project Brief Checklist",
    status: "DRAFT",
    seo_title: "Metal Fabrication Project Brief Checklist | SANRA LIVING",
    meta_description:
      "Essential items to include in a custom metal fabrication brief for architects and contractors.",
  },
  {
    slug: "custom-furniture-vs-ready-made-furniture",
    title: "Custom Furniture vs Ready-Made Furniture",
    category: "Custom Fabrication",
    excerpt:
      "When to specify standard catalogue SKUs versus custom-fabricated dimensions and finishes.",
    body_markdown:
      "Standard catalogue furniture offers faster ordering and predictable unit pricing when room layouts accommodate standard 2x2, 3x2, 4x2, or 4x3 ft footprints.\n\nCustom fabrication becomes valuable when tight architectural alcoves, unique counter heights, or brand-matched finishes are required across a commercial fit-out.",
    author_name: "SANRA Editorial Desk",
    reviewer_name: "Pending Technical Review",
    sources_text: "SANRA LIVING catalog & custom manufacturing experience",
    status: "DRAFT",
    seo_title: "Custom Steel Furniture vs Ready-Made Furniture | SANRA LIVING",
    meta_description:
      "Deciding between standard steel furniture and custom fabrication for commercial projects.",
  },
  {
    slug: "common-metal-finishes-for-architectural-interiors",
    title: "Common Metal Finishes for Architectural Interiors",
    category: "Finishing and Maintenance",
    excerpt:
      "Overview of powder-coated Mild Steel, brushed satin Stainless Steel, and polished SS finishes.",
    body_markdown:
      "Surface finish defines how metalwork integrates with stone, wood, and lighting. Powder coating offers matte black, charcoal, and custom shades on Mild Steel. On Stainless Steel, brushed satin finishes help hide everyday fingerprints while mirror-polished finishes create bright reflective accents.",
    author_name: "SANRA Editorial Desk",
    reviewer_name: "Pending Technical Review",
    sources_text: "SANRA LIVING Materials & Finishes Guide",
    status: "DRAFT",
    seo_title: "Metal Finishes for Architectural Interiors | SANRA LIVING",
    meta_description:
      "Guide to powder-coated, brushed, and polished metal finishes for interior projects.",
  },
  {
    slug: "planning-furniture-for-restaurants-and-cafes",
    title: "Planning Furniture for Restaurants and Cafes",
    category: "Commercial Project Planning",
    excerpt:
      "Balancing 2-seater and 4-seater table footprints, aisle clearance, and easy-clean materials.",
    body_markdown:
      "Effective restaurant and cafe layouts combine flexible 2x2 ft and 3x2 ft tables that can be pushed together for larger groups. Pedestal bases maximize legroom in compact footprints, while durable frames and wipeable tops keep turnaround fast between services.",
    author_name: "SANRA Editorial Desk",
    reviewer_name: "Pending Technical Review",
    sources_text: "SANRA LIVING hospitality planning notes",
    status: "DRAFT",
    seo_title: "Planning Furniture for Restaurants & Cafes | SANRA LIVING",
    meta_description:
      "Practical layout and material tips for restaurant and cafe steel furniture.",
  },
  {
    slug: "factory-direct-custom-steel-furniture-manufacturing",
    title: "Factory-Direct Custom Steel Furniture Manufacturing",
    category: "Furniture Manufacturing",
    excerpt:
      "How working directly with a SIDCO Coimbatore manufacturer streamlines B2B and OEM projects.",
    body_markdown:
      "Working directly with Indian Make Steel Industries at SIDCO Industrial Estate, Coimbatore removes intermediary markups and keeps technical communication close to the workshop floor—from sample approval and jigged batch production through GST invoicing and dispatch.",
    author_name: "SANRA Editorial Desk",
    reviewer_name: "Pending Technical Review",
    sources_text: "Indian Make Steel Industries, SIDCO Coimbatore",
    status: "DRAFT",
    seo_title: "Factory-Direct Custom Steel Furniture Manufacturing | SANRA LIVING",
    meta_description:
      "Benefits of partnering directly with a Coimbatore steel furniture and fabrication manufacturer.",
  },
  {
    slug: "custom-metal-fabrication-for-interior-designers-in-coimbatore",
    title: "Custom Metal Fabrication for Interior Designers in Coimbatore",
    category: "Architect Resources",
    excerpt:
      "How design studios in Coimbatore and Tamil Nadu collaborate with a factory-direct steel fabricator without design competition.",
    body_markdown:
      "Interior design studios need a fabrication partner who executes elevations accurately while respecting studio client relationships.\n\nAt SIDCO Industrial Estate, Kurichi, Coimbatore, Indian Make Steel Industries works strictly as a manufacturing and fabrication partner—reviewing drawings, producing sample swatches, and fabricating Mild Steel and Stainless Steel frames for residential, hospitality, and retail projects.",
    author_name: "SANRA Editorial Desk",
    reviewer_name: "Pending Technical Review",
    sources_text: "Indian Make Steel Industries, Coimbatore",
    status: "DRAFT",
    seo_title: "Custom Metal Fabrication for Interior Designers Coimbatore | SANRA LIVING",
    meta_description:
      "Partnering with a Coimbatore custom steel fabricator for interior design projects.",
  },
  {
    slug: "how-to-submit-fabrication-drawings-and-boq",
    title: "How to Submit Fabrication Drawings and BOQ",
    category: "Commercial Project Planning",
    excerpt:
      "Preparing PDF elevations, DWG/DXF/SKP files, and itemized schedules for fast feasibility and quotation review.",
    body_markdown:
      "Submitting complete drawing packages speeds up technical feasibility and quotation accuracy.\n\nInclude overall dimensions (L x W x H), preferred material (MS or SS), finish specification, quantities per line item, and target delivery city. Use our 4-step Project Quote form to attach PDF, CAD, or BOQ spreadsheets privately.",
    author_name: "SANRA Editorial Desk",
    reviewer_name: "Pending Technical Review",
    sources_text: "SANRA LIVING Project Quote Desk",
    status: "DRAFT",
    seo_title: "How to Submit Fabrication Drawings and BOQ | SANRA LIVING",
    meta_description:
      "Guide to submitting architectural drawings and BOQs for custom metal fabrication quotes.",
  },
  {
    slug: "ms-vs-ss-for-architectural-interior-metalwork",
    title: "MS vs SS for Architectural Interior Metalwork",
    category: "Architectural Metalwork",
    excerpt:
      "Selecting Mild Steel or Stainless Steel for interior partitions, console frames, shelving, and hospitality fixtures.",
    body_markdown:
      "Mild Steel (MS) offers crisp edges and matte or custom powder-coated finishes for dry indoor architectural metalwork.\n\nStainless Steel (SS) provides bare-metal corrosion resistance for high-moisture zones, brushed metallic accents, and easy-wipe commercial surfaces. Confirm project environment and finish expectations before quoting.",
    author_name: "SANRA Editorial Desk",
    reviewer_name: "Pending Technical Review",
    sources_text: "SANRA LIVING Materials & Finishes Guide",
    status: "DRAFT",
    seo_title: "MS vs SS for Architectural Interior Metalwork | SANRA LIVING",
    meta_description:
      "Comparing Mild Steel and Stainless Steel for interior architectural metalwork.",
  },
  {
    slug: "selecting-finishes-for-metal-partitions-and-retail-fixtures",
    title: "Selecting Finishes for Metal Partitions and Retail Fixtures",
    category: "Finishing and Maintenance",
    excerpt:
      "Balancing visual tone, scratch resistance, and batch consistency across partitions and retail displays.",
    body_markdown:
      "Matte black and textured charcoal powder coats remain popular for interior partitions and garment racks, while brushed satin Stainless Steel helps conceal everyday handling marks.\n\nFor multi-store retail rollouts, request physical finish swatches before batch production so colour and sheen remain consistent across deliveries.",
    author_name: "SANRA Editorial Desk",
    reviewer_name: "Pending Technical Review",
    sources_text: "SANRA LIVING Finishing Practice",
    status: "DRAFT",
    seo_title: "Finishes for Metal Partitions and Retail Fixtures | SANRA LIVING",
    meta_description:
      "How to select powder-coated and brushed steel finishes for partitions and retail fixtures.",
  },
  {
    slug: "choosing-a-custom-metal-fabrication-partner",
    title: "Choosing a Custom Metal Fabrication Partner",
    category: "Custom Fabrication",
    excerpt:
      "Practical criteria for evaluating weld quality, jig repeatability, material transparency, and GST invoicing.",
    body_markdown:
      "When selecting a custom metal fabrication partner for commercial or architectural work, verify which processes are handled in-house vs. coordinated externally, confirm dimensional jigging for repeat batches, and review sample welds and finishes prior to bulk commitment.",
    author_name: "SANRA Editorial Desk",
    reviewer_name: "Pending Technical Review",
    sources_text: "Indian Make Steel Industries",
    status: "DRAFT",
    seo_title: "Choosing a Custom Metal Fabrication Partner | SANRA LIVING",
    meta_description:
      "Key criteria for architects and contractors selecting a custom steel fabricator.",
  },
];
