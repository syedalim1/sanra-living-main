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
