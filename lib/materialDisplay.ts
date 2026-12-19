export type FrameMaterialSelection = "MS" | "SS";

export function formatMaterialLabel(material: FrameMaterialSelection): string {
  return material === "SS" ? "Stainless Steel" : "Mild Steel";
}

/**
 * Ensures the displayed product title never contradicts the active frame material.
 * If the stored product name explicitly mentions "Stainless Steel" while "MS" is
 * selected (or "Mild Steel" while "SS" is selected), it aligns the material term
 * with the selected frame material.
 */
export function resolveMaterialConsistentTitle(
  name: string,
  selectedMaterial: FrameMaterialSelection
): string {
  if (!name) return name;
  if (selectedMaterial === "MS") {
    return name
      .replace(/\bStainless\s+Steel\b/gi, "Mild Steel")
      .replace(/\bSS\s+(?=(Chair|Table|Stool|Bench|Dining|Frame|Desk))/gi, "MS ");
  }
  return name
    .replace(/\bMild\s+Steel\b/gi, "Stainless Steel")
    .replace(/\bMS\s+(?=(Chair|Table|Stool|Bench|Dining|Frame|Desk))/gi, "SS ");
}

/**
 * Produces shorter, cleaner customer-facing product names.
 * Uses material-neutral model names when both MS and SS are available,
 * and preserves Stainless Steel designation when SS-only.
 */
export function simplifyProductName(
  name: string,
  availableMaterials: ReadonlyArray<FrameMaterialSelection> = ["MS", "SS"]
): string {
  if (!name) return name;
  const isSsOnly = availableMaterials.length === 1 && availableMaterials[0] === "SS";
  const isMsOnly = availableMaterials.length === 1 && availableMaterials[0] === "MS";

  let clean = name
    .replace(/\s*\|\s*.*$/g, "")
    .replace(/\s*[–—-]\s*\d+(?:\.\d+)?\s*[×xX]\s*\d+(?:\.\d+)?\s*(?:ft|feet|in|inch|cm|mm)\b.*$/i, "")
    .replace(/\s*[–—-]\s*Standard\s*$/i, "")
    .replace(/\s*\(\s*\d+(?:\.\d+)?\s*[×xX]\s*\d+(?:\.\d+)?\s*(?:ft|feet)\s*\)\s*$/i, "")
    .replace(/^Curved\s+Frame\s+/i, "")
    .replace(/\s+with\s+Wooden\s+Seat$/i, "")
    .replace(/\s+Round\s+Seat(?=\s+Dining\s+Chair)/i, "")
    .trim();

  if (!isSsOnly && !isMsOnly) {
    clean = clean
      .replace(/\bStainless\s+Steel\s+/gi, "")
      .replace(/\bMild\s+Steel\s+/gi, "")
      .replace(/^(Round|Square)\s+Stool$/i, "$1 Steel Stool")
      .trim();
  }

  return clean || name;
}

const GENERIC_SURFACE_CODES = new Set(["STD", "DEFAULT", "STANDARD", "NONE"]);
const GENERIC_SURFACE_LABELS = new Set(["standard", "default", "std", "none", ""]);

/**
 * Returns true if a variant's surface represents a generic/unspecified
 * Default or Standard placeholder rather than an actual material-specific surface.
 */
export function isGenericSurfaceVariant(variant: {
  surface_option_id?: string | null;
  surface_code?: string | null;
  surface_label?: string | null;
}): boolean {
  if (!variant.surface_option_id) return true;
  if (variant.surface_code && GENERIC_SURFACE_CODES.has(variant.surface_code.toUpperCase())) {
    return true;
  }
  const label = (variant.surface_label ?? "").trim().toLowerCase();
  return GENERIC_SURFACE_LABELS.has(label);
}

/**
 * Formats customer-facing surface quality names on product detail selectors
 * while preserving the underlying material specification name for details/WhatsApp.
 */
export function formatQualityOptionLabel(
  surfaceCode?: string | null,
  surfaceLabel?: string | null
): string {
  const code = (surfaceCode ?? "").trim().toUpperCase();
  const label = (surfaceLabel ?? "").trim();
  const lower = label.toLowerCase();

  if (code === "PARTICLE_BOARD" || lower === "particle board") {
    return "Standard — Particle Board";
  }
  if (code === "RUBBERWOOD" || lower === "rubberwood") {
    return "Premium — Rubberwood";
  }
  return label || "Standard";
}

export interface CustomerMaterialDisplay {
  heading: string;
  actualName: string;
  subtitle: string | null;
}

/**
 * Beginner-friendly labels for seat/tabletop selection buttons.
 * Uses factual material names only — zero unverified quality/waterproof/strength claims.
 */
export function formatCustomerMaterialInfo(
  surfaceCode?: string | null,
  surfaceLabel?: string | null
): CustomerMaterialDisplay {
  const code = (surfaceCode ?? "").trim().toUpperCase();
  const label = (surfaceLabel ?? "").trim();
  const lower = label.toLowerCase();

  if (code === "PARTICLE_BOARD" || lower === "particle board") {
    return {
      heading: "STANDARD",
      actualName: "Particle Board",
      subtitle: "Budget-friendly choice",
    };
  }
  if (code === "RUBBERWOOD" || lower === "rubberwood") {
    return {
      heading: "PREMIUM",
      actualName: "Rubberwood",
      subtitle: "Natural solid wood",
    };
  }
  if (code === "PLYWOOD" || lower === "plywood") {
    return {
      heading: "PLYWOOD",
      actualName: "Plywood",
      subtitle: "Plywood option",
    };
  }
  if (code === "GRANITE" || lower === "granite") {
    return {
      heading: "GRANITE",
      actualName: "Granite",
      subtitle: "Granite Top",
    };
  }
  if (code === "FRAME_ONLY" || lower === "frame only") {
    return {
      heading: "FRAME ONLY",
      actualName: "Steel frame without tabletop",
      subtitle: null,
    };
  }
  if (code === "CUSHION_UPHOLSTERY" || lower.includes("cushion")) {
    return {
      heading: "CUSHION",
      actualName: label || "Cushion / Upholstery",
      subtitle: null,
    };
  }
  if (code === "METAL_SEAT" || lower.includes("metal seat")) {
    return {
      heading: "METAL SEAT",
      actualName: label || "Metal Seat",
      subtitle: null,
    };
  }
  return {
    heading: (label || "STANDARD").toUpperCase(),
    actualName: label || "Standard",
    subtitle: null,
  };
}

/**
 * Formats table/furniture size labels in plain customer-friendly wording.
 */
export function formatFriendlySizeLabel(
  sizeCode?: string | null,
  sizeLabel?: string | null
): string {
  const code = (sizeCode ?? "").trim().toUpperCase();
  const raw = (sizeLabel ?? "").trim();
  if (code === "CUSTOM" || raw.toLowerCase() === "custom") return "Custom Size";
  if (!raw || code === "STANDARD" && raw.toLowerCase() === "standard") return "Standard";
  return raw
    .replace(/\s*[xX]\s*/g, " × ")
    .replace(/\bft\b\.?$/i, "Feet")
    .trim();
}

/**
 * Enforces configured wholesale minimum order quantity limits cleanly.
 */
export function clampWholesaleQuantity(
  rawQty: number,
  moqQty: number | null | undefined,
  maxQty = 10_000
): number {
  const minQty = moqQty != null && Number.isFinite(moqQty) && moqQty > 1 ? Math.trunc(moqQty) : 1;
  if (!Number.isFinite(rawQty) || rawQty < minQty) return minQty;
  return Math.min(maxQty, Math.trunc(rawQty));
}

export interface ProductQuoteWhatsAppInput {
  productName: string;
  sku: string;
  variantSku?: string | null;
  sizeLabel?: string | null;
  qualityLabel?: string | null;
  actualMaterial: string;
  quantity: number;
  unitPrice?: number | null;
  totalPrice?: number | null;
  priceBasis?: "GST_INCLUSIVE" | "GST_EXCLUSIVE" | null;
  isBelowMoq?: boolean;
  moqQty?: number | null;
  productUrl: string;
}

export function buildProductQuoteWhatsAppMessage(input: ProductQuoteWhatsAppInput): string {
  const gstNote = input.priceBasis === "GST_INCLUSIVE" ? "Incl. GST" : "GST extra";
  const lines = [
    "Hello SANRA LIVING,",
    "I am interested in the following product:",
    `Product: ${input.productName}`,
    `Model: ${input.variantSku || input.sku}`,
    ...(input.sizeLabel ? [`Size: ${input.sizeLabel}`] : []),
    ...(input.qualityLabel ? [`Quality: ${input.qualityLabel}`] : []),
    `Material: ${input.actualMaterial}`,
    `Quantity: ${input.quantity} pcs${
      input.isBelowMoq && input.moqQty ? ` (Below MOQ of ${input.moqQty} pcs — Custom Quotation Requested)` : ""
    }`,
    ...(input.unitPrice != null && !input.isBelowMoq
      ? [
          `Unit Price: ₹${input.unitPrice.toLocaleString("en-IN")} / pc (${gstNote})`,
          `Total Estimated Price: ₹${(input.totalPrice ?? input.unitPrice * input.quantity).toLocaleString("en-IN")} (${gstNote})`,
        ]
      : []),
    ...(input.productUrl ? [`Product Link: ${input.productUrl}`] : []),
    "Please confirm the final quotation, availability and delivery charges.",
    "Thank you.",
  ];
  return lines.join("\n");
}
