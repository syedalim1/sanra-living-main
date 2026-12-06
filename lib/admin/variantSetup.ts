import type { FrameMaterialCode, PrivatePricingProfile, PublicSurfaceOption } from "@/lib/variants/types";

const MATERIAL_WORDS = {
  SS: /\bSS\b|\bSTAINLESS\b/,
  MS: /\bMS\b|\bMILD STEEL\b/,
};

const TYPE_WORDS: Record<string, RegExp> = {
  CHAIR_TABLE_SET: /\b(SETS?|COMBOS?)\b|\bCHAIR TABLE\b/,
  CHAIR: /\b(CHAIRS?|SEATING)\b/,
  TABLE: /\bTABLES?\b/,
  STAND: /\bSTANDS?\b/,
  RACK: /\bRACKS?\b/,
  SS_UNIT: /\bUNITS?\b/,
  BENCH_DESK: /\b(BENCH(ES)?|DESKS?)\b/,
  COT_BUNK: /\b(COTS?|BUNKS?)\b/,
  TROLLEY: /\bTROLLEYS?\b/,
  CUSTOM: /\bCUSTOM\b/,
};

type MatchableProfile = Pick<PrivatePricingProfile, "id" | "code" | "name" | "channel" | "default_margin_pct" | "is_active">;

export function suggestPricingProfile(
  profiles: MatchableProfile[],
  material: FrameMaterialCode,
  productType: string,
): string | null {
  const type = productType === "SET" ? "CHAIR_TABLE_SET" : productType;
  const otherMaterial = material === "SS" ? "MS" : "SS";
  const candidates = profiles.flatMap((profile) => {
    if (!profile.is_active || profile.channel !== "RETAIL" || profile.default_margin_pct == null) return [];

    const words = `${profile.code} ${profile.name}`.toUpperCase().replace(/[^A-Z0-9]+/g, " ").trim();
    if (!MATERIAL_WORDS[material].test(words) || MATERIAL_WORDS[otherMaterial].test(words)) return [];

    const types = Object.entries(TYPE_WORDS).filter(([, pattern]) => pattern.test(words)).map(([key]) => key);
    if (types.includes("CHAIR_TABLE_SET")) {
      // A set profile can also spell out "table" and "chair".
      return type === "CHAIR_TABLE_SET" ? [{ id: profile.id, score: 2 }] : [];
    }
    if (types.includes(type)) return [{ id: profile.id, score: 2 }];
    return types.length === 0 ? [{ id: profile.id, score: 1 }] : [];
  }).sort((a, b) => b.score - a.score);

  const [best, next] = candidates;
  return best && best.score !== next?.score ? best.id : null;
}

export type SurfaceCategoryKind = "CHAIR" | "TABLE" | "OTHER";

const TABLE_SURFACE_PRODUCT_TYPES = new Set(["TABLE", "CHAIR_TABLE_SET", "BENCH_DESK"]);
const CHAIR_WOOD_SURFACE_CODES = new Set(["RUBBERWOOD", "PLYWOOD", "PARTICLE_BOARD"]);

export function resolveSurfaceCategoryKind(
  productType: string,
  category?: string | null,
): SurfaceCategoryKind {
  if (productType === "CHAIR") return "CHAIR";
  if (TABLE_SURFACE_PRODUCT_TYPES.has(productType)) return "TABLE";
  if (productType === "CUSTOM" && category) {
    const normalized = category.toLowerCase();
    if (/(chair|stool|seating)/.test(normalized) && !/(table|desk|set)/.test(normalized)) {
      return "CHAIR";
    }
    if (/(table|desk)/.test(normalized)) {
      return "TABLE";
    }
  }
  return "OTHER";
}

export function getAdminSurfaceSectionTitle(
  productType: string,
  category?: string | null,
): "Seat Options" | "Table Top Options" | null {
  const kind = resolveSurfaceCategoryKind(productType, category);
  if (kind === "CHAIR") return "Seat Options";
  if (kind === "TABLE") return "Table Top Options";
  return null;
}

export function getPublicSurfaceSectionTitle(
  productType: string,
  category?: string | null,
): "Seat Material" | "Table Top Material" | "Surface Material" {
  const kind = resolveSurfaceCategoryKind(productType, category);
  if (kind === "CHAIR") return "Seat Material";
  if (kind === "TABLE") return "Table Top Material";
  return "Surface Material";
}

export function surfaceAppliesToModel(
  surface: Pick<PublicSurfaceOption, "code" | "applicable_product_types" | "material_family" | "kind">,
  productType: string,
  topCategories: string[],
  category?: string | null,
) {
  const categoryKind = resolveSurfaceCategoryKind(productType, category);
  if (categoryKind === "OTHER") return false;

  if (categoryKind === "CHAIR") {
    return (
      surface.kind === "SEAT" ||
      CHAIR_WOOD_SURFACE_CODES.has(surface.code) ||
      surface.applicable_product_types.includes("CHAIR")
    );
  }

  // Table-like categories: hide chair-specific seat options
  if (surface.kind === "SEAT") return false;

  const type = productType === "CHAIR_TABLE_SET" ? "TABLE" : productType;
  const appliesToTable =
    surface.applicable_product_types.length === 0 ||
    surface.applicable_product_types.includes(productType) ||
    surface.applicable_product_types.includes(type) ||
    surface.applicable_product_types.includes("TABLE");
  if (!appliesToTable) return false;

  if (!topCategories.length || surface.kind !== "TABLETOP") return true;
  return !surface.material_family || topCategories.includes(surface.material_family);
}
