export type DimensionUnit = "ft" | "in" | "mm" | "cm";
export type DimensionKey = "length" | "width" | "height";
export type DimensionUnitsMap = Record<DimensionKey, DimensionUnit>;

export const DIMENSION_UNITS: ReadonlyArray<{ value: DimensionUnit; label: string }> = [
  { value: "ft", label: "ft" },
  { value: "in", label: "in" },
  { value: "cm", label: "cm" },
  { value: "mm", label: "mm" },
];

export const DEFAULT_DIMENSION_UNITS: DimensionUnitsMap = {
  length: "ft",
  width: "ft",
  height: "ft",
};

const FEET_PER_UNIT: Record<DimensionUnit, number> = {
  ft: 1,
  in: 1 / 12,
  cm: 1 / 30.48,
  mm: 1 / 304.8,
};

export function isDimensionUnit(value: unknown): value is DimensionUnit {
  return value === "ft" || value === "in" || value === "mm" || value === "cm";
}

export function normalizeDimensionUnits(raw: unknown): DimensionUnitsMap {
  if (!raw || typeof raw !== "object") return { ...DEFAULT_DIMENSION_UNITS };
  const record = raw as Record<string, unknown>;
  return {
    length: isDimensionUnit(record.length) ? record.length : "ft",
    width: isDimensionUnit(record.width) ? record.width : "ft",
    height: isDimensionUnit(record.height) ? record.height : "ft",
  };
}

function roundForUnit(value: number, unit: DimensionUnit): number {
  const decimals = unit === "mm" ? 1 : 2;
  const factor = 10 ** decimals;
  return Math.round((value + Number.EPSILON) * factor) / factor;
}

/**
 * Convert a numeric dimension value from one unit to another without changing
 * its physical size.
 */
export function convertDimension(
  value: number,
  from: DimensionUnit,
  to: DimensionUnit
): number {
  if (!Number.isFinite(value)) return value;
  if (from === to) return value;
  const inFeet = value * FEET_PER_UNIT[from];
  const converted = inFeet / FEET_PER_UNIT[to];
  return roundForUnit(converted, to);
}

/**
 * Convert a dimension value in the given unit to canonical feet for storage.
 * Keeps 4 decimal places so mm/cm/in values round-trip cleanly.
 */
export function toFeet(value: number, unit: DimensionUnit): number {
  if (!Number.isFinite(value)) return value;
  const feet = value * FEET_PER_UNIT[unit];
  return Math.round((feet + Number.EPSILON) * 10000) / 10000;
}

/**
 * Convert canonical feet to a display/input value in the target unit.
 */
export function fromFeet(feet: number, unit: DimensionUnit): number {
  return convertDimension(feet, "ft", unit);
}

export function formatDimensionValue(feet: number, unit: DimensionUnit): string {
  const value = fromFeet(feet, unit);
  return `${Number(value.toFixed(unit === "mm" ? 1 : 2))} ${unit}`;
}

export function getDimensionLabels(productType: string): Record<DimensionKey, string> {
  switch (productType) {
    case "CHAIR":
      return { length: "Depth", width: "Width", height: "Height" };
    case "RACK":
    case "STAND":
    case "SS_UNIT":
      return { length: "Length", width: "Depth", height: "Height" };
    default:
      return { length: "Length", width: "Width", height: "Height" };
  }
}

/**
 * Format product dimensions for display on cards, product pages, and admin views.
 * Returns null when no dimensions are set.
 */
export function formatDimensionsSummary(params: {
  length_ft?: number | null;
  width_ft?: number | null;
  height_ft?: number | null;
  units?: Partial<DimensionUnitsMap> | null;
  productType?: string;
}): string | null {
  const units = normalizeDimensionUnits(params.units);
  const parts: string[] = [];
  const l = params.length_ft != null && params.length_ft > 0 ? params.length_ft : null;
  const w = params.width_ft != null && params.width_ft > 0 ? params.width_ft : null;
  const h = params.height_ft != null && params.height_ft > 0 ? params.height_ft : null;

  if (l == null && w == null && h == null) return null;

  // If all populated dimensions share the same unit, format compactly: "4 × 2 × 2.5 ft"
  const activeUnits = new Set<DimensionUnit>();
  if (l != null) activeUnits.add(units.length);
  if (w != null) activeUnits.add(units.width);
  if (h != null) activeUnits.add(units.height);

  if (activeUnits.size === 1) {
    const unit = [...activeUnits][0];
    const nums = [l, w, h]
      .filter((v): v is number => v != null)
      .map((v) => Number(fromFeet(v, unit).toFixed(unit === "mm" ? 1 : 2)));
    return `${nums.join(" × ")} ${unit}`;
  }

  const labels = getDimensionLabels(params.productType ?? "TABLE");
  if (l != null) parts.push(`${labels.length}: ${formatDimensionValue(l, units.length)}`);
  if (w != null) parts.push(`${labels.width}: ${formatDimensionValue(w, units.width)}`);
  if (h != null) parts.push(`${labels.height}: ${formatDimensionValue(h, units.height)}`);
  return parts.join(" · ");
}
