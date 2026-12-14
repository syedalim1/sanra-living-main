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
