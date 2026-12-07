import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import Breadcrumbs from "@/components/public/Breadcrumbs";
import ProjectCard from "@/components/public/ProjectCard";
import ServiceCard from "@/components/public/ServiceCard";
import PublishedProjectsPreview from "@/components/public/PublishedProjectsPreview";
import PageViewEvent from "@/components/public/PageViewEvent";
import { ALL_SERVICES, getServiceBySlug } from "@/lib/services";
import { company, whatsappHref } from "@/lib/company";
import { SITE_NAME, SITE_URL } from "@/lib/site";

interface ServicePageProps {
  params: Promise<{ slug: string }>;
}

export async function generateStaticParams() {
  return ALL_SERVICES.map((service) => ({ slug: service.slug }));
}

export async function generateMetadata({ params }: ServicePageProps): Promise<Metadata> {
  const { slug } = await params;
  const service = getServiceBySlug(slug);
  if (!service) return {};

  const canonicalUrl = `${SITE_URL}/services/${service.slug}`;
  return {
    title: service.seoTitle,
    description: service.metaDescription,
    alternates: { canonical: `/services/${service.slug}` },
    openGraph: {
      type: "website",
      siteName: SITE_NAME,
      title: service.seoTitle,
      description: service.metaDescription,
      url: canonicalUrl,
      images: [
        {
          url: service.heroImage,
          width: 1200,
          height: 630,
          alt: service.heroImageAlt,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title: service.seoTitle,
      description: service.metaDescription,
      images: [service.heroImage],
    },
  };
}

export default async function ServiceDetailPage({ params }: ServicePageProps) {
  const { slug } = await params;
  const service = getServiceBySlug(slug);
  if (!service) notFound();

  const relatedServices = service.relatedSlugs
    .map((relSlug) => getServiceBySlug(relSlug))
    .filter((item): item is NonNullable<typeof item> => Boolean(item));

  const serviceJsonLd = {
    "@context": "https://schema.org",
    "@type": "Service",
    name: service.name,
    description: service.metaDescription,
    url: `${SITE_URL}/services/${service.slug}`,
    provider: {
      "@type": "LocalBusiness",
      name: company.name,
      url: SITE_URL,
      address: {
        "@type": "PostalAddress",
        streetAddress: "K-6, SIDCO Industrial Estate, Kurichi",
        addressLocality: "Coimbatore",
        addressRegion: "Tamil Nadu",
        postalCode: "641021",
        addressCountry: "IN",
      },
    },
    areaServed: ["Coimbatore", "Tamil Nadu", "South India", "India"],
  };

  const breadcrumbJsonLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: SITE_URL },
      { "@type": "ListItem", position: 2, name: "Services", item: `${SITE_URL}/services` },
      { "@type": "ListItem", position: 3, name: service.name, item: `${SITE_URL}/services/${service.slug}` },
    ],
  };

  return (
    <div className="sanra-subpage">
      <PageViewEvent
        eventName="service_viewed"
        params={{ service_slug: service.slug }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(serviceJsonLd).replace(/</g, "\\u003c"),
        }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(breadcrumbJsonLd).replace(/</g, "\\u003c"),
        }}
      />

      {/* Service Hero */}
      <section className="sanra-hero border-b border-[var(--line)]">
        <div className="sanra-container py-10 md:py-16">
          <Breadcrumbs
            items={[
              { label: "Home", href: "/" },
              { label: "Services", href: "/services" },
              { label: service.name },
            ]}
          />

          <div className="sanra-grid-2 items-center">
            <div>
              <p className="sanra-label">{service.eyebrow}</p>
              <h1 className="sanra-h2 mt-3" style={{ fontSize: "clamp(2.2rem, 4.6vw, 4.4rem)" }}>
                {service.h1}
              </h1>
              <p className="sanra-lead mt-5">{service.intro}</p>
              {service.feasibilityNote && (
                <p className="mt-4 p-4 border-l-2 border-[var(--rust)] bg-[var(--chalk)] text-xs text-[var(--muted)] leading-relaxed">
                  {service.feasibilityNote}
                </p>
              )}
              <div className="sanra-actions mt-8">
                <Link
                  href={`/request-project-quote?service=${encodeURIComponent(service.name)}`}
                  className="sanra-button sanra-button--rust"
                >
                  Request a Project Quote <ArrowRight size={15} aria-hidden="true" />
                </Link>
                {service.catalogueLink ? (
                  <Link href={service.catalogueLink.href} className="sanra-text-link">
                    {service.catalogueLink.label}
                  </Link>
                ) : (
                  <Link href="/b2b#sample" className="sanra-text-link">
                    Request material samples
                  </Link>
                )}
              </div>
            </div>

            <figure className="sanra-media-frame">
              <div className="relative aspect-[4/3] w-full">
                <Image
                  src={service.heroImage}
                  alt={service.heroImageAlt}
                  fill
                  preload
                  sizes="(max-width: 760px) 94vw, 46vw"
                  className="object-cover"
                />
                {service.heroIsIllustrative && (
                  <span className="sanra-illustrative-tag absolute bottom-3 left-3">
                    Illustrative Reference
                  </span>
                )}
              </div>
            </figure>
          </div>
        </div>
      </section>

      {/* Applications, Materials & Finishes */}
      <section className="sanra-section" aria-labelledby="specs-heading">
        <div className="sanra-container">
          <header className="sanra-section-intro">
            <div>
              <p className="sanra-label">Specifications &amp; Scope</p>
              <h2 id="specs-heading" className="sanra-h2 mt-2">
                Applications, materials &amp; finishes.
              </h2>
            </div>
            <div className="flex flex-wrap gap-3">
              <Link href="/materials-and-finishes" className="sanra-text-link">
                Materials guide <ArrowUpRight size={15} aria-hidden="true" />
              </Link>
              <Link href="/knowledge" className="sanra-text-link">
                Knowledge Centre <ArrowUpRight size={15} aria-hidden="true" />
              </Link>
            </div>
          </header>

          <div className="sanra-grid-3">
            <div className="border-t border-[var(--line)] pt-6">
              <p className="sanra-label">Typical Applications</p>
              <ul className="mt-4 space-y-3 text-sm text-[var(--ink)] leading-relaxed">
                {service.applications.map((item) => (
                  <li key={item} className="border-b border-[var(--line)] pb-3">
                    {item}
                  </li>
                ))}
              </ul>
            </div>

            <div className="border-t border-[var(--line)] pt-6">
              <p className="sanra-label">Suitable Materials</p>
              <ul className="mt-4 space-y-3 text-sm text-[var(--ink)] leading-relaxed">
                {service.materials.map((item) => (
                  <li key={item} className="border-b border-[var(--line)] pb-3">
                    {item}
                  </li>
                ))}
              </ul>
            </div>

            <div className="border-t border-[var(--line)] pt-6">
              <p className="sanra-label">Available &amp; Proposed Finishes</p>
              <ul className="mt-4 space-y-3 text-sm text-[var(--ink)] leading-relaxed">
                {service.finishes.map((item) => (
                  <li key={item} className="border-b border-[var(--line)] pb-3">
                    {item}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </section>

      {/* Customisation, Customer Requirements & Manufacturing Approach */}
      <section
        className="sanra-section sanra-section--ivory sanra-section--border"
        aria-labelledby="execution-heading"
      >
        <div className="sanra-container">
          <header className="sanra-section-intro">
            <div>
              <p className="sanra-label">Execution &amp; Inputs</p>
              <h2 id="execution-heading" className="sanra-h2 mt-2">
                How we review and fabricate your scope.
              </h2>
            </div>
            <Link href="/manufacturing" className="sanra-text-link">
              SIDCO manufacturing unit <ArrowUpRight size={15} aria-hidden="true" />
            </Link>
          </header>

          <div className="sanra-grid-3">
            <div className="border-t border-[var(--line)] pt-6">
              <p className="sanra-label">Customisation Possibilities</p>
              <ul className="mt-4 space-y-3 text-sm text-[var(--muted)] leading-relaxed">
                {service.customisation.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </div>

            <div className="border-t border-[var(--line)] pt-6">
              <p className="sanra-label">What We Need From You</p>
              <ul className="mt-4 space-y-3 text-sm text-[var(--muted)] leading-relaxed">
                {service.customerRequirements.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </div>

            <div className="border-t border-[var(--line)] pt-6">
              <p className="sanra-label">Manufacturing Approach</p>
              <p className="mt-4 text-sm text-[var(--muted)] leading-relaxed">
                {service.manufacturingApproach}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Illustrative Concept Gallery */}
      {service.concepts.length > 0 && (
        <section className="sanra-section sanra-section--border" aria-labelledby="concept-gallery-heading">
          <div className="sanra-container">
            <header className="sanra-section-intro">
              <div>
                <p className="sanra-label">Concept Reference</p>
                <h2 id="concept-gallery-heading" className="sanra-h2 mt-2">
                  Fabrication &amp; finish reference.
                </h2>
              </div>
              <p className="text-xs text-[var(--muted)] max-w-md">
                Reference visuals below are marked illustrative where they depict general fabrication possibilities rather than a custom client installation.
              </p>
            </header>

            <div className="sanra-grid-2">
              {service.concepts.map((concept) => (
                <ProjectCard
                  key={concept.title}
                  imageSrc={concept.imageSrc}
                  imageAlt={concept.imageAlt}
                  eyebrow="Reference Study"
                  title={concept.title}
                  meta={concept.caption}
                  href="/request-project-quote"
                  isIllustrative
                />
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Related Verified Projects */}
      <Suspense fallback={null}>
        <PublishedProjectsPreview />
      </Suspense>

      {/* Related Services */}
      {relatedServices.length > 0 && (
        <section className="sanra-section sanra-section--ivory sanra-section--border" aria-labelledby="related-heading">
          <div className="sanra-container">
            <header className="sanra-section-intro">
              <div>
                <p className="sanra-label">Related Capabilities</p>
                <h2 id="related-heading" className="sanra-h2 mt-2">
                  Complementary fabrication services.
                </h2>
              </div>
              <Link href="/services" className="sanra-text-link">
                All services <ArrowUpRight size={15} aria-hidden="true" />
              </Link>
            </header>

            <div className="sanra-grid-3">
              {relatedServices.map((rel, idx) => (
                <ServiceCard
                  key={rel.slug}
                  index={String(idx + 1).padStart(2, "0")}
                  title={rel.name}
                  description={rel.shortSummary}
                  href={`/services/${rel.slug}`}
                  ctaLabel="View service"
                />
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Service FAQs */}
      {service.faqs.length > 0 && (
        <section className="sanra-section sanra-section--border" aria-labelledby="service-faq-heading">
          <div className="sanra-container">
            <header className="sanra-section-intro">
              <div>
                <p className="sanra-label">Frequently Asked Questions</p>
                <h2 id="service-faq-heading" className="sanra-h2 mt-2">
                  Common specification questions.
                </h2>
              </div>
            </header>

            <div className="sanra-faq-list">
              {service.faqs.map((faq) => (
                <details key={faq.question} className="sanra-faq-item">
                  <summary>{faq.question}</summary>
                  <p>{faq.answer}</p>
                </details>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Project Quotation CTA */}
      <section className="sanra-quote" aria-labelledby="service-cta-heading">
        <div className="sanra-container sanra-quote-inner">
          <div>
            <p className="sanra-label text-[#ffe6d8] mb-2">Project Quotation</p>
            <h2 id="service-cta-heading" className="sanra-display">
              Ready to fabricate?
            </h2>
            <p>
              Send your drawings, dimensions, or BOQ for {service.name.toLowerCase()} directly to Indian Make Steel Industries, SIDCO Coimbatore.
            </p>
          </div>
          <div className="sanra-actions">
            <Link href="/request-project-quote" className="sanra-button sanra-button--paper">
              Discuss Your Project <ArrowRight size={15} aria-hidden="true" />
            </Link>
            <Link href="/b2b#sample" className="sanra-button sanra-button--ink">
              Request Sample
            </Link>
            {company.whatsappNumber && (
              <a
                href={whatsappHref(`Hello SANRA LIVING, I would like a quotation for ${service.name}.`)}
                target="_blank"
                rel="noopener noreferrer"
                className="sanra-text-link"
              >
                WhatsApp Factory Desk <ArrowRight size={15} aria-hidden="true" />
              </a>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
