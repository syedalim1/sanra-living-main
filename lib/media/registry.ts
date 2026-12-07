import "server-only";

import { supabaseServer } from "@/lib/supabase/server";

export type MediaType = "IMAGE" | "VIDEO";

export type MediaReplacementStatus =
  | "TEMPORARY_STOCK"
  | "AI_CONCEPT"
  | "ORIGINAL_COMPANY_MEDIA"
  | "VERIFIED_PROJECT_MEDIA"
  | "REPLACEMENT_REQUIRED";

export interface MediaAssetRecord {
  id: string;
  slot_key: string;
  title: string;
  media_type: MediaType;
  asset_url: string;
  poster_url: string | null;
  alt_text: string;
  caption: string | null;
  focal_point: string;
  section_target: string;
  service_slug: string | null;
  project_id: string | null;
  replacement_status: MediaReplacementStatus;
  source_url: string | null;
  creator_name: string | null;
  license_type: string | null;
  acquired_at: string | null;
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

export const DEFAULT_MEDIA_REGISTRY: Omit<MediaAssetRecord, "id">[] = [
  {
    slot_key: "hero-primary-frame",
    title: "SANRA Welded Pedestal Frame",
    media_type: "IMAGE",
    asset_url: "/images/sanra-pedestal-frame.webp",
    poster_url: null,
    alt_text:
      "Welded mild steel architectural pedestal frame fabricated by Indian Make Steel Industries in SIDCO Coimbatore",
    caption: "Actual SANRA LIVING welded mild steel frame",
    focal_point: "center center",
    section_target: "HOMEPAGE_HERO",
    service_slug: "custom-table-bases-and-furniture-frames",
    project_id: null,
    replacement_status: "ORIGINAL_COMPANY_MEDIA",
    source_url: null,
    creator_name: "Indian Make Steel Industries",
    license_type: "Proprietary Company Media",
    acquired_at: "2026-12-01",
    published: true,
    sort_order: 1,
  },
  {
    slot_key: "hero-granite-dining",
    title: "SANRA Granite & Stainless Steel Dining Set",
    media_type: "IMAGE",
    asset_url: "/images/sanra-granite-dining-set.webp",
    poster_url: null,
    alt_text:
      "Six-seater stainless steel and granite top dining set manufactured by SANRA LIVING",
    caption: "Actual SANRA LIVING stainless steel and granite dining set",
    focal_point: "center 45%",
    section_target: "HOMEPAGE_COLLECTIONS",
    service_slug: "commercial-furniture-manufacturing",
    project_id: null,
    replacement_status: "ORIGINAL_COMPANY_MEDIA",
    source_url: null,
    creator_name: "Indian Make Steel Industries",
    license_type: "Proprietary Company Media",
    acquired_at: "2026-12-01",
    published: true,
    sort_order: 2,
  },
  {
    slot_key: "concept-metal-partition",
    title: "Decorative Steel Partition Placeholder",
    media_type: "IMAGE",
    asset_url: "/images/placeholder-ss.svg",
    poster_url: null,
    alt_text:
      "Illustrative placeholder for custom decorative steel partition fabrication",
    caption: "Local illustrative placeholder — replace with authentic or licensed imagery via Admin > Media",
    focal_point: "center center",
    section_target: "CONCEPT_GALLERY",
    service_slug: "decorative-metal-partitions",
    project_id: null,
    replacement_status: "REPLACEMENT_REQUIRED",
    source_url: null,
    creator_name: "SANRA Local Placeholder",
    license_type: "Internal Placeholder",
    acquired_at: "2026-12-07",
    published: true,
    sort_order: 3,
  },
  {
    slot_key: "concept-retail-fixtures",
    title: "Retail Display Fixtures Placeholder",
    media_type: "IMAGE",
    asset_url: "/images/cat-boutique-racks.svg",
    poster_url: null,
    alt_text:
      "Illustrative placeholder for custom steel retail display fixtures and boutique racks",
    caption: "Local illustrative placeholder — replace with authentic or licensed imagery via Admin > Media",
    focal_point: "center center",
    section_target: "CONCEPT_GALLERY",
    service_slug: "retail-display-fixtures",
    project_id: null,
    replacement_status: "REPLACEMENT_REQUIRED",
    source_url: null,
    creator_name: "SANRA Local Placeholder",
    license_type: "Internal Placeholder",
    acquired_at: "2026-12-07",
    published: true,
    sort_order: 4,
  },
  {
    slot_key: "manufacturing-workshop-overview",
    title: "Factory Workshop Overview",
    media_type: "IMAGE",
    asset_url: "/images/sanra-pedestal-frame.webp",
    poster_url: null,
    alt_text:
      "Representative steel frame fabrication image — not an actual factory floor photograph",
    caption: "Representative visual — upload authentic workshop photo to public/images/factory/workshop-overview.webp or update here",
    focal_point: "center center",
    section_target: "MANUFACTURING_PROCESS",
    service_slug: "custom-metal-fabrication",
    project_id: null,
    replacement_status: "REPLACEMENT_REQUIRED",
    source_url: null,
    creator_name: "Indian Make Steel Industries",
    license_type: "Proprietary Representative Visual",
    acquired_at: "2026-12-07",
    published: true,
    sort_order: 5,
  },
  {
    slot_key: "manufacturing-process-video",
    title: "Factory Fabrication Process Video Slot",
    media_type: "VIDEO",
    asset_url: "",
    poster_url: "/images/sanra-pedestal-frame.webp",
    alt_text: "Factory fabrication process video placeholder",
    caption: "Optional video slot — upload an MP4/WebM clip and set published=true when ready",
    focal_point: "center center",
    section_target: "MANUFACTURING_PROCESS",
    service_slug: null,
    project_id: null,
    replacement_status: "REPLACEMENT_REQUIRED",
    source_url: null,
    creator_name: null,
    license_type: null,
    acquired_at: "2026-12-07",
    published: false,
    sort_order: 6,
  },
];

export async function listMediaRegistry(): Promise<MediaAssetRecord[]> {
  try {
    const { data, error } = await supabaseServer
      .from("media_assets")
      .select("*")
      .order("sort_order", { ascending: true })
      .order("created_at", { ascending: true });

    if (!error && data && data.length > 0) {
      return data as MediaAssetRecord[];
    }
  } catch {
    // Graceful fallback before migration or when empty
  }

  return DEFAULT_MEDIA_REGISTRY.map((item, idx) => ({
    ...item,
    id: `default-${idx + 1}`,
  }));
}

export async function getMediaAssetBySlot(
  slotKey: string
): Promise<MediaAssetRecord | null> {
  const all = await listMediaRegistry();
  return all.find((item) => item.slot_key === slotKey && item.published) ?? null;
}
