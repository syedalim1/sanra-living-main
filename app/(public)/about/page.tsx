import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import EditorialPageHeader from "@/components/public/EditorialPageHeader";
import { company, WORKING_HOURS, whatsappHref } from "@/lib/company";
import { SITE_NAME, SITE_URL } from "@/lib/site";

export const metadata: Metadata = {
  title: "About SANRA LIVING & Indian Make Steel Industries | Coimbatore",
  description:
    "SANRA LIVING is manufactured by Indian Make Steel Industries at K-6, SIDCO Industrial Estate, Kurichi, Coimbatore — an architectural metalwork, custom steel fabrication, and commercial furniture manufacturing partner.",
  alternates: { canonical: "/about" },
  openGraph: {
    type: "website",
    siteName: SITE_NAME,
    title: "About SANRA LIVING | Indian Make Steel Industries",
    description:
      "Factory-direct custom steel fabrication, architectural metalwork, and commercial furniture manufacturing in SIDCO Coimbatore.",
    url: `${SITE_URL}/about`,
    images: [{ url: "/og-default.png", width: 1200, height: 630, alt: "SANRA LIVING — Indian Make Steel Industries" }],
  },
};

export default function AboutPage() {
  const breadcrumbJsonLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: SITE_URL },
      { "@type": "ListItem", position: 2, name: "About", item: `${SITE_URL}/about` },
    ],
  };

  return (
    <div className="sanra-subpage">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(breadcrumbJsonLd).replace(/</g, "\\u003c"),
        }}
      />

      <EditorialPageHeader
        breadcrumbs={[
          { label: "Home", href: "/" },
          { label: "About" },
        ]}
        eyebrow="Indian Make Steel Industries · SIDCO Coimbatore"
        title="Your Vision. Our Fabrication."
        subtitle="SANRA LIVING is the architectural metalwork, custom steel fabrication, and commercial furniture manufacturing brand of Indian Make Steel Industries, operating from SIDCO Industrial Estate, Kurichi, Coimbatore."
        surface="ivory"
        primaryAction={{
          label: "Explore Manufacturing",
          href: "/manufacturing",
          variant: "rust",
        }}
        secondaryAction={{
          label: "Discuss Your Project",
          href: "/request-project-quote",
          variant: "link",
        }}
      />

      {/* Brand & Manufacturer Relationship */}
      <section className="sanra-section" aria-labelledby="identity-heading">
        <div className="sanra-container sanra-grid-2 items-center">
          <div className="space-y-4">
            <p className="sanra-label">Company Identity</p>
            <h2 id="identity-heading" className="sanra-h2 mt-2">
              Manufacturing behind the brand.
            </h2>
            <p className="text-sm text-[var(--muted)] leading-relaxed">
              <strong className="text-[var(--ink)]">{company.manufacturer}</strong> is the manufacturing company behind <strong className="text-[var(--ink)]">{company.brand}</strong>. Located at {company.address}, our unit builds Mild Steel and Stainless Steel furniture, custom frames, and architectural metalwork directly for trade and commercial buyers.
            </p>
            <p className="text-sm text-[var(--muted)] leading-relaxed">
              We operate strictly as a <strong className="text-[var(--ink)]">manufacturing and fabrication partner</strong>—not a full-service interior design company. Architects, interior designers, project contractors, builders, hospitality operators, institutions, and furniture brands work directly with our factory desk.
            </p>
          </div>

          <figure className="sanra-media-frame">
            <div className="relative aspect-[4/3] w-full">
              <Image
                src="/images/concepts/arch-interior-hero.webp"
                alt="Illustrative architectural interior metalwork and custom furniture concept"
                fill
                sizes="(max-width: 760px) 94vw, 46vw"
                className="object-cover"
              />
              <span className="sanra-illustrative-tag absolute bottom-2.5 left-2.5">
                Illustrative Concept
              </span>
            </div>
          </figure>
        </div>
      </section>

      {/* Who We Serve & How We Work */}
      <section className="sanra-section sanra-section--ivory sanra-section--border" aria-labelledby="scope-heading">
        <div className="sanra-container">
          <header className="sanra-section-intro">
            <div>
              <p className="sanra-label">Positioning &amp; Scope</p>
              <h2 id="scope-heading" className="sanra-h2 mt-2">
                Direct factory coordination without middlemen.
              </h2>
            </div>
          </header>

          <div className="sanra-grid-3">
            <div className="border-t border-[var(--line)] pt-6">
              <p className="sanra-label">For Design &amp; Build Teams</p>
              <h3 className="sanra-h3 mt-2">Architects, Designers &amp; Contractors</h3>
              <p className="mt-3 text-sm text-[var(--muted)] leading-relaxed">
                Drawing-based custom metal fabrication, table bases, partitions, and interior metal components fabricated to your project dimensions and finish specifications.
              </p>
              <Link href="/architects-interior-designers" className="sanra-text-link mt-4">
                Architect Partnership Desk <ArrowUpRight size={15} aria-hidden="true" />
              </Link>
            </div>

            <div className="border-t border-[var(--line)] pt-6">
              <p className="sanra-label">For Commercial &amp; Institutional Buyers</p>
              <h3 className="sanra-h3 mt-2">Hospitality, Offices &amp; Campuses</h3>
              <p className="mt-3 text-sm text-[var(--muted)] leading-relaxed">
                Factory-direct Mild Steel and Stainless Steel chairs, dining tables, canteen setups, and configurable sets with GST invoicing and Pan-India dispatch.
              </p>
              <Link href="/products" className="sanra-text-link mt-4">
                Explore Furniture Catalogue <ArrowUpRight size={15} aria-hidden="true" />
              </Link>
            </div>

            <div className="border-t border-[var(--line)] pt-6">
              <p className="sanra-label">For Brands &amp; Dealers</p>
              <h3 className="sanra-h3 mt-2">OEM &amp; Wholesale Supply</h3>
              <p className="mt-3 text-sm text-[var(--muted)] leading-relaxed">
                Repeatable jig-welded steel frames, retail display fixtures, and white-label furniture manufacturing subject to agreement and batch feasibility.
              </p>
              <Link href="/services/oem-metal-furniture-manufacturing" className="sanra-text-link mt-4">
                OEM Capabilities <ArrowUpRight size={15} aria-hidden="true" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Verified Factory Details */}
      <section className="sanra-section sanra-section--border" aria-labelledby="factory-details-heading">
        <div className="sanra-container sanra-grid-2 items-start">
          <div>
            <p className="sanra-label">Verified Business Details</p>
            <h2 id="factory-details-heading" className="sanra-h2 mt-2">
              SIDCO Industrial Estate, Coimbatore.
            </h2>
            <p className="sanra-lead mt-4">
              Visit our unit by appointment to review frame construction, welding finish, and material samples in person.
            </p>
            <div className="sanra-actions mt-6">
              <Link href="/manufacturing#factory-visit" className="sanra-button sanra-button--ink">
                Schedule a Factory Visit <ArrowRight size={15} aria-hidden="true" />
              </Link>
              {company.mapsUrl && (
                <a
                  href={company.mapsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="sanra-text-link"
                >
                  Open in Google Maps <ArrowUpRight size={15} aria-hidden="true" />
                </a>
              )}
            </div>
          </div>

          <dl className="divide-y divide-[var(--line)] border-y border-[var(--line)] text-sm">
            <div className="py-3.5 grid grid-cols-[150px_1fr] gap-4">
              <dt className="text-[var(--muted)] font-medium">Brand</dt>
              <dd className="font-semibold text-[var(--ink)]">{company.brand}</dd>
            </div>
            <div className="py-3.5 grid grid-cols-[150px_1fr] gap-4">
              <dt className="text-[var(--muted)] font-medium">Manufacturer</dt>
              <dd className="font-semibold text-[var(--ink)]">{company.manufacturer}</dd>
            </div>
            <div className="py-3.5 grid grid-cols-[150px_1fr] gap-4">
              <dt className="text-[var(--muted)] font-medium">Factory Address</dt>
              <dd className="text-[var(--ink)]">{company.address}</dd>
            </div>
            <div className="py-3.5 grid grid-cols-[150px_1fr] gap-4">
              <dt className="text-[var(--muted)] font-medium">Working Hours</dt>
              <dd className="text-[var(--ink)]">{WORKING_HOURS}</dd>
            </div>
            <div className="py-3.5 grid grid-cols-[150px_1fr] gap-4">
              <dt className="text-[var(--muted)] font-medium">Phone &amp; Desk</dt>
              <dd className="text-[var(--ink)]">
                {company.phone}
                {company.secondaryPhone ? ` / ${company.secondaryPhone}` : ""}
              </dd>
            </div>
            <div className="py-3.5 grid grid-cols-[150px_1fr] gap-4">
              <dt className="text-[var(--muted)] font-medium">Email</dt>
              <dd className="text-[var(--ink)]">{company.email}</dd>
            </div>
          </dl>
        </div>
      </section>

      {/* Bottom CTA */}
      <section className="sanra-quote">
        <div className="sanra-container sanra-quote-inner">
          <div>
            <p className="sanra-label text-[#ffe6d8] mb-2">Work With Us</p>
            <h2 className="sanra-display">Discuss your requirement.</h2>
            <p>
              Connect with Indian Make Steel Industries for custom fabrication, architectural metalwork, or commercial furniture manufacturing.
            </p>
          </div>
          <div className="sanra-actions">
            <Link href="/request-project-quote" className="sanra-button sanra-button--paper">
              Discuss Your Project <ArrowRight size={15} aria-hidden="true" />
            </Link>
            {company.whatsappNumber && (
              <a
                href={whatsappHref("Hello SANRA LIVING, I would like to connect with your factory desk.")}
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
