export interface IntakeSuggestion {
  name: string;
  category: string | null;
  frameMaterials: Array<"MS" | "SS">;
  surfaceCode: string | null;
  priceExGst: number | null;
  description: string;
  seoTitle: string;
  metaDescription: string;
  imageAltText: string;
}

export interface DuplicateCandidate {
  id: string;
  sku: string;
  name: string;
  category: string;
  reason: string;
}

export function normalizeProductNameForDedupe(name: string): string {
  return name
    .toLowerCase()
    .replace(/\b(mild steel|stainless steel|ms|ss|curved frame|round seat|wooden seat|classic|standard|premium)\b/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

/**
 * Deterministic, zero-cost AI-compatible product intake parser.
 * Never fabricates dimensions, gauge, manufacturing cost, or warranty claims.
 */
export function parseQuickIntakePrompt(
  rawText: string,
  availableCategories: string[]
): IntakeSuggestion | null {
  const input = rawText.trim();
  if (!input) return null;

  const lower = input.toLowerCase();

  // Extract explicit price (e.g. "₹1,400", "Rs 2500", "1400 + GST")
  const priceMatch = input.match(/(?:₹|rs\.?\s*|inr\s*)(\d[\d,]*(?:\.\d{1,2})?)/i);
  const priceExGst = priceMatch ? Number(priceMatch[1].replace(/,/g, "")) : null;

  // Detect frame materials only when explicitly stated
  const frameMaterials: Array<"MS" | "SS"> = [];
  if (/\b(ms|mild\s*steel)\b/i.test(input)) frameMaterials.push("MS");
  if (/\b(ss|stainless\s*steel)\b/i.test(input)) frameMaterials.push("SS");

  // Detect surface material only when explicitly stated
  let surfaceCode: string | null = null;
  if (/particle\s*board/i.test(input)) surfaceCode = "PARTICLE_BOARD";
  else if (/rubber\s*wood/i.test(input)) surfaceCode = "RUBBERWOOD";
  else if (/ply\s*wood/i.test(input)) surfaceCode = "PLYWOOD";
  else if (/granite/i.test(input)) surfaceCode = "GRANITE";
  else if (/frame\s*only/i.test(input)) surfaceCode = "FRAME_ONLY";
  else if (/cushion|upholster|rexine/i.test(input)) surfaceCode = "CUSHION_UPHOLSTERY";
  else if (/metal\s*seat/i.test(input)) surfaceCode = "METAL_SEAT";

  // Match category strictly against configured categories
  const category =
    availableCategories.find((c) => lower.includes(c.toLowerCase().replace(/s$/, ""))) ??
    (lower.includes("stool")
      ? availableCategories.find((c) => c.toLowerCase().includes("stool")) ?? null
      : lower.includes("bench")
        ? availableCategories.find((c) => c.toLowerCase().includes("bench")) ?? null
        : lower.includes("dining set") || lower.includes("combo")
          ? availableCategories.find((c) => c.toLowerCase().includes("set")) ?? null
          : lower.includes("table")
            ? availableCategories.find((c) => c.toLowerCase().includes("table")) ?? null
            : lower.includes("chair")
              ? availableCategories.find((c) => c.toLowerCase().includes("chair")) ?? null
              : null);

  // Extract clean name from first comma-separated segment
  const firstSegment = input.split(/[,|\n]/)[0]?.replace(/(?:₹|rs\.?\s*|inr\s*)\d[\d,]*/gi, "").trim() ?? "";
  const cleanName = firstSegment
    ? firstSegment.replace(/\s+/g, " ").replace(/\b\w/g, (ch) => ch.toUpperCase()).slice(0, 120)
    : "";

  const matLabel =
    frameMaterials.length === 2
      ? "Mild Steel & Stainless Steel"
      : frameMaterials[0] === "SS"
        ? "Stainless Steel"
        : frameMaterials[0] === "MS"
          ? "Mild Steel"
          : "";

  const descriptionParts = [
    cleanName || "Commercial steel furniture model",
    matLabel ? `in ${matLabel}` : "",
    category ? `(${category})` : "",
    "manufactured by Indian Make Steel Industries, Coimbatore.",
  ].filter(Boolean);

  const description = descriptionParts.join(" ");
  const seoTitle = cleanName ? `${cleanName} | SANRA LIVING` : "SANRA LIVING Wholesale Furniture";
  const metaDescription = `${description} Request wholesale factory pricing and delivery details.`;

  return {
    name: cleanName,
    category,
    frameMaterials,
    surfaceCode,
    priceExGst: priceExGst != null && Number.isFinite(priceExGst) && priceExGst > 0 ? priceExGst : null,
    description,
    seoTitle,
    metaDescription,
    imageAltText: cleanName || "SANRA LIVING steel furniture",
  };
}

export function findDuplicateCandidates(
  candidateName: string,
  candidateSku: string,
  existingProducts: Array<{ id: string; sku: string; name: string; category: string }>
): DuplicateCandidate[] {
  const normCandidate = normalizeProductNameForDedupe(candidateName);
  const skuUpper = candidateSku.trim().toUpperCase();
  const hits: DuplicateCandidate[] = [];

  for (const p of existingProducts) {
    if (skuUpper && p.sku.toUpperCase() === skuUpper) {
      hits.push({ ...p, reason: "Exact SKU match" });
      continue;
    }
    if (normCandidate.length >= 4) {
      const normExisting = normalizeProductNameForDedupe(p.name);
      if (
        normExisting === normCandidate ||
        (normExisting.length >= 6 &&
          (normExisting.includes(normCandidate) || normCandidate.includes(normExisting)))
      ) {
        hits.push({ ...p, reason: "Similar product design name" });
      }
    }
    if (hits.length >= 5) break;
  }

  return hits;
}
