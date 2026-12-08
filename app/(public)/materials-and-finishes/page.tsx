import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import EditorialPageHeader from "@/components/public/EditorialPageHeader";
import { company, whatsappHref } from "@/lib/company";
import { SITE_NAME, SITE_URL } from "@/lib/site";

export const metadata: Metadata = {
  title: "Materials & Finishes Library | Mild Steel, Stainless Steel, Granite & Wood | SANRA LIVING",
  description:
    "Visual material and finish library: Mild Steel, Stainless Steel, Matte Black Powder Coating, Brushed & Mirror SS, Natural Granite, Rubberwood, Plywood, and project-specific finishes.",
  alternates: { canonical: "/materials-and-finishes" },
  openGraph: {
    type: "website",
    siteName: SITE_NAME,
    title: "Materials & Finishes Library | SANRA LIVING Coimbatore",
    description:
      "Practical material selection guide for Mild Steel, Stainless Steel, Granite, Rubberwood, Plywood, and architectural finishes.",
    url: `${SITE_URL}/materials-and-finishes`,
    images: [{ url: "/og-default.png", width: 1200, height: 630, alt: "SANRA LIVING materials and finishes" }],
  },
};

const MATERIALS = [
  {
    name: "Mild Steel (MS)",
    role: "Structural Frame & Interior Metalwork",
    imageSrc: "/images/concepts/steel-tube-sections.webp",
    imageAlt: "Representative mild steel tubular sections",
    isRepresentative: true,
    applications: "Indoor cafes, restaurants, offices, retail fixtures, interior partitions, console frames.",
    considerations:
      "Offers high structural rigidity and clean welded edges at an economical cost. Requires protective powder coating and is best suited to dry indoor or covered environments.",
    catalogueHref: "/products?material=MS",
  },
  {
    name: "Stainless Steel (SS)",
    role: "Corrosion-Resistant Structural Frame",
    imageSrc: "/images/concepts/brushed-stainless-steel-finish.webp",
    imageAlt: "Representative stainless steel architectural surface",
    isRepresentative: true,
    applications: "Industrial canteens, hostel mess halls, commercial kitchens, wet-wash dining areas, handrails.",
    considerations:
      "Resistant to rust and frequent wet mopping without relying on paint. Grade selection (e.g., SS 202 vs. SS 304) depends on moisture exposure and budget—confirmed during quotation.",
    catalogueHref: "/products?material=SS",
  },
  {
    name: "Natural Granite",
    role: "Heavy-Duty Tabletop Surface",
    imageSrc: "/images/sanra-granite-dining-set.webp",
    imageAlt: "SANRA natural granite tabletop paired with stainless steel frame",
    isRepresentative: false,
    applications: "High-traffic restaurant dining tables, hostel & industrial canteen tables, hotel service counters.",
    considerations:
      "Scratch-resistant, heat-resistant, and easy to sanitize. Requires reinforced steel underframes and proper edge/support detailing due to slab weight.",
    catalogueHref: "/collections/granite-dining-tables",
  },
  {
    name: "Seasoned Rubberwood",
    role: "Warm Timber Seat & Tabletop Surface",
    imageSrc: "/images/concepts/steel-wood-furniture.webp",
    imageAlt: "Representative timber and steel dining table concept",
    isRepresentative: true,
    applications: "Cafes, boutique restaurants, executive dining, and residential steel-and-wood furniture.",
    considerations:
      "Provides natural wood grain warmth paired with welded steel frames. Best for indoor climate-controlled or covered spaces.",
  },
  {
    name: "Commercial Plywood (Laminate / Veneer)",
    role: "Engineered Commercial Tabletop",
    imageSrc: "/images/concepts/console-counter-frame.webp",
    imageAlt: "Representative commercial interior counter and table pairing",
    isRepresentative: true,
    applications: "Offices, study tables, food courts, and custom retail display plinths.",
    considerations:
      "Lighter than stone, versatile for laminate colour matching, and practical for large-span or knock-down commercial tables.",
  },
  {
    name: "Project-Specific Approved Materials",
    role: "Glass, Solid Surface & Custom Infills",
    imageSrc: "/images/concepts/architectural-drawings.webp",
    imageAlt: "Illustrative architectural specification drawings for custom materials",
    isRepresentative: true,
    applications: "Interior partitions (fluted/toughened glass frames), custom counters, and architect-specified shelving.",
    considerations:
      "Evaluated on a drawing-based enquiry basis. Often we fabricate the precision steel frame while your site contractor installs fragile glazing or stone.",
  },
];

const FINISHES = [
  {
    name: "Matte Black Powder Coating",
    status: "Coordinated Finishing Process",
    swatchStyle: { background: "linear-gradient(135deg, #1d1f1e 0%, #2b2e2d 100%)" },
    detail:
      "Architectural matte black, charcoal, and textured dark powder-coat finishes applied over prepared Mild Steel frames for contemporary interiors.",
  },
  {
    name: "Brushed Stainless Steel",
    status: "In-House SS Polishing",
    swatchStyle: { background: "repeating-linear-gradient(90deg, #b8bcbd 0px, #c9cdce 2px, #aeb3b5 4px)" },
    detail:
      "Directional matte grain finish that conceals minor everyday fingerprints and scratches—preferred for canteens and architectural interiors.",
  },
  {
    name: "Satin Stainless Steel Finish",
    status: "In-House SS Polishing",
    swatchStyle: { background: "linear-gradient(135deg, #c6cacb 0%, #dcdede 55%, #b3b8b9 100%)" },
    detail:
      "Soft low-sheen satin finish balancing clean architectural reflection with practical daily wipe-down maintenance.",
  },
  {
    name: "Mirror / Polished Stainless Steel",
    status: "In-House SS Polishing",
    swatchStyle: { background: "linear-gradient(135deg, #e7e9ea 0%, #ffffff 45%, #aeb3b6 75%, #eef0f1 100%)" },
    detail:
      "Bright reflective polish suited to traditional dining rooms, hospitality accents, and easy-wipe food service units.",
  },
  {
    name: "Project-Specific & Custom Finishes",
    status: "Drawing-Based · Subject to Feasibility",
    swatchStyle: { background: "linear-gradient(135deg, #7d452c 0%, #9c5a3c 55%, #613623 100%)" },
    detail:
      "Custom RAL powder-coat shades, bronze-toned coatings, or PVD finishes are evaluated per project quantity, external partner availability, and physical sample sign-off.",
  },
];

export default function MaterialsAndFinishesPage() {
  const breadcrumbJsonLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: SITE_URL },
      {
        "@type": "ListItem",
        position: 2,
        name: "Materials & Finishes",
        item: `${SITE_URL}/materials-and-finishes`,
      },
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
          { label: "Materials & Finishes" },
        ]}
        eyebrow="Visual Material & Finish Library · SANRA LIVING"
        title="Materials & finishes built for commercial life."
        subtitle="Select the right frame metal, surface pairing, and finish for your environment—from dry indoor hospitality and retail spaces to wet-wash institutional canteens."
        surface="ivory"
        primaryAction={{
          label: "Request Material Samples",
          href: "/b2b#sample",
          variant: "rust",
        }}
        secondaryAction={{
          label: "Request Project Quote",
          href: "/request-project-quote",
          variant: "link",
        }}
      />

      {/* Visual Materials Library */}
      <section className="sanra-section" aria-labelledby="materials-guide-heading">
        <div className="sanra-container">
          <header className="sanra-section-intro">
            <div>
              <p className="sanra-label">Structural &amp; Surface Materials</p>
              <h2 id="materials-guide-heading" className="sanra-h2 mt-2">
                Practical material selection library.
              </h2>
            </div>
          </header>

          <div className="sanra-grid-3">
            {MATERIALS.map((mat) => (
              <article key={mat.name} className="sanra-project-card">
                <div className="sanra-project-card-media">
                  <Image
                    src={mat.imageSrc}
                    alt={mat.imageAlt}
                    fill
                    sizes="(max-width: 760px) 94vw, 31vw"
                    className="object-cover"
                  />
                  {mat.isRepresentative && (
                    <span className="sanra-illustrative-tag absolute bottom-2.5 left-2.5">
                      Representative
                    </span>
                  )}
                </div>
                <div className="sanra-project-card-body">
                  <p className="sanra-label">{mat.role}</p>
                  <h3 className="mt-1">{mat.name}</h3>
                  <p className="mt-2 text-xs text-[var(--ink)] leading-relaxed">
                    <strong>Applications:</strong> {mat.applications}
                  </p>
                  <p className="mt-1.5 text-xs text-[var(--muted)] leading-relaxed">
                    <strong>Notes:</strong> {mat.considerations}
                  </p>
                  {mat.catalogueHref && (
                    <Link href={mat.catalogueHref} className="sanra-text-link mt-3">
                      Browse matching catalogue <ArrowUpRight size={15} aria-hidden="true" />
                    </Link>
                  )}
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* Visual Finishes Swatch Library */}
      <section
        className="sanra-section sanra-section--ivory sanra-section--border"
        aria-labelledby="finishes-guide-heading"
      >
        <div className="sanra-container">
          <header className="sanra-section-intro">
            <div>
              <p className="sanra-label">Surface Finish Swatches</p>
              <h2 id="finishes-guide-heading" className="sanra-h2 mt-2">
                In-house &amp; coordinated finishing options.
              </h2>
            </div>
            <Link href="/manufacturing" className="sanra-text-link">
              View manufacturing processes <ArrowUpRight size={15} aria-hidden="true" />
            </Link>
          </header>

          <div className="sanra-grid-3">
            {FINISHES.map((fin) => (
              <article key={fin.name} className="border-t border-[var(--line)] pt-5">
                <div
                  className="h-24 w-full border border-[var(--line)] mb-4"
                  style={fin.swatchStyle}
                  aria-hidden="true"
                />
                <p className="sanra-label">{fin.status}</p>
                <h3 className="sanra-h3 mt-2">{fin.name}</h3>
                <p className="mt-2 text-xs sm:text-sm text-[var(--muted)] leading-relaxed">
                  {fin.detail}
                </p>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="sanra-quote">
        <div className="sanra-container sanra-quote-inner">
          <div>
            <p className="sanra-label text-[#ffe6d8] mb-2">Evaluate Before Ordering</p>
            <h2 className="sanra-display">Order swatches or quote a spec.</h2>
            <p>
              Request physical material and finish samples or share your project specification with our Coimbatore factory desk.
            </p>
          </div>
          <div className="sanra-actions">
            <Link href="/request-project-quote" className="sanra-button sanra-button--paper">
              Request Project Quote <ArrowRight size={15} aria-hidden="true" />
            </Link>
            <Link href="/b2b#sample" className="sanra-button sanra-button--ink">
              Request Samples
            </Link>
            {company.whatsappNumber && (
              <a
                href={whatsappHref("Hello SANRA LIVING, I have a question about materials and finishes.")}
                target="_blank"
                rel="noopener noreferrer"
                className="sanra-text-link"
              >
                Ask on WhatsApp <ArrowRight size={15} aria-hidden="true" />
              </a>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
