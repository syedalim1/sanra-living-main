import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { ArrowRight } from "lucide-react";
import Breadcrumbs from "@/components/public/Breadcrumbs";
import { listPublishedKnowledgeArticles } from "@/lib/cms/contentService";
import { buildArticleJsonLd, buildBreadcrumbJsonLd } from "@/lib/seo/structuredData";
import { SITE_NAME, SITE_URL } from "@/lib/site";

export const instant = false;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const articles = await listPublishedKnowledgeArticles();
  const article = articles.find((a) => a.slug === slug);
  if (!article) return {};

  return {
    title: article.seo_title || `${article.title} | SANRA LIVING`,
    description: article.meta_description || article.excerpt || article.title,
    alternates: { canonical: `/knowledge/${encodeURIComponent(article.slug)}` },
    openGraph: {
      type: "article",
      siteName: SITE_NAME,
      title: article.seo_title || article.title,
      description: article.meta_description || article.excerpt || article.title,
      url: `${SITE_URL}/knowledge/${encodeURIComponent(article.slug)}`,
    },
  };
}

export default async function KnowledgeArticlePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  await connection();
  const { slug } = await params;
  const articles = await listPublishedKnowledgeArticles();
  const article = articles.find((a) => a.slug === slug);
  if (!article) notFound();

  const articleUrl = `${SITE_URL}/knowledge/${encodeURIComponent(article.slug)}`;
  const articleJsonLd = buildArticleJsonLd({
    title: article.title,
    description: article.meta_description || article.excerpt || article.title,
    url: articleUrl,
    datePublished: article.published_at,
    dateModified: article.updated_at,
    imageUrl: article.cover_image_url,
  });
  const breadcrumbJsonLd = buildBreadcrumbJsonLd([
    { name: "Home", url: SITE_URL },
    { name: "Knowledge Centre", url: `${SITE_URL}/knowledge` },
    { name: article.title, url: articleUrl },
  ]);

  return (
    <div className="sanra-subpage">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(articleJsonLd).replace(/</g, "\\u003c"),
        }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(breadcrumbJsonLd).replace(/</g, "\\u003c"),
        }}
      />
      <section className="sanra-masthead">
        <div className="sanra-container">
          <Breadcrumbs
            items={[
              { label: "Home", href: "/" },
              { label: "Knowledge Centre", href: "/knowledge" },
              { label: article.title },
            ]}
          />
          <p className="sanra-label">{article.category}</p>
          <h1>{article.title}</h1>
          {article.excerpt && <p className="sanra-lead">{article.excerpt}</p>}
          <div className="mt-4 flex flex-wrap gap-x-6 gap-y-1 text-xs text-[var(--muted)]">
            {article.author_name && <span>Author: {article.author_name}</span>}
            {article.reviewer_name && <span>Reviewed by: {article.reviewer_name}</span>}
            {article.published_at && (
              <span>
                Published:{" "}
                <time dateTime={article.published_at}>
                  {String(article.published_at).slice(0, 10)}
                </time>
              </span>
            )}
          </div>
        </div>
      </section>

      <article className="sanra-section">
        <div className="sanra-container max-w-3xl">
          {article.cover_image_url && (
            <figure className="sanra-media-frame mb-8">
              <div className="relative aspect-[16/9] w-full">
                <Image
                  src={article.cover_image_url}
                  alt={article.title}
                  fill
                  sizes="(max-width: 760px) 94vw, 768px"
                  className="object-cover"
                />
                {article.media_provenance !== "ORIGINAL_COMPANY_MEDIA" && (
                  <span className="sanra-illustrative-tag absolute bottom-2.5 left-2.5">
                    Illustrative
                  </span>
                )}
              </div>
            </figure>
          )}
          <div className="space-y-4 text-sm sm:text-base text-[var(--ink)] leading-relaxed whitespace-pre-line">
            {article.body_markdown}
          </div>

          {article.sources_text && (
            <p className="mt-8 pt-4 border-t border-[var(--line)] text-xs text-[var(--muted)]">
              <strong>Sources &amp; Attribution:</strong> {article.sources_text}
            </p>
          )}

          <div className="mt-12 pt-8 border-t border-[var(--line)] sanra-actions">
            <Link href="/request-project-quote" className="sanra-button sanra-button--rust">
              Request Project Quote <ArrowRight size={15} aria-hidden="true" />
            </Link>
            <Link href="/knowledge" className="sanra-text-link">
              Back to Knowledge Centre
            </Link>
          </div>
        </div>
      </article>
    </div>
  );
}
