import "server-only";

import { supabaseServer } from "@/lib/supabase/server";
import { mediaKeyFromUrl, projectIdFromMediaKey } from "./paths";

export type ProjectStatus = "DRAFT" | "PUBLISHED" | "ARCHIVED";
export type ProjectVerificationStatus = "PENDING" | "VERIFIED";

export interface SupplyProject {
  id: string;
  slug: string;
  title: string;
  product_type: string;
  project_category: string;
  quantity: number;
  location: string;
  delivery_date: string | null;
  delivery_details: string | null;
  photo_urls: string[];
  cover_image_url: string | null;
  video_urls: string[];
  status: ProjectStatus;
  featured: boolean;
  client_name: string | null;
  client_authorized: boolean;
  client_requirements: string | null;
  scope_of_work: string | null;
  materials: string | null;
  fabrication_process: string | null;
  finish_specifications: string | null;
  media_provenance: string | null;
  verification_status: ProjectVerificationStatus;
  seo_title: string | null;
  seo_description: string | null;
}

export const PROJECT_FIELDS =
  "id, title, product_type, quantity, location, delivery_date, delivery_details, photo_urls";

export const EXTENDED_PROJECT_FIELDS =
  "id, slug, title, product_type, project_category, quantity, location, delivery_date, delivery_details, photo_urls, cover_image_url, video_urls, status, featured, client_name, client_authorized, client_requirements, scope_of_work, materials, fabrication_process, finish_specifications, media_provenance, verification_status, seo_title, seo_description, published";

export function deriveProjectSlug(title: string, id: string): string {
  const base = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 64);
  return `${base || "project"}-${id.slice(0, 6)}`;
}

function normalizeProjectRow(row: Record<string, unknown>): SupplyProject | null {
  const id = String(row.id ?? "");
  const title = String(row.title ?? "");
  if (!id || !title) return null;

  const rawPhotos = Array.isArray(row.photo_urls) ? (row.photo_urls as string[]) : [];
  const photo_urls = rawPhotos.filter(
    (url) => projectIdFromMediaKey(mediaKeyFromUrl(url) ?? "") === id
  );
  if (!photo_urls.length) return null;

  const rawVideos = Array.isArray(row.video_urls)
    ? (row.video_urls as string[]).filter((u) => typeof u === "string" && u.trim().length > 0)
    : [];

  const statusRaw = String(row.status ?? (row.published ? "PUBLISHED" : "DRAFT")).toUpperCase();
  const status: ProjectStatus =
    statusRaw === "ARCHIVED" ? "ARCHIVED" : statusRaw === "PUBLISHED" ? "PUBLISHED" : "DRAFT";

  const verificationRaw = String(
    row.verification_status ?? (row.published ? "VERIFIED" : "PENDING")
  ).toUpperCase();
  const verification_status: ProjectVerificationStatus =
    verificationRaw === "VERIFIED" ? "VERIFIED" : "PENDING";

  const cover =
    typeof row.cover_image_url === "string" && photo_urls.includes(row.cover_image_url)
      ? row.cover_image_url
      : photo_urls[0] ?? null;

  return {
    id,
    slug:
      typeof row.slug === "string" && row.slug.trim().length > 0
        ? row.slug.trim()
        : deriveProjectSlug(title, id),
    title,
    product_type: String(row.product_type ?? "Custom fabrication"),
    project_category:
      typeof row.project_category === "string" && row.project_category.trim().length > 0
        ? row.project_category.trim()
        : String(row.product_type ?? "Custom furniture"),
    quantity: Number(row.quantity ?? 0),
    location: String(row.location ?? "Coimbatore"),
    delivery_date: typeof row.delivery_date === "string" ? row.delivery_date : null,
    delivery_details: typeof row.delivery_details === "string" ? row.delivery_details : null,
    photo_urls,
    cover_image_url: cover,
    video_urls: rawVideos,
    status,
    featured: Boolean(row.featured),
    client_name: typeof row.client_name === "string" ? row.client_name : null,
    client_authorized: Boolean(row.client_authorized),
    client_requirements:
      typeof row.client_requirements === "string" ? row.client_requirements : null,
    scope_of_work: typeof row.scope_of_work === "string" ? row.scope_of_work : null,
    materials: typeof row.materials === "string" ? row.materials : null,
    fabrication_process:
      typeof row.fabrication_process === "string" ? row.fabrication_process : null,
    finish_specifications:
      typeof row.finish_specifications === "string" ? row.finish_specifications : null,
    media_provenance:
      typeof row.media_provenance === "string"
        ? row.media_provenance
        : "SANRA_FACTORY_VERIFIED",
    verification_status,
    seo_title: typeof row.seo_title === "string" ? row.seo_title : null,
    seo_description: typeof row.seo_description === "string" ? row.seo_description : null,
  };
}

export async function listPublishedProjects(): Promise<SupplyProject[]> {
  try {
    const ext = await supabaseServer
      .from("supply_projects")
      .select(EXTENDED_PROJECT_FIELDS)
      .eq("published", true)
      .neq("status", "ARCHIVED")
      .order("featured", { ascending: false })
      .order("delivery_date", { ascending: false, nullsFirst: false })
      .order("created_at", { ascending: false })
      .limit(36);

    if (!ext.error && ext.data) {
      return (ext.data as Record<string, unknown>[])
        .map(normalizeProjectRow)
        .filter((p): p is SupplyProject => Boolean(p));
    }

    // Graceful fallback if extended portfolio migration has not been applied yet
    const legacy = await supabaseServer
      .from("supply_projects")
      .select(PROJECT_FIELDS)
      .eq("published", true)
      .order("delivery_date", { ascending: false, nullsFirst: false })
      .order("created_at", { ascending: false })
      .limit(24);

    return ((legacy.data ?? []) as Record<string, unknown>[])
      .map(normalizeProjectRow)
      .filter((p): p is SupplyProject => Boolean(p));
  } catch {
    return [];
  }
}

export async function getPublishedProjectBySlug(
  slug: string
): Promise<SupplyProject | null> {
  const all = await listPublishedProjects();
  return all.find((p) => p.slug === slug || p.id === slug) ?? null;
}
