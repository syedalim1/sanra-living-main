import "server-only";
import type { MetadataRoute } from "next";
import { unstable_cache } from "next/cache";
import { supabaseServer } from "@/lib/supabase/server";
import { SITE_URL, absoluteUrl, productUrl } from "@/lib/site";
import { publicImageUrl } from "@/lib/media/paths";
import { SEO_CATEGORIES } from "@/lib/seo/categories";
import { INDUSTRY_PAGES } from "@/lib/seo/industries";
import { ALL_SERVICES } from "@/lib/services";
import { listPublishedProjects } from "@/lib/media/projects";
import { listPublishedKnowledgeArticles } from "@/lib/cms/contentService";

const STATIC_CONTENT_LAST_MODIFIED = new Date("2026-12-06T00:00:00.000Z");

async function fetchAllSitemapRows<T>(
  queryPage: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: { message: string } | null }>
): Promise<{ data: T[]; error: { message: string } | null }> {
  const pageSize = 1000;
  const all: T[] = [];
  for (let from = 0; ; from += pageSize) {
    const { data, error } = await queryPage(from, from + pageSize - 1);
    if (error) return { data: [], error };
    const rows = data ?? [];
    all.push(...rows);
    if (rows.length < pageSize) return { data: all, error: null };
  }
}

const getCachedSitemapPayload = unstable_cache(
  async () => {
    const [productsRes, setsRes, pvRes] = await Promise.all([
      fetchAllSitemapRows((from, to) =>
        supabaseServer
          .from("products")
          .select("id, sku, product_type, name, category, material_tags, main_image_url, created_at")
          .eq("is_active", true)
          .order("sort_order")
          .range(from, to)
      ),
      supabaseServer
        .from("product_sets")
        .select("sku, created_at")
        .eq("is_active", true)
        .order("sort_order"),
      fetchAllSitemapRows((from, to) =>
        supabaseServer
          .from("product_variants")
          .select("product_id, frame_material")
          .eq("is_active", true)
          .eq("status", "PUBLISHED")
          .range(from, to)
      ),
    ]);

    const { data: products, error: prodErr } = productsRes;
    const { data: sets, error: setsErr } = setsRes;
    const { data: pvRows, error: pvErr } = pvRes;

    if (prodErr || setsErr || pvErr) {
      console.error("[sitemap] Supabase query failed", {
        prodErr: prodErr?.message,
        setsErr: setsErr?.message,
        pvErr: pvErr?.message,
      });
      throw new Error("Sitemap database query failed");
    }

    const safeProducts = products ?? [];
    const matsByProd = new Map<string, Set<string>>();
    for (const v of pvRows ?? []) {
      const pid = v.product_id as string;
      if (!matsByProd.has(pid)) matsByProd.set(pid, new Set());
      matsByProd.get(pid)!.add(v.frame_material as string);
    }

    const nonEmptyCategorySlugs = SEO_CATEGORIES.filter((cat) =>
      safeProducts.some((p) => {
        if (!cat.productTypes.includes(p.product_type as string)) return false;
        const tags = Array.isArray(p.material_tags)
          ? (p.material_tags as string[]).map((t) => t.toUpperCase())
          : [];
        const mats = matsByProd.get(p.id as string);
        if (cat.requiredMaterial) {
          if (!mats?.has(cat.requiredMaterial) && !tags.includes(cat.requiredMaterial)) {
            return false;
          }
        }
        if (cat.requiredKeyword) {
          const hay = `${p.name} ${p.category} ${tags.join(" ")}`.toLowerCase();
          if (!hay.includes(cat.requiredKeyword.toLowerCase())) return false;
        }
        return true;
      })
    ).map((cat) => cat.slug);

    // Strip heavy variant & unused fields before storing in Next.js unstable_cache (2 MB limit)
    return {
      products: safeProducts.map((p) => ({
        sku: p.sku as string,
        main_image_url: (p.main_image_url as string | null) ?? null,
        created_at: (p.created_at as string | null) ?? null,
      })),
      sets: (sets ?? []).map((s) => ({
        sku: s.sku as string,
        created_at: (s.created_at as string | null) ?? null,
      })),
      nonEmptyCategorySlugs,
    };
  },
  ["sanra-sitemap-data-v2"],
  {
    revalidate: 300,
    tags: ["sanra-sitemap", "sanra-public-catalog", "sanra-public-sets"],
  }
);

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const industryEntries: MetadataRoute.Sitemap = INDUSTRY_PAGES.filter(
    (ind) => ind.published
  ).map((ind) => ({
    url: `${SITE_URL}/industries/${ind.slug}`,
    lastModified: STATIC_CONTENT_LAST_MODIFIED,
    changeFrequency: "monthly",
    priority: 0.8,
  }));

  const serviceEntries: MetadataRoute.Sitemap = [
    {
      url: `${SITE_URL}/services`,
      lastModified: STATIC_CONTENT_LAST_MODIFIED,
      changeFrequency: "monthly",
      priority: 0.85,
    },
    {
      url: `${SITE_URL}/architects-interior-designers`,
      lastModified: STATIC_CONTENT_LAST_MODIFIED,
      changeFrequency: "monthly",
      priority: 0.85,
    },
    ...ALL_SERVICES.map((svc) => ({
      url: `${SITE_URL}/services/${svc.slug}`,
      lastModified: STATIC_CONTENT_LAST_MODIFIED,
      changeFrequency: "monthly" as const,
      priority: svc.tier === "core" ? 0.85 : 0.75,
    })),
  ];

  try {
    const { products, sets, nonEmptyCategorySlugs } = await getCachedSitemapPayload();

    let latestCatalogMod = STATIC_CONTENT_LAST_MODIFIED;
    for (const p of products) {
      if (p.created_at) {
        const d = new Date(p.created_at);
        if (d > latestCatalogMod) latestCatalogMod = d;
      }
    }

    const base: MetadataRoute.Sitemap = [
      { url: `${SITE_URL}/`, lastModified: latestCatalogMod, changeFrequency: "weekly", priority: 1 },
      { url: `${SITE_URL}/products`, lastModified: latestCatalogMod, changeFrequency: "weekly", priority: 0.9 },
      { url: `${SITE_URL}/sets`, lastModified: latestCatalogMod, changeFrequency: "weekly", priority: 0.9 },
      { url: `${SITE_URL}/projects`, lastModified: STATIC_CONTENT_LAST_MODIFIED, changeFrequency: "monthly", priority: 0.7 },
      { url: `${SITE_URL}/b2b`, lastModified: STATIC_CONTENT_LAST_MODIFIED, changeFrequency: "monthly", priority: 0.7 },
      { url: `${SITE_URL}/about`, lastModified: STATIC_CONTENT_LAST_MODIFIED, changeFrequency: "monthly", priority: 0.7 },
      { url: `${SITE_URL}/manufacturing`, lastModified: STATIC_CONTENT_LAST_MODIFIED, changeFrequency: "monthly", priority: 0.75 },
      { url: `${SITE_URL}/materials-and-finishes`, lastModified: STATIC_CONTENT_LAST_MODIFIED, changeFrequency: "monthly", priority: 0.75 },
      { url: `${SITE_URL}/request-project-quote`, lastModified: STATIC_CONTENT_LAST_MODIFIED, changeFrequency: "monthly", priority: 0.85 },
      { url: `${SITE_URL}/knowledge`, lastModified: STATIC_CONTENT_LAST_MODIFIED, changeFrequency: "weekly", priority: 0.7 },
      { url: `${SITE_URL}/contact`, lastModified: STATIC_CONTENT_LAST_MODIFIED, changeFrequency: "monthly", priority: 0.6 },
    ];

    const nonEmptyCategorySet = new Set(nonEmptyCategorySlugs);
    const nonEmptyCategories: MetadataRoute.Sitemap = SEO_CATEGORIES.filter((cat) =>
      nonEmptyCategorySet.has(cat.slug)
    ).map((cat) => ({
      url: `${SITE_URL}/collections/${cat.slug}`,
      lastModified: latestCatalogMod,
      changeFrequency: "weekly",
      priority: 0.85,
    }));

    const productEntries: MetadataRoute.Sitemap = products.map((product) => {
      const img = publicImageUrl(product.main_image_url);
      return {
        url: productUrl(product.sku),
        lastModified: product.created_at
          ? new Date(product.created_at)
          : STATIC_CONTENT_LAST_MODIFIED,
        changeFrequency: "weekly",
        priority: 0.8,
        ...(img ? { images: [absoluteUrl(img)] } : {}),
      };
    });

    const setEntries: MetadataRoute.Sitemap = sets.map((set) => ({
      url: `${SITE_URL}/sets/${encodeURIComponent(set.sku)}`,
      lastModified: set.created_at
        ? new Date(set.created_at)
        : STATIC_CONTENT_LAST_MODIFIED,
      changeFrequency: "weekly",
      priority: 0.8,
    }));

    const publishedProjects = await listPublishedProjects().catch(() => []);
    const projectEntries: MetadataRoute.Sitemap = publishedProjects.map((proj) => ({
      url: `${SITE_URL}/projects/${encodeURIComponent(proj.slug)}`,
      lastModified: proj.delivery_date
        ? new Date(proj.delivery_date)
        : STATIC_CONTENT_LAST_MODIFIED,
      changeFrequency: "monthly",
      priority: 0.75,
    }));

    const publishedArticles = await listPublishedKnowledgeArticles().catch(() => []);
    const articleEntries: MetadataRoute.Sitemap = publishedArticles.map((art) => ({
      url: `${SITE_URL}/knowledge/${encodeURIComponent(art.slug)}`,
      lastModified: art.updated_at ? new Date(art.updated_at) : STATIC_CONTENT_LAST_MODIFIED,
      changeFrequency: "monthly",
      priority: 0.7,
    }));

    return [
      ...base,
      ...serviceEntries,
      ...nonEmptyCategories,
      ...industryEntries,
      ...productEntries,
      ...setEntries,
      ...projectEntries,
      ...articleEntries,
    ];
  } catch (err) {
    console.error("[sitemap] Returning fallback entries after error:", err);
    return [
      { url: `${SITE_URL}/`, lastModified: STATIC_CONTENT_LAST_MODIFIED, changeFrequency: "weekly", priority: 1 },
      { url: `${SITE_URL}/products`, lastModified: STATIC_CONTENT_LAST_MODIFIED, changeFrequency: "weekly", priority: 0.9 },
      { url: `${SITE_URL}/sets`, lastModified: STATIC_CONTENT_LAST_MODIFIED, changeFrequency: "weekly", priority: 0.9 },
      { url: `${SITE_URL}/projects`, lastModified: STATIC_CONTENT_LAST_MODIFIED, changeFrequency: "monthly", priority: 0.7 },
      { url: `${SITE_URL}/b2b`, lastModified: STATIC_CONTENT_LAST_MODIFIED, changeFrequency: "monthly", priority: 0.7 },
      { url: `${SITE_URL}/about`, lastModified: STATIC_CONTENT_LAST_MODIFIED, changeFrequency: "monthly", priority: 0.7 },
      { url: `${SITE_URL}/manufacturing`, lastModified: STATIC_CONTENT_LAST_MODIFIED, changeFrequency: "monthly", priority: 0.75 },
      { url: `${SITE_URL}/materials-and-finishes`, lastModified: STATIC_CONTENT_LAST_MODIFIED, changeFrequency: "monthly", priority: 0.75 },
      { url: `${SITE_URL}/request-project-quote`, lastModified: STATIC_CONTENT_LAST_MODIFIED, changeFrequency: "monthly", priority: 0.85 },
      { url: `${SITE_URL}/knowledge`, lastModified: STATIC_CONTENT_LAST_MODIFIED, changeFrequency: "weekly", priority: 0.7 },
      { url: `${SITE_URL}/contact`, lastModified: STATIC_CONTENT_LAST_MODIFIED, changeFrequency: "monthly", priority: 0.6 },
      ...serviceEntries,
      ...industryEntries,
    ];
  }
}
