import "server-only";

import { unstable_cache } from "next/cache";
import { supabaseServer } from "@/lib/supabase/server";

export type MediaType = "IMAGE" | "VIDEO";

export type MediaReplacementStatus =
  | "TEMPORARY_STOCK"
  | "AI_CONCEPT"
  | "ORIGINAL_COMPANY_MEDIA"
  | "VERIFIED_PROJECT_MEDIA"
  | "REPLACEMENT_REQUIRED";

export type MediaProvenanceType =
  | "AI_CONCEPT"
  | "LICENSED_STOCK"
  | "REPRESENTATIVE_FACTORY"
  | "ORIGINAL_SANRA_FACTORY"
  | "VERIFIED_SANRA_PROJECT"
  | "ORIGINAL_PRODUCT_PHOTO";

export const PROVENANCE_LABELS: Record<MediaProvenanceType, string> = {
  AI_CONCEPT: "AI-generated concept",
  LICENSED_STOCK: "Licensed stock photograph",
  REPRESENTATIVE_FACTORY: "Representative factory photograph",
  ORIGINAL_SANRA_FACTORY: "Original SANRA factory photograph",
  VERIFIED_SANRA_PROJECT: "Verified SANRA project photograph",
  ORIGINAL_PRODUCT_PHOTO: "Original product photograph",
};

export interface MediaAssetRecord {
  id: string;
  slot_key: string;
  title: string;
  media_type: MediaType;
  asset_url: string;
  mobile_asset_url: string | null;
  poster_url: string | null;
  previous_asset_url: string | null;
  previous_mobile_asset_url: string | null;
  previous_poster_url: string | null;
  previous_provenance: string | null;
  alt_text: string;
  caption: string | null;
  focal_point: string;
  section_target: string;
  service_slug: string | null;
  project_id: string | null;
  replacement_status: MediaReplacementStatus;
  provenance_type: MediaProvenanceType;
  source_url: string | null;
  creator_name: string | null;
  license_type: string | null;
  acquired_at: string | null;
  replaced_at: string | null;
  published: boolean;
  sort_order: number;
}

export const REPLACEMENT_STATUS_LABELS: Record<MediaReplacementStatus, string> = {
  TEMPORARY_STOCK: "Temporary stock",
  AI_CONCEPT: "AI concept",
  ORIGINAL_COMPANY_MEDIA: "Original company media",
  VERIFIED_PROJECT_MEDIA: "Verified project media",
  REPLACEMENT_REQUIRED: "Replacement required",
};

function slot(
  partial: Pick<
    MediaAssetRecord,
    "slot_key" | "title" | "asset_url" | "alt_text" | "section_target" | "sort_order"
  > &
    Partial<MediaAssetRecord>
): Omit<MediaAssetRecord, "id"> {
  return {
    media_type: "IMAGE",
    mobile_asset_url: null,
    poster_url: null,
    previous_asset_url: null,
    previous_mobile_asset_url: null,
    previous_poster_url: null,
    previous_provenance: null,
    caption: null,
    focal_point: "center center",
    service_slug: null,
    project_id: null,
    replacement_status: "TEMPORARY_STOCK",
    provenance_type: "LICENSED_STOCK",
    source_url: null,
    creator_name: null,
    license_type: null,
    acquired_at: "2026-12-07",
    replaced_at: null,
    published: true,
    ...partial,
  };
}

export const DEFAULT_MEDIA_REGISTRY: Omit<MediaAssetRecord, "id">[] = [
  slot({
    slot_key: "hero-architectural-interior",
    title: "Homepage Hero (Architectural Interior)",
    asset_url: "/images/concepts/arch-interior-hero.webp",
    alt_text:
      "Architectural interior concept showcasing custom steel framing, natural wood, and stone surfaces",
    caption: "Illustrative architectural concept — replace with authentic SANRA installation photo",
    section_target: "HOMEPAGE_HERO",
    service_slug: "architectural-interior-metalwork",
    source_url:
      "https://commons.wikimedia.org/wiki/File:California_Mid-Century_Modern_Home_with_open-beam_ceiling_1960.jpg",
    creator_name: "GeorgeLouis",
    license_type: "CC BY-SA 3.0",
    sort_order: 1,
  }),
  slot({
    slot_key: "homepage-service-metalwork",
    title: "Homepage Service Card 01 — Architectural Metalwork",
    asset_url: "/images/concepts/architectural-steel-glass-partition.webp",
    alt_text: "Illustrative architectural steel and glass partition framing",
    section_target: "HOMEPAGE_SERVICES",
    service_slug: "architectural-interior-metalwork",
    sort_order: 2,
  }),
  slot({
    slot_key: "homepage-service-fabrication",
    title: "Homepage Service Card 02 — Custom Metal Fabrication",
    asset_url: "/images/concepts/fabrication-jig-assembly.webp",
    alt_text: "Representative steel frame fabrication jig and assembly",
    section_target: "HOMEPAGE_SERVICES",
    service_slug: "custom-metal-fabrication",
    provenance_type: "REPRESENTATIVE_FACTORY",
    sort_order: 3,
  }),
  slot({
    slot_key: "homepage-service-retail",
    title: "Homepage Service Card 03 — Retail Fixtures & Shelving",
    asset_url: "/images/concepts/custom-retail-metal-display-fixture.webp",
    alt_text: "Illustrative boutique retail display fixtures and garment racks",
    section_target: "HOMEPAGE_SERVICES",
    service_slug: "retail-display-fixtures",
    sort_order: 4,
  }),
  slot({
    slot_key: "homepage-service-commercial",
    title: "Homepage Service Card 04 — Commercial & OEM Furniture",
    asset_url: "/images/concepts/steel-wood-furniture.webp",
    alt_text: "Illustrative commercial steel and wood furniture concept",
    section_target: "HOMEPAGE_SERVICES",
    service_slug: "commercial-furniture-manufacturing",
    sort_order: 5,
  }),
  slot({
    slot_key: "app-metal-room-divider",
    title: "Architectural Application — Decorative Metal Divider",
    asset_url: "/images/concepts/metal-room-divider.webp",
    alt_text: "Illustrative architectural metal screen and room divider",
    section_target: "ARCHITECTURAL_APPLICATIONS",
    service_slug: "decorative-metal-partitions",
    sort_order: 6,
  }),
  slot({
    slot_key: "app-staircase-metalwork",
    title: "Architectural Application — Staircase & Balustrades",
    asset_url: "/images/concepts/staircase-metalwork.webp",
    alt_text: "Illustrative architectural steel staircase metalwork",
    section_target: "ARCHITECTURAL_APPLICATIONS",
    service_slug: "architectural-interior-metalwork",
    sort_order: 7,
  }),
  slot({
    slot_key: "app-console-counter",
    title: "Architectural Application — Reception & Console Frames",
    asset_url: "/images/concepts/console-counter-frame.webp",
    alt_text: "Illustrative hotel reception console and counter structure",
    section_target: "ARCHITECTURAL_APPLICATIONS",
    service_slug: "custom-console-and-counter-frames",
    sort_order: 8,
  }),
  slot({
    slot_key: "concept-hospitality-interior",
    title: "Concept Gallery — Hospitality Dining Interior",
    asset_url: "/images/concepts/hospitality-interior.webp",
    alt_text: "Illustrative contemporary hospitality dining room interior",
    section_target: "CONCEPT_GALLERY",
    service_slug: "commercial-furniture-manufacturing",
    sort_order: 9,
  }),
  slot({
    slot_key: "concept-retail-shelving",
    title: "Concept Gallery — Open-Frame Metal Shelving",
    asset_url: "/images/concepts/retail-shelving-system.webp",
    alt_text: "Illustrative metal shelving assembly and display frame",
    section_target: "CONCEPT_GALLERY",
    service_slug: "metal-shelving-and-display-frames",
    sort_order: 10,
  }),
  slot({
    slot_key: "architects-drawings",
    title: "Architects Page — Drawings & BOQ Collaboration",
    asset_url: "/images/concepts/architectural-drawings.webp",
    alt_text: "Illustrative architectural drawings and elevation documentation",
    section_target: "ARCHITECTS_PAGE",
    service_slug: "metal-components-for-interior-projects",
    sort_order: 11,
  }),
  slot({
    slot_key: "manufacturing-pipe-cutting",
    title: "Manufacturing Page — Steel Pipe Cutting",
    asset_url: "/images/concepts/steel-pipe-cutting.webp",
    alt_text: "Representative steel pipe cutting process — not a SANRA workshop photograph",
    section_target: "MANUFACTURING_PAGE",
    provenance_type: "REPRESENTATIVE_FACTORY",
    sort_order: 12,
  }),
  slot({
    slot_key: "manufacturing-tig-welding",
    title: "Manufacturing Page — TIG Welding",
    asset_url: "/images/concepts/metal-fabrication-welding-process.webp",
    alt_text: "Representative TIG welding process — not a SANRA workshop photograph",
    section_target: "MANUFACTURING_PAGE",
    provenance_type: "REPRESENTATIVE_FACTORY",
    sort_order: 13,
  }),
  slot({
    slot_key: "manufacturing-mig-welding",
    title: "Manufacturing Page — MIG & Arc Welding",
    asset_url: "/images/concepts/mig-welding.webp",
    alt_text: "Representative steel welding process — not a SANRA workshop photograph",
    section_target: "MANUFACTURING_PAGE",
    provenance_type: "REPRESENTATIVE_FACTORY",
    sort_order: 14,
  }),
  slot({
    slot_key: "manufacturing-polishing",
    title: "Manufacturing Page — Stainless Steel Polishing",
    asset_url: "/images/concepts/stainless-steel-polishing.webp",
    alt_text: "Representative metal finishing and polishing — not a SANRA workshop photograph",
    section_target: "MANUFACTURING_PAGE",
    provenance_type: "REPRESENTATIVE_FACTORY",
    sort_order: 15,
  }),
  slot({
    slot_key: "materials-brushed-ss",
    title: "Materials Page — Brushed Stainless Steel",
    asset_url: "/images/concepts/brushed-stainless-steel-finish.webp",
    alt_text: "Brushed stainless steel surface texture",
    section_target: "MATERIALS_PAGE",
    service_slug: "stainless-steel-fabrication",
    sort_order: 16,
  }),
  slot({
    slot_key: "about-hero-visual",
    title: "About Page — Editorial Visual",
    asset_url: "/images/concepts/arch-interior-hero.webp",
    alt_text: "Illustrative architectural interior metalwork concept",
    section_target: "ABOUT_PAGE",
    sort_order: 17,
  }),
  slot({
    slot_key: "industries-default-visual",
    title: "Industry Pages — Featured Commercial Visual",
    asset_url: "/images/concepts/hospitality-interior.webp",
    alt_text: "Illustrative commercial interior furniture and metalwork",
    section_target: "INDUSTRY_PAGES",
    sort_order: 18,
  }),
  slot({
    slot_key: "knowledge-default-cover",
    title: "Knowledge Centre — Default Article Cover",
    asset_url: "/images/concepts/architectural-drawings.webp",
    alt_text: "Illustrative architectural specification and fabrication guide cover",
    section_target: "KNOWLEDGE_CENTRE",
    sort_order: 19,
  }),
  slot({
    slot_key: "social-og-default",
    title: "Default Social Sharing Image (OG / Twitter)",
    asset_url: "/og-default.png",
    alt_text: "SANRA LIVING — Architectural Metalwork, Custom Steel Fabrication & Commercial Furniture",
    section_target: "SOCIAL_OG",
    replacement_status: "ORIGINAL_COMPANY_MEDIA",
    provenance_type: "ORIGINAL_SANRA_FACTORY",
    sort_order: 20,
  }),
  slot({
    slot_key: "manufacturing-process-video",
    title: "Fabrication Process Video (Optional)",
    media_type: "VIDEO",
    asset_url: "",
    poster_url: "/images/concepts/fabrication-jig-assembly.webp",
    alt_text: "Short fabrication process video slot",
    caption: "Upload MP4/WebM clip + lightweight poster image and set Published to enable click-to-play video",
    section_target: "MANUFACTURING_PAGE",
    replacement_status: "REPLACEMENT_REQUIRED",
    provenance_type: "REPRESENTATIVE_FACTORY",
    published: false,
    sort_order: 21,
  }),
];

function normalizeRecord(raw: Record<string, unknown>, idx: number): MediaAssetRecord {
  const provenanceRaw = String(raw.provenance_type ?? "LICENSED_STOCK");
  const provenance_type = (
    provenanceRaw in PROVENANCE_LABELS ? provenanceRaw : "LICENSED_STOCK"
  ) as MediaProvenanceType;

  return {
    id: String(raw.id ?? `default-${idx + 1}`),
    slot_key: String(raw.slot_key ?? ""),
    title: String(raw.title ?? ""),
    media_type: raw.media_type === "VIDEO" ? "VIDEO" : "IMAGE",
    asset_url: String(raw.asset_url ?? ""),
    mobile_asset_url: (raw.mobile_asset_url as string | null) ?? null,
    poster_url: (raw.poster_url as string | null) ?? null,
    previous_asset_url: (raw.previous_asset_url as string | null) ?? null,
    previous_mobile_asset_url: (raw.previous_mobile_asset_url as string | null) ?? null,
    previous_poster_url: (raw.previous_poster_url as string | null) ?? null,
    previous_provenance: (raw.previous_provenance as string | null) ?? null,
    alt_text: String(raw.alt_text ?? ""),
    caption: (raw.caption as string | null) ?? null,
    focal_point: String(raw.focal_point ?? "center center"),
    section_target: String(raw.section_target ?? "GENERAL"),
    service_slug: (raw.service_slug as string | null) ?? null,
    project_id: (raw.project_id as string | null) ?? null,
    replacement_status: (raw.replacement_status as MediaReplacementStatus) ?? "TEMPORARY_STOCK",
    provenance_type,
    source_url: (raw.source_url as string | null) ?? null,
    creator_name: (raw.creator_name as string | null) ?? null,
    license_type: (raw.license_type as string | null) ?? null,
    acquired_at: (raw.acquired_at as string | null) ?? null,
    replaced_at: (raw.replaced_at as string | null) ?? null,
    published: Boolean(raw.published),
    sort_order: Number(raw.sort_order ?? idx),
  };
}

export async function listMediaRegistry(): Promise<MediaAssetRecord[]> {
  try {
    const { data, error } = await supabaseServer
      .from("media_assets")
      .select("*")
      .order("sort_order", { ascending: true })
      .order("created_at", { ascending: true });

    if (!error && data && data.length > 0) {
      const dbMap = new Map(
        (data as Record<string, unknown>[]).map((row, idx) => {
          const norm = normalizeRecord(row, idx);
          return [norm.slot_key, norm];
        })
      );
      // Merge with DEFAULT_MEDIA_REGISTRY so newly added slots always appear
      const merged: MediaAssetRecord[] = [];
      for (let i = 0; i < DEFAULT_MEDIA_REGISTRY.length; i++) {
        const def = DEFAULT_MEDIA_REGISTRY[i];
        const existing = dbMap.get(def.slot_key);
        if (existing) {
          merged.push(existing);
          dbMap.delete(def.slot_key);
        } else {
          merged.push({ ...def, id: `default-${i + 1}` });
        }
      }
      for (const extra of dbMap.values()) merged.push(extra);
      return merged;
    }
  } catch {
    // Graceful fallback before migration or when empty
  }

  return DEFAULT_MEDIA_REGISTRY.map((item, idx) => ({
    ...item,
    id: `default-${idx + 1}`,
  }));
}

export const getCachedWebsiteVisualsMap = unstable_cache(
  async (): Promise<Record<string, MediaAssetRecord>> => {
    const all = await listMediaRegistry();
    const map: Record<string, MediaAssetRecord> = {};
    for (const item of all) {
      if (item.published) map[item.slot_key] = item;
    }
    return map;
  },
  ["sanra-website-visuals-map"],
  { revalidate: 300, tags: ["sanra-website-visuals"] }
);

export function resolveVisualSlot(
  visualsMap: Record<string, MediaAssetRecord>,
  slotKey: string,
  fallbackUrl: string,
  fallbackAlt: string
) {
  const rec = visualsMap[slotKey];
  if (!rec || !rec.asset_url) {
    return {
      desktopUrl: fallbackUrl,
      mobileUrl: fallbackUrl,
      alt: fallbackAlt,
      caption: null as string | null,
      focalPoint: "center center",
      isIllustrative: true,
    };
  }
  const isOriginal =
    rec.provenance_type === "ORIGINAL_SANRA_FACTORY" ||
    rec.provenance_type === "VERIFIED_SANRA_PROJECT" ||
    rec.provenance_type === "ORIGINAL_PRODUCT_PHOTO";
  return {
    desktopUrl: rec.asset_url,
    mobileUrl: rec.mobile_asset_url || rec.asset_url,
    alt: rec.alt_text || fallbackAlt,
    caption: rec.caption,
    focalPoint: rec.focal_point || "center center",
    isIllustrative: !isOriginal,
  };
}
