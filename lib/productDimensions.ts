export const DIMENSION_FIELDS = [
  ["base_length_ft", "Length"],
  ["base_width_ft", "Width"],
  ["base_height_ft", "Height"],
] as const;

export type ProductDimensions = {
  [Field in (typeof DIMENSION_FIELDS)[number][0]]: number | null;
};

export function requiresProductDimensions(productType: string): boolean {
  return productType !== "CHAIR";
}

export function readDimension(value: number | string | null | undefined): number | null {
  const dimension = Number(value);
  return Number.isFinite(dimension) && dimension > 0 ? dimension : null;
}

export function readProductDimensions(
  row: Partial<Record<keyof ProductDimensions, number | string | null>>,
): ProductDimensions {
  return {
    base_length_ft: readDimension(row.base_length_ft),
    base_width_ft: readDimension(row.base_width_ft),
    base_height_ft: readDimension(row.base_height_ft),
  };
}

export function hasCompleteDimensions(dimensions: ProductDimensions): boolean {
  return DIMENSION_FIELDS.every(([field]) => readDimension(dimensions[field]) !== null);
}

export function formatProductDimensions(dimensions: ProductDimensions): string | null {
  const present = DIMENSION_FIELDS.flatMap(([field, label]) => {
    const dimension = readDimension(dimensions[field]);
    return dimension === null ? [] : [{ dimension, label }];
  });
  if (present.length === 0) return null;
  if (present.length === 3) return `${present.map(({ dimension }) => dimension).join(" × ")} ft`;
  return present.map(({ dimension, label }) => `${label} ${dimension} ft`).join(" · ");
}
