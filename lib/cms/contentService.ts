import "server-only";

import { supabaseServer } from "@/lib/supabase/server";

export type CmsSectionKind =
  | "HOMEPAGE"
  | "SERVICE"
  | "PAGE"
  | "DESIGN_CONCEPT"
  | "MATERIAL_FINISH"
  | "FAQ"
  | "COMPANY_PROFILE"
  | "WEBSITE_SETTINGS";

export interface CmsSectionRow {
  id: string;
  section_kind: CmsSectionKind;
  section_key: string;
  title: string;
  status: "DRAFT" | "PUBLISHED";
  sort_order: number;
  draft_json: Record<string, unknown>;
  published_json: Record<string, unknown> | null;
  seo_title: string | null;
  meta_description: string | null;
  og_image_url: string | null;
  updated_by: string | null;
  updated_at: string;
}

export interface KnowledgeArticleRow {
  id: string;
  slug: string;
  title: string;
  category: string;
  excerpt: string | null;
  body_markdown: string;
  cover_image_url: string | null;
  media_provenance: string;
  author_name: string | null;
  reviewer_name: string | null;
  sources_text: string | null;
  status: "DRAFT" | "PUBLISHED" | "ARCHIVED";
  seo_title: string | null;
  meta_description: string | null;
  og_image_url: string | null;
  published_at: string | null;
  updated_at: string;
}

export const DEFAULT_CMS_SECTIONS: Array<
  Omit<CmsSectionRow, "id" | "updated_by" | "updated_at">
> = [
  {
    section_kind: "HOMEPAGE",
    section_key: "homepage-hero",
    title: "Homepage Hero & Primary CTA",
    status: "PUBLISHED",
    sort_order: 1,
    draft_json: {
      eyebrow: "ARCHITECTURAL METALWORK & CUSTOM FABRICATION",
      headline: "Your Vision. Our Fabrication.",
      subtitle:
        "Custom steel fabrication, architectural metalwork and commercial furniture manufacturing for architects, interior designers and project contractors.",
      primaryCtaText: "Discuss Your Project",
      secondaryCtaText: "Explore Our Work",
      heroImage: "/images/concepts/arch-interior-hero.webp",
      heroVideoUrl: "",
    },
    published_json: {
      eyebrow: "ARCHITECTURAL METALWORK & CUSTOM FABRICATION",
      headline: "Your Vision. Our Fabrication.",
      subtitle:
        "Custom steel fabrication, architectural metalwork and commercial furniture manufacturing for architects, interior designers and project contractors.",
      primaryCtaText: "Discuss Your Project",
      secondaryCtaText: "Explore Our Work",
      heroImage: "/images/concepts/arch-interior-hero.webp",
      heroVideoUrl: "",
    },
    seo_title:
      "SANRA LIVING | Architectural Metalwork, Custom Steel Fabrication & Commercial Furniture | Coimbatore",
    meta_description:
      "Architectural metalwork, custom steel fabrication and commercial furniture manufacturing by Indian Make Steel Industries at K-6 SIDCO Industrial Estate, Coimbatore.",
    og_image_url: "/og-default.png",
  },
  {
    section_kind: "COMPANY_PROFILE",
    section_key: "company-profile",
    title: "Company Information & Profile Document",
    status: "PUBLISHED",
    sort_order: 2,
    draft_json: {
      brandName: "SANRA LIVING",
      manufacturerName: "Indian Make Steel Industries",
      address: "K-6, SIDCO Industrial Estate, Kurichi, Coimbatore, Tamil Nadu 641021, India.",
      profilePdfUrl: "/documents/sanra-company-profile.pdf",
      workingHours: "Monday to Saturday, 9:00 AM – 7:00 PM IST",
    },
    published_json: {
      brandName: "SANRA LIVING",
      manufacturerName: "Indian Make Steel Industries",
      address: "K-6, SIDCO Industrial Estate, Kurichi, Coimbatore, Tamil Nadu 641021, India.",
      profilePdfUrl: "/documents/sanra-company-profile.pdf",
      workingHours: "Monday to Saturday, 9:00 AM – 7:00 PM IST",
    },
    seo_title: null,
    meta_description: null,
    og_image_url: null,
  },
  {
    section_kind: "WEBSITE_SETTINGS",
    section_key: "website-settings",
    title: "Global Website Settings & Default CTAs",
    status: "PUBLISHED",
    sort_order: 3,
    draft_json: {
      primaryNavCta: "Discuss Your Project",
      defaultOgImage: "/og-default.png",
      showConceptGallery: true,
      showFaqs: true,
    },
    published_json: {
      primaryNavCta: "Discuss Your Project",
      defaultOgImage: "/og-default.png",
      showConceptGallery: true,
      showFaqs: true,
    },
    seo_title: null,
    meta_description: null,
    og_image_url: "/og-default.png",
  },
];

export async function listCmsSections(): Promise<{
  rows: CmsSectionRow[];
  migrationMissing: boolean;
}> {
  try {
    const { data, error } = await supabaseServer
      .from("cms_sections")
      .select("*")
      .order("sort_order", { ascending: true })
      .order("created_at", { ascending: true });

    if (error) {
      return {
        rows: DEFAULT_CMS_SECTIONS.map((d, i) => ({
          ...d,
          id: `default-${i}`,
          updated_by: null,
          updated_at: new Date().toISOString(),
        })),
        migrationMissing: true,
      };
    }

    return {
      rows: (data ?? []) as CmsSectionRow[],
      migrationMissing: false,
    };
  } catch {
    return { rows: [], migrationMissing: true };
  }
}

export async function listPublishedKnowledgeArticles(): Promise<KnowledgeArticleRow[]> {
  try {
    const { data, error } = await supabaseServer
      .from("knowledge_articles")
      .select("*")
      .eq("status", "PUBLISHED")
      .order("published_at", { ascending: false, nullsFirst: false })
      .order("created_at", { ascending: false })
      .limit(30);

    if (error || !data) return [];
    return data as KnowledgeArticleRow[];
  } catch {
    return [];
  }
}
