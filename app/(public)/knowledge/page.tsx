import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { connection } from "next/server";
import { ArrowUpRight, Download } from "lucide-react";
import EditorialPageHeader from "@/components/public/EditorialPageHeader";
import { listPublishedKnowledgeArticles } from "@/lib/cms/contentService";
import { KNOWLEDGE_CATEGORIES } from "@/lib/cms/knowledgeSeed";
import { SITE_NAME, SITE_URL } from "@/lib/site";

export const metadata: Metadata = {
  title: "Knowledge Centre & Fabrication Guides | SANRA LIVING",
  description:
    "Technical guides on Mild Steel vs Stainless Steel fabrication, architectural metalwork specifications, and commercial furniture planning from Indian Make Steel Industries, Coimbatore.",
  alternates: { canonical: "/knowledge" },
  openGraph: {
    type: "website",
    siteName: SITE_NAME,
    title: "Knowledge Centre | SANRA LIVING",
    description: "Technical fabrication, material selection, and BOQ planning guides.",
    url: `${SITE_URL}/knowledge`,
  },
};

export const instant = false;

export default async function KnowledgeIndexPage() {
  await connection();
  const articles = await listPublishedKnowledgeArticles();

  return (
    <div className="sanra-subpage">
      <EditorialPageHeader
        breadcrumbs={[
          { label: "Home", href: "/" },
          { label: "Knowledge Centre" },
        ]}
        eyebrow="Technical Resources · Indian Make Steel Industries"
        title="Fabrication & material knowledge centre."
        subtitle="Practical notes for architects, interior designers, contractors, and procurement teams specifying steel furniture and architectural metalwork."
        surface="ivory"
        primaryAction={{
          label: "Request Project Quote",
          href: "/request-project-quote",
          variant: "rust",
        }}
        secondaryAction={{
          label: "Materials & Finishes Guide",
          href: "/materials-and-finishes",
          variant: "link",
        }}
      />

      {/* Categories & Downloadable Checklist */}
      <section className="border-b border-[var(--line)] bg-[var(--chalk)] py-6">
        <div className="sanra-container flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="flex flex-wrap gap-x-4 gap-y-2 text-xs font-semibold text-[var(--muted)]">
            {KNOWLEDGE_CATEGORIES.map((cat) => (
              <span key={cat}>{cat}</span>
            ))}
          </div>
          <a
            href="/api/resources/project-brief-checklist"
            download
            className="sanra-button sanra-button--outline shrink-0"
          >
            <Download size={14} aria-hidden="true" />
            Architect Project Brief Checklist
          </a>
        </div>
      </section>

      <section className="sanra-section">
        <div className="sanra-container">
          {articles.length === 0 ? (
            <div className="sanra-catalog-empty">
              <p className="text-sm font-semibold text-[var(--ink)]">
                Technical articles and specification guides are published here once reviewed by our fabrication desk.
              </p>
              <p className="text-xs text-[var(--muted)] mt-2 max-w-xl">
                In the meantime, explore our Materials &amp; Finishes reference, Fabrication Services, or download the Architect Project Brief Checklist above.
              </p>
              <div className="sanra-actions mt-4">
                <Link href="/materials-and-finishes" className="sanra-text-link">
                  Materials &amp; Finishes Guide
                </Link>
                <Link href="/services" className="sanra-text-link">
                  Browse Fabrication Services
                </Link>
              </div>
            </div>
          ) : (
            <div className="sanra-grid-3">
              {articles.map((art) => (
                <article key={art.id} className="sanra-service-card">
                  <div>
                    {art.cover_image_url && (
                      <Link
                        href={`/knowledge/${encodeURIComponent(art.slug)}`}
                        className="relative block aspect-[16/10] w-full overflow-hidden bg-[var(--surface-steel)] mb-4"
                      >
                        <Image
                          src={art.cover_image_url}
                          alt={art.title}
                          fill
                          sizes="(max-width: 760px) 94vw, 31vw"
                          className="object-cover"
                        />
                        {art.media_provenance !== "ORIGINAL_COMPANY_MEDIA" && (
                          <span className="sanra-illustrative-tag absolute bottom-2 left-2">
                            Illustrative
                          </span>
                        )}
                      </Link>
                    )}
                    <p className="sanra-service-index">{art.category}</p>
                    <h3>
                      <Link href={`/knowledge/${encodeURIComponent(art.slug)}`}>
                        {art.title}
                      </Link>
                    </h3>
                    {art.excerpt && <p>{art.excerpt}</p>}
                  </div>
                  <Link
                    href={`/knowledge/${encodeURIComponent(art.slug)}`}
                    className="sanra-text-link"
                  >
                    Read article <ArrowUpRight size={15} aria-hidden="true" />
                  </Link>
                </article>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
