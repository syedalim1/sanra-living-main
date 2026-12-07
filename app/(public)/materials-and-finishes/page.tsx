import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import EditorialPageHeader from "@/components/public/EditorialPageHeader";
import { company, whatsappHref } from "@/lib/company";
import { SITE_NAME, SITE_URL } from "@/lib/site";

export const metadata: Metadata = {
  title: "Materials & Finishes Guide | Mild Steel, Stainless Steel, Granite & Wood | SANRA LIVING",
  description:
    "Compare Mild Steel, Stainless Steel, Rubberwood, Plywood, and Natural Granite for commercial furniture and architectural metalwork, plus powder-coated and brushed/polished SS finishes.",
  alternates: { canonical: "/materials-and-finishes" },
  openGraph: {
    type: "website",
    siteName: SITE_NAME,
    title: "Materials & Finishes | SANRA LIVING Coimbatore",
    description:
      "Practical material selection guide for Mild Steel, Stainless Steel, Granite, Rubberwood, Plywood, and surface finishes.",
    url: `${SITE_URL}/materials-and-finishes`,
    images: [{ url: "/og-default.png", width: 1200, height: 630, alt: "SANRA LIVING materials and finishes" }],
  },
};

const MATERIALS = [
  {
    name: "Mild Steel (MS)",
    role: "Structural Frame & Interior Metalwork",
    applications: "Indoor cafes, restaurants, offices, retail fixtures, interior partitions, console frames.",
    considerations:
      "Offers high structural rigidity and clean welded edges at an economical cost. Requires protective powder coating and is best suited to dry indoor or covered environments.",
    catalogueHref: "/products?material=MS",
  },
  {
    name: "Stainless Steel (SS)",
    role: "Corrosion-Resistant Structural Frame",
    applications: "Industrial canteens, hostel mess halls, commercial kitchens, wet-wash dining areas, handrails.",
    considerations:
      "Resistant to rust and frequent wet mopping without relying on paint. Grade selection (e.g., SS 202 vs. SS 304) depends on moisture exposure and budget—confirmed during quotation.",
    catalogueHref: "/products?material=SS",
  },
  {
    name: "Natural Granite",
    role: "Heavy-Duty Tabletop Surface",
    applications: "High-traffic restaurant dining tables, hostel & industrial canteen tables, hotel service counters.",
    considerations:
      "Scratch-resistant, heat-resistant, and easy to sanitize. Requires reinforced steel underframes and proper edge/support detailing due to slab weight.",
    catalogueHref: "/collections/granite-dining-tables",
  },
  {
    name: "Seasoned Rubberwood",
    role: "Warm Timber Seat & Tabletop Surface",
    applications: "Cafes, boutique restaurants, executive dining, and residential steel-and-wood furniture.",
    considerations:
      "Provides natural wood grain warmth paired with welded steel frames. Best for indoor climate-controlled or covered spaces.",
  },
  {
    name: "Commercial Plywood (with Laminate / Veneer)",
    role: "Cost-Effective Engineered Tabletop",
    applications: "Offices, study tables, food courts, and custom retail display plinths.",
    considerations:
      "Lighter than stone, versatile for laminate colour matching, and practical for large-span or knock-down commercial tables.",
  },
  {
    name: "Project-Specific Approved Materials",
    role: "Glass, Solid Surface & Custom Infills",
    applications: "Interior partitions (fluted/toughened glass frames), custom counters, and architect-specified shelving.",
    considerations:
      "Evaluated on a drawing-based enquiry basis. Often we fabricate the precision steel frame while your site contractor installs fragile glazing or stone.",
  },
];

const FINISHES = [
  {
    name: "Powder-Coated Mild Steel",
    status: "Coordinated Finishing Process",
    detail:
      "Matte black, charcoal, industrial grey, or project-specific RAL shades applied over prepared MS frames for uniform commercial durability.",
  },
  {
    name: "Brushed / Satin Stainless Steel",
    status: "In-House SS Polishing",
    detail:
      "Directional matte grain finish that conceals minor everyday fingerprints and scratches—preferred for canteens and architectural interiors.",
  },
  {
    name: "Polished / Mirror Stainless Steel",
    status: "In-House SS Polishing",
    detail:
      "Bright reflective finish suited to traditional dining rooms, hospitality accents, and easy-wipe food service units.",
  },
  {
    name: "Custom Finish Enquiries",
    status: "Drawing-Based · Subject to Feasibility",
    detail:
      "Specialty metallic tones, PVD coatings, or custom patinas are evaluated per project quantity, external vendor availability, and physical sample sign-off.",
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
        eyebrow="Specification Reference · SANRA LIVING"
        title="Materials & finishes built for commercial life."
        subtitle="Select the right frame metal, surface pairing, and finish for your environment—from dry indoor hospitality and retail spaces to wet-wash institutional canteens."
        surface="ivory"
        primaryAction={{
          label: "Request Material Samples",
          href: "/b2b#sample",
          variant: "rust",
        }}
        secondaryAction={{
          label: "Discuss Custom Finishes",
          href: "/request-project-quote",
          variant: "link",
        }}
      />

      {/* Materials Comparison */}
      <section className="sanra-section" aria-labelledby="materials-guide-heading">
        <div className="sanra-container">
          <header className="sanra-section-intro">
            <div>
              <p className="sanra-label">Structural &amp; Surface Materials</p>
              <h2 id="materials-guide-heading" className="sanra-h2 mt-2">
                Practical material selection considerations.
              </h2>
            </div>
          </header>

          <div className="sanra-grid-2">
            {MATERIALS.map((mat) => (
              <article key={mat.name} className="border-t border-[var(--line)] pt-6 pb-4">
                <p className="sanra-label">{mat.role}</p>
                <h3 className="sanra-h3 mt-2">{mat.name}</h3>
                <p className="mt-3 text-sm text-[var(--ink)]">
                  <strong>Suitable Applications:</strong> {mat.applications}
                </p>
                <p className="mt-2 text-sm text-[var(--muted)] leading-relaxed">
                  <strong>Selection Notes:</strong> {mat.considerations}
                </p>
                {mat.catalogueHref && (
                  <Link href={mat.catalogueHref} className="sanra-text-link mt-4">
                    Browse matching catalogue <ArrowUpRight size={15} aria-hidden="true" />
                  </Link>
                )}
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* Finishes */}
      <section
        className="sanra-section sanra-section--ivory sanra-section--border"
        aria-labelledby="finishes-guide-heading"
      >
        <div className="sanra-container">
          <header className="sanra-section-intro">
            <div>
              <p className="sanra-label">Surface Finishes</p>
              <h2 id="finishes-guide-heading" className="sanra-h2 mt-2">
                In-house &amp; coordinated finishing options.
              </h2>
            </div>
            <Link href="/manufacturing" className="sanra-text-link">
              View manufacturing processes <ArrowUpRight size={15} aria-hidden="true" />
            </Link>
          </header>

          <div className="sanra-grid-2">
            {FINISHES.map((fin) => (
              <div key={fin.name} className="border-t border-[var(--line)] pt-5">
                <p className="sanra-label">{fin.status}</p>
                <h3 className="sanra-h3 mt-2">{fin.name}</h3>
                <p className="mt-2 text-sm text-[var(--muted)] leading-relaxed">
                  {fin.detail}
                </p>
              </div>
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
            <Link href="/b2b#sample" className="sanra-button sanra-button--paper">
              Request Sample <ArrowRight size={15} aria-hidden="true" />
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
