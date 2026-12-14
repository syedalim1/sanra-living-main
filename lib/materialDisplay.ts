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
