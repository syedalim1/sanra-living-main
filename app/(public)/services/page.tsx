import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import EditorialPageHeader from "@/components/public/EditorialPageHeader";
import ServiceCard from "@/components/public/ServiceCard";
import { CORE_SERVICES, ENQUIRY_SERVICES } from "@/lib/services";
import { company, whatsappHref } from "@/lib/company";
import { SITE_NAME, SITE_URL } from "@/lib/site";

export const metadata: Metadata = {
  title: "Fabrication & Manufacturing Services | SANRA LIVING Coimbatore",
  description:
    "Explore custom metal fabrication, Mild Steel & Stainless Steel manufacturing, architectural interior metalwork, table bases, retail fixtures, and OEM steel furniture services by Indian Make Steel Industries, SIDCO Coimbatore.",
  alternates: { canonical: "/services" },
  openGraph: {
    type: "website",
    siteName: SITE_NAME,
    title: "Fabrication & Manufacturing Services | SANRA LIVING",
    description:
      "Factory-direct custom steel fabrication, architectural interior metalwork, and commercial furniture manufacturing in SIDCO Coimbatore.",
    url: `${SITE_URL}/services`,
    images: [{ url: "/og-default.png", width: 1200, height: 630, alt: "SANRA LIVING fabrication services" }],
  },
};

export default function ServicesLandingPage() {
  return (
    <div className="sanra-subpage">
      <EditorialPageHeader
        breadcrumbs={[
          { label: "Home", href: "/" },
          { label: "Services" },
        ]}
        eyebrow="Indian Make Steel Industries · SIDCO Coimbatore"
        title="Fabrication & manufacturing services."
        subtitle="From drawing-based architectural interior metalwork and bespoke steel frames to high-volume commercial and OEM furniture manufacturing. We operate strictly as your factory fabrication partner—not an interior design firm."
        surface="ivory"
        primaryAction={{
          label: "Discuss Your Project",
          href: "/request-project-quote",
          variant: "rust",
        }}
        secondaryAction={{
          label: "View Furniture Catalogue",
          href: "/products",
          variant: "link",
        }}
      />

      {/* Core Fabrication & Manufacturing Services (7) */}
      <section className="sanra-section" aria-labelledby="core-services-heading">
        <div className="sanra-container">
          <header className="sanra-section-intro">
            <div>
              <p className="sanra-label">Core Capabilities</p>
              <h2 id="core-services-heading" className="sanra-h2 mt-2">
                Primary fabrication &amp; manufacturing services.
              </h2>
            </div>
            <p className="text-xs text-[var(--muted)] max-w-md">
              Direct Mild Steel and Stainless Steel production at K-6, SIDCO Industrial Estate, Kurichi, Coimbatore.
            </p>
          </header>

          <div className="sanra-grid-3">
            {CORE_SERVICES.map((service, idx) => (
              <div id={service.slug} key={service.slug} className="scroll-mt-24">
                <ServiceCard
                  index={String(idx + 1).padStart(2, "0")}
                  title={service.name}
                  description={service.shortSummary}
                  specNote={service.eyebrow}
                  href={`/services/${service.slug}`}
                  ctaLabel="View service specification"
                  imageSrc={service.heroImage}
                  imageAlt={service.heroImageAlt}
                  isIllustrative={service.heroIsIllustrative}
                />
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Drawing-Based Enquiry Categories (6) */}
      <section
        className="sanra-section sanra-section--ivory sanra-section--border"
        aria-labelledby="enquiry-services-heading"
      >
        <div className="sanra-container">
          <header className="sanra-section-intro">
            <div>
              <p className="sanra-label">Project &amp; Drawing-Based Enquiries</p>
              <h2 id="enquiry-services-heading" className="sanra-h2 mt-2">
                Specialized project &amp; OEM categories.
              </h2>
            </div>
            <p className="text-xs text-[var(--muted)] max-w-md">
              Evaluated from client drawings, BOQs, and finish schedules—quoted subject to technical feasibility and batch practicality.
            </p>
          </header>

          <div className="sanra-grid-3">
            {ENQUIRY_SERVICES.map((service, idx) => (
              <div id={service.slug} key={service.slug} className="scroll-mt-24">
                <ServiceCard
                  index={String(CORE_SERVICES.length + idx + 1).padStart(2, "0")}
                  title={service.name}
                  description={service.shortSummary}
                  specNote="Drawing-based enquiry · Subject to technical feasibility"
                  href={`/services/${service.slug}`}
                  ctaLabel="Explore requirements"
                  imageSrc={service.heroImage}
                  imageAlt={service.heroImageAlt}
                  isIllustrative={service.heroIsIllustrative}
                />
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Architects & Trade Bridge */}
      <section className="sanra-section sanra-section--charcoal" aria-labelledby="trade-bridge-heading">
        <div className="sanra-container sanra-grid-2 items-center">
          <div>
            <p className="sanra-label">For Architects, Designers &amp; Contractors</p>
            <h2 id="trade-bridge-heading" className="sanra-h2 mt-3">
              Have drawings or a BOQ ready?
            </h2>
            <p className="sanra-lead mt-4">
              Share your dimensions, CAD files, or material preferences. We review feasibility before quoting and keep your design intent intact.
            </p>
          </div>
          <div className="sanra-actions md:justify-end">
            <Link href="/request-project-quote" className="sanra-button sanra-button--paper">
              Submit Project Enquiry <ArrowRight size={15} aria-hidden="true" />
            </Link>
            <Link href="/b2b#sample" className="sanra-button sanra-button--rust">
              Request Material Samples
            </Link>
            {company.whatsappNumber && (
              <a
                href={whatsappHref("Hello SANRA LIVING, I would like to discuss a custom metal fabrication enquiry.")}
                target="_blank"
                rel="noopener noreferrer"
                className="sanra-text-link text-white"
              >
                WhatsApp Factory Desk <ArrowUpRight size={15} aria-hidden="true" />
              </a>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
