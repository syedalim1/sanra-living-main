import fs from "node:fs";
import path from "node:path";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ArrowUpRight, Download } from "lucide-react";
import EditorialPageHeader from "@/components/public/EditorialPageHeader";
import ProjectCard from "@/components/public/ProjectCard";
import PublishedProjectsPreview from "@/components/public/PublishedProjectsPreview";
import TradeEnquiryForm from "@/components/b2b/TradeEnquiryForm";
import { company, whatsappHref, WORKING_HOURS } from "@/lib/company";
import { SITE_NAME, SITE_URL } from "@/lib/site";

export const metadata: Metadata = {
  title: "Architects & Interior Designers Trade Partnership | SANRA LIVING",
  description:
    "Your manufacturing partner behind every design. Factory-direct custom steel fabrication, architectural interior metalwork, and commercial furniture for architects, interior designers, and fit-out contractors in Coimbatore and India.",
  alternates: { canonical: "/architects-interior-designers" },
  openGraph: {
    type: "website",
    siteName: SITE_NAME,
    title: "Architects & Interior Designers | SANRA LIVING",
    description:
      "Your manufacturing partner behind every design. Drawing-based steel fabrication and commercial furniture manufacturing at SIDCO Coimbatore.",
    url: `${SITE_URL}/architects-interior-designers`,
    images: [
      {
        url: "/og-default.png",
        width: 1200,
        height: 630,
        alt: "SANRA LIVING — Manufacturing partner for architects and interior designers",
      },
    ],
  },
};

const COMPANY_PROFILE_PUBLIC_PATH = "/documents/sanra-company-profile.pdf";

function hasCompanyProfileDocument(): boolean {
  try {
    return fs.existsSync(
      path.join(process.cwd(), "public", "documents", "sanra-company-profile.pdf")
    );
  } catch {
    return false;
  }
}

const TARGET_AUDIENCES = [
  "Architects",
  "Interior Designers",
  "Design Studios",
  "Interior Execution Companies",
  "Project Consultants",
  "Fit-Out Contractors",
  "Furniture Designers",
];

const WORKFLOW_STEPS = [
  {
    step: "01",
    title: "Concept / Drawing",
    detail: "Share PDF elevations, DWG/DXF/SketchUp files, or dimensioned reference sketches.",
  },
  {
    step: "02",
    title: "Feasibility Review",
    detail: "We evaluate section sizes, joinery tolerances, finish practicality, and transport splits.",
  },
  {
    step: "03",
    title: "Itemized Quotation",
    detail: "Clear commercial pricing with GST, material/finish notes, and estimated production window.",
  },
  {
    step: "04",
    title: "Fabrication",
    detail: "Mild Steel and Stainless Steel cutting, forming, and MIG/TIG welding at SIDCO Coimbatore.",
  },
  {
    step: "05",
    title: "Finishing",
    detail: "Powder coating, brushed/satin SS polishing, and stone or wood top pairing.",
  },
  {
    step: "06",
    title: "Quality Checks",
    detail: "Dimensional inspection, weld check, and finish verification prior to packing.",
  },
  {
    step: "07",
    title: "Dispatch",
    detail: "Protective packing for local Coimbatore delivery or Pan-India freight transport.",
  },
];

const APPLICATIONS = [
  {
    title: "Architectural Interior Metalwork",
    detail: "Interior metal partitions, balustrade frames, console structures, and custom metal accents.",
    href: "/services/architectural-interior-metalwork",
  },
  {
    title: "Custom Steel Furniture",
    detail: "Bespoke dining tables, cafe seating, banquet tables, and coordinated project sets.",
    href: "/services/custom-steel-furniture-manufacturing",
  },
  {
    title: "Table Bases & Furniture Frames",
    detail: "Pedestal bases, conference underframes, and reinforced granite-ready steel structures.",
    href: "/services/custom-table-bases-and-furniture-frames",
  },
  {
    title: "Retail Fixtures & Shelving",
    detail: "Garment racks, perimeter frames, open shelving, and showroom display units.",
    href: "/services/retail-display-fixtures",
  },
  {
    title: "Console & Counter Substructures",
    detail: "Steel frames for hospitality bars, reception desks, and millwork counters.",
    href: "/services/custom-console-and-counter-frames",
  },
  {
    title: "Interior Project Components",
    detail: "Consolidated vanity frames, mirror surrounds, bench legs, and mounting brackets.",
    href: "/services/metal-components-for-interior-projects",
  },
];

const ARCHITECT_FAQS = [
  {
    q: "Does SANRA LIVING offer interior design services or compete with our studio?",
    a: "No. SANRA LIVING (manufactured by Indian Make Steel Industries) is strictly a manufacturing and fabrication partner. We do not offer interior design consultancy or turnkey interior contracting, ensuring our interests stay aligned with design studios.",
  },
  {
    q: "Are prototypes or physical samples free of charge?",
    a: "Material swatches and standard frame sample requests can be submitted through our B2B Sample Desk. Custom one-off prototypes are quoted based on drawing complexity, material cost, and feasibility.",
  },
  {
    q: "Do you provide structural engineering stamps or on-site installation?",
    a: "We fabricate to client-supplied drawings and dimensions. Certified structural engineering calculations and on-site civil/carpentry installation remain the responsibility of the project architect or site contractor.",
  },
  {
    q: "Can we request white-label manufacturing or project confidentiality?",
    a: "Yes. White-label/OEM manufacturing and project confidentiality requests can be indicated in the trade enquiry form below and are handled subject to mutually agreed commercial terms.",
  },
  {
    q: "How do we schedule a factory visit in Coimbatore?",
    a: `Visits to K-6, SIDCO Industrial Estate, Kurichi, Coimbatore (${WORKING_HOURS}) can be scheduled via the trade enquiry form or our WhatsApp Factory Desk.`,
  },
];

export default function ArchitectsInteriorDesignersPage() {
  const showCompanyProfile = hasCompanyProfileDocument();

  const breadcrumbJsonLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: SITE_URL },
      {
        "@type": "ListItem",
        position: 2,
        name: "Architects & Designers",
        item: `${SITE_URL}/architects-interior-designers`,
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

      {/* 1. Premium Architectural Hero */}
      <EditorialPageHeader
        breadcrumbs={[
          { label: "Home", href: "/" },
          { label: "Architects & Interior Designers" },
        ]}
        eyebrow="SANRA Trade Partnership · Indian Make Steel Industries"
        title="Your Manufacturing Partner Behind Every Design."
        subtitle="Factory-direct custom steel fabrication, architectural interior metalwork, and commercial furniture manufacturing for architects, interior designers, design studios, fit-out contractors, and furniture designers."
        surface="charcoal"
        primaryAction={{
          label: "Submit Your Design",
          href: "#trade-enquiry",
          variant: "paper",
        }}
        secondaryAction={{
          label: "Request Trade Pricing",
          href: "/b2b#bulk",
          variant: "outline",
        }}
      />

      {/* Target Users & Quick CTAs Strip */}
      <section className="border-b border-[var(--line)] bg-[var(--ivory)] py-6">
        <div className="sanra-container flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="flex flex-wrap gap-x-5 gap-y-2 text-xs font-semibold text-[var(--ink)]">
            {TARGET_AUDIENCES.map((aud) => (
              <span key={aud}>{aud}</span>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-4 shrink-0">
            <a href="#trade-enquiry" className="sanra-text-link">
              Discuss a Project
            </a>
            <a
              href="/api/resources/project-brief-checklist"
              download
              className="sanra-text-link"
            >
              Project Brief Checklist
            </a>
            <Link href="/knowledge" className="sanra-text-link">
              Knowledge Centre
            </Link>
            <a
              href={whatsappHref(
                "Hello SANRA LIVING, I would like to schedule a factory visit at SIDCO Coimbatore."
              )}
              target="_blank"
              rel="noopener noreferrer"
              className="sanra-text-link"
            >
              Schedule a Factory Visit
            </a>
            {showCompanyProfile && (
              <a
                href={COMPANY_PROFILE_PUBLIC_PATH}
                download
                className="sanra-button sanra-button--ink"
              >
                <Download size={14} aria-hidden="true" />
                Download Company Profile
              </a>
            )}
          </div>
        </div>
      </section>

      {/* 2. Factory-Direct Partnership Model + Visual Collaboration Strip */}
      <section className="sanra-section" aria-labelledby="partnership-heading">
        <div className="sanra-container space-y-12">
          <div className="sanra-grid-2">
            <div>
              <p className="sanra-label">02 · Partnership Model</p>
              <h2 id="partnership-heading" className="sanra-h2 mt-2">
                Factory-direct execution. Zero design competition.
              </h2>
            </div>
            <div className="space-y-4 text-sm text-[var(--muted)] leading-relaxed">
              <p>
                Architects and interior design firms need a fabrication partner who respects section proportions, finish consistency, and site schedules—without acting as a competing design agency.
              </p>
              <p>
                SANRA LIVING, manufactured by Indian Make Steel Industries at SIDCO Industrial Estate, Coimbatore, operates strictly as a production and fabrication partner. You bring the design intent; we handle material fabrication, surface finishing, and factory dispatch.
              </p>
            </div>
          </div>

          <div className="sanra-grid-4">
            <ProjectCard
              imageSrc="/images/concepts/architectural-drawings.webp"
              imageAlt="Illustrative architectural drawings and elevation documentation"
              eyebrow="Drawings & BOQ"
              title="Elevation & CAD Review"
              meta="Translate 2D/3D studio drawings into fabricable shop tolerances"
              href="#trade-enquiry"
              isIllustrative
            />
            <ProjectCard
              imageSrc="/images/concepts/brushed-stainless-steel-finish.webp"
              imageAlt="Illustrative brushed stainless steel finish palette"
              eyebrow="Material Palettes"
              title="Finish & Swatch Evaluation"
              meta="MS powder coats, brushed/polished SS, granite & timber pairings"
              href="/materials-and-finishes"
              isIllustrative
            />
            <ProjectCard
              imageSrc="/images/concepts/metal-joinery-detail.webp"
              imageAlt="Illustrative welded architectural steel joinery detail"
              eyebrow="Metalwork Details"
              title="Clean Welded Joinery"
              meta="Tubular and box-section frame detailing for visible interiors"
              href="/services/architectural-interior-metalwork"
              isIllustrative
            />
            <ProjectCard
              imageSrc="/images/concepts/fabrication-jig-assembly.webp"
              imageAlt="Representative fabrication workshop and jig assembly"
              eyebrow="Collaboration"
              title="Repeatable Batch Production"
              meta="Jigged assembly for hospitality, retail, and OEM rollouts"
              href="/manufacturing"
              isIllustrative
            />
          </div>
        </div>
      </section>

      {/* 3. Drawing-Based Fabrication Workflow */}
      <section
        className="sanra-section sanra-section--ivory sanra-section--border"
        aria-labelledby="trade-workflow-heading"
      >
        <div className="sanra-container">
          <header className="sanra-section-intro">
            <div>
              <p className="sanra-label">03 · Drawing-Based Workflow</p>
              <h2 id="trade-workflow-heading" className="sanra-h2 mt-2">
                From architectural drawing to factory dispatch.
              </h2>
            </div>
          </header>

          <ol className="sanra-workflow">
            {WORKFLOW_STEPS.map((item) => (
              <li key={item.step} className="sanra-workflow-step">
                <span className="sanra-workflow-num">{item.step}</span>
                <h3>{item.title}</h3>
                <p>{item.detail}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* 4. Custom Furniture & Metalwork Applications */}
      <section className="sanra-section sanra-section--border" aria-labelledby="trade-apps-heading">
        <div className="sanra-container">
          <header className="sanra-section-intro">
            <div>
              <p className="sanra-label">04 · Applications</p>
              <h2 id="trade-apps-heading" className="sanra-h2 mt-2">
                Metalwork &amp; furniture scopes we fabricate.
              </h2>
            </div>
            <Link href="/services" className="sanra-text-link">
              All 13 fabrication services <ArrowUpRight size={15} aria-hidden="true" />
            </Link>
          </header>

          <div className="sanra-app-grid">
            {APPLICATIONS.map((app) => (
              <div key={app.title} className="sanra-app-item">
                <h3>
                  <Link href={app.href} className="hover:text-[var(--rust)] transition-colors">
                    {app.title}
                  </Link>
                </h3>
                <p>{app.detail}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 5–12. Trade Capabilities Grid (Materials, Samples, Bulk, Quotes, BOQ, White-Label, NDA, Coordination) */}
      <section
        className="sanra-section sanra-section--ivory sanra-section--border"
        aria-labelledby="trade-specs-heading"
      >
        <div className="sanra-container">
          <header className="sanra-section-intro">
            <div>
              <p className="sanra-label">05 – 12 · Trade Specifications &amp; Commercial Terms</p>
              <h2 id="trade-specs-heading" className="sanra-h2 mt-2">
                Structured for studios, contractors &amp; brands.
              </h2>
            </div>
          </header>

          <div className="sanra-grid-2">
            <div className="border-t border-[var(--line)] pt-5">
              <p className="sanra-label">05 · Material &amp; Finish Selection</p>
              <p className="mt-2 text-sm text-[var(--muted)] leading-relaxed">
                Fabricate in Mild Steel (powder-coated matte, charcoal, or project-specific shades) and Stainless Steel (brushed, satin, or polished), paired with natural granite, rubberwood, plywood, or upholstery.{" "}
                <Link href="/materials-and-finishes" className="underline underline-offset-4 text-[var(--ink)]">
                  Explore materials &amp; finishes
                </Link>
                .
              </p>
            </div>

            <div className="border-t border-[var(--line)] pt-5">
              <p className="sanra-label">06 · Prototype &amp; Sample Enquiries</p>
              <p className="mt-2 text-sm text-[var(--muted)] leading-relaxed">
                Request material swatches or frame samples via our{" "}
                <Link href="/b2b#sample" className="underline underline-offset-4 text-[var(--ink)]">
                  B2B Sample Request Desk
                </Link>
                . Custom one-off prototypes are evaluated and quoted subject to drawing feasibility.
              </p>
            </div>

            <div className="border-t border-[var(--line)] pt-5">
              <p className="sanra-label">07 · Bulk &amp; Repeat-Order Manufacturing</p>
              <p className="mt-2 text-sm text-[var(--muted)] leading-relaxed">
                Standardized jig production supports multi-unit hospitality, institutional, and retail rollouts. Access instant bulk sheets in our{" "}
                <Link href="/b2b#bulk" className="underline underline-offset-4 text-[var(--ink)]">
                  Trade &amp; Bulk Portal
                </Link>
                .
              </p>
            </div>

            <div className="border-t border-[var(--line)] pt-5">
              <p className="sanra-label">08 · Project-Specific Quotations</p>
              <p className="mt-2 text-sm text-[var(--muted)] leading-relaxed">
                Itemized factory-direct quotations aligned to your BOQ line items, with GST commercial invoicing and clear lead-time estimates.
              </p>
            </div>

            <div className="border-t border-[var(--line)] pt-5">
              <p className="sanra-label">09 · Drawing &amp; BOQ Submission</p>
              <p className="mt-2 text-sm text-[var(--muted)] leading-relaxed">
                Share links to PDF elevations, CAD/DWG/SketchUp files, or room schedules in the enquiry form below—or{" "}
                <Link href="/b2b#cad" className="underline underline-offset-4 text-[var(--ink)]">
                  request CAD references
                </Link>
                {" "}from our trade desk.
              </p>
            </div>

            <div className="border-t border-[var(--line)] pt-5">
              <p className="sanra-label">10 · White-Label Manufacturing (Subject to Agreement)</p>
              <p className="mt-2 text-sm text-[var(--muted)] leading-relaxed">
                OEM and white-label steel furniture or frame production for furniture brands and dealers is available subject to MOQ, jigging feasibility, and commercial agreement.
              </p>
            </div>

            <div className="border-t border-[var(--line)] pt-5">
              <p className="sanra-label">11 · Project Confidentiality (Subject to Agreed Terms)</p>
              <p className="mt-2 text-sm text-[var(--muted)] leading-relaxed">
                Client drawings and proprietary product designs can be treated under mutually agreed confidentiality / NDA terms upon request prior to file review.
              </p>
            </div>

            <div className="border-t border-[var(--line)] pt-5">
              <p className="sanra-label">12 · Coordination &amp; Delivery Requirements</p>
              <p className="mt-2 text-sm text-[var(--muted)] leading-relaxed">
                Please confirm elevator/stairwell access limits so large frames can be split into bolted knock-down sections. We pack for local Coimbatore delivery and Pan-India freight; site installation remains with your contractor.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 13. Relevant Concept Gallery (Illustrative) */}
      <section className="sanra-section sanra-section--border" aria-labelledby="trade-concepts-heading">
        <div className="sanra-container">
          <header className="sanra-section-intro">
            <div>
              <p className="sanra-label">13 · Illustrative Concept Gallery</p>
              <h2 id="trade-concepts-heading" className="sanra-h2 mt-2">
                Structural &amp; finish reference studies.
              </h2>
            </div>
            <p className="text-xs text-[var(--muted)] max-w-md">
              Visual studies below are marked illustrative to distinguish fabrication references from completed client installations.
            </p>
          </header>

          <div className="sanra-grid-2">
            <ProjectCard
              imageSrc="/images/concepts/architectural-steel-glass-partition.webp"
              imageAlt="Illustrative architectural steel and glass partition divider"
              eyebrow="Illustrative Reference · Interior Metalwork"
              title="Architectural Steel &amp; Glass Partition Framing"
              meta="Drawing-based MS &amp; SS framing for studio and commercial interiors"
              href="#trade-enquiry"
              isIllustrative
            />
            <ProjectCard
              imageSrc="/images/concepts/staircase-metalwork.webp"
              imageAlt="Illustrative architectural steel staircase metalwork"
              eyebrow="Illustrative Reference · Staircase Metalwork"
              title="Custom Steel Staircase &amp; Balustrade Framing"
              meta="Evaluated from architectural elevations and site tolerances"
              href="#trade-enquiry"
              isIllustrative
            />
          </div>
        </div>
      </section>

      {/* 14. Verified Project References */}
      <Suspense fallback={null}>
        <PublishedProjectsPreview />
      </Suspense>

      {/* 15. Architect-Focused FAQs */}
      <section className="sanra-section sanra-section--ivory sanra-section--border" aria-labelledby="trade-faq-heading">
        <div className="sanra-container">
          <header className="sanra-section-intro">
            <div>
              <p className="sanra-label">15 · Architect &amp; Trade FAQs</p>
              <h2 id="trade-faq-heading" className="sanra-h2 mt-2">
                Working with Indian Make Steel Industries.
              </h2>
            </div>
          </header>

          <div className="sanra-faq-list">
            {ARCHITECT_FAQS.map((item) => (
              <details key={item.q} className="sanra-faq-item">
                <summary>{item.q}</summary>
                <p>{item.a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* 16. Direct Trade Enquiry Form */}
      <section
        id="trade-enquiry"
        className="sanra-section sanra-section--border scroll-mt-24"
        aria-labelledby="trade-enquiry-heading"
      >
        <div className="sanra-container sanra-grid-2 items-start">
          <div>
            <p className="sanra-label">16 · Direct Trade Enquiry</p>
            <h2 id="trade-enquiry-heading" className="sanra-h2 mt-2">
              Submit your design or BOQ.
            </h2>
            <p className="sanra-lead mt-4">
              Share your project details, drawing links, and material preferences directly with our SIDCO Coimbatore fabrication desk.
            </p>
            <div className="mt-8 border-t border-[var(--line)] pt-6 space-y-3 text-xs text-[var(--muted)]">
              <p>
                <strong className="text-[var(--ink)]">Factory Address:</strong> {company.address}
              </p>
              <p>
                <strong className="text-[var(--ink)]">Factory Desk:</strong> {company.phone} · {company.email}
              </p>
              <p>
                <strong className="text-[var(--ink)]">Visiting Hours:</strong> {WORKING_HOURS}
              </p>
            </div>
          </div>

          <div className="bg-[var(--ivory)] border border-[var(--line)] p-6 sm:p-8">
            <TradeEnquiryForm whatsappNumber={company.whatsappNumber} />
          </div>
        </div>
      </section>
    </div>
  );
}
