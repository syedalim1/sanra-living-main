import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import EditorialPageHeader from "@/components/public/EditorialPageHeader";
import MediaVideoPlayer from "@/components/public/MediaVideoPlayer";
import { getFactoryMediaSet } from "@/lib/media/factoryMedia";
import { getCachedWebsiteVisualsMap } from "@/lib/media/registry";
import { company, WORKING_HOURS, whatsappHref } from "@/lib/company";
import { SITE_NAME, SITE_URL } from "@/lib/site";

export const metadata: Metadata = {
  title: "Manufacturing Capabilities & Process | Indian Make Steel Industries",
  description:
    "Explore the steel fabrication capabilities, MIG/TIG/Arc welding, jig assembly, quality checks, and factory visit details of Indian Make Steel Industries in SIDCO Coimbatore.",
  alternates: { canonical: "/manufacturing" },
  openGraph: {
    type: "website",
    siteName: SITE_NAME,
    title: "Manufacturing Capabilities | SANRA LIVING — SIDCO Coimbatore",
    description:
      "In-house steel pipe cutting, metal frame fabrication, MIG/TIG/Arc welding, jig assembly, SS polishing, and dispatch.",
    url: `${SITE_URL}/manufacturing`,
    images: [{ url: "/og-default.png", width: 1200, height: 630, alt: "SANRA LIVING manufacturing capabilities" }],
  },
};

const IN_HOUSE_CAPABILITIES = [
  {
    name: "Steel Pipe Cutting",
    detail: "Accurate cutting of Mild Steel and Stainless Steel tubular sections to drawing lengths and mitre angles.",
  },
  {
    name: "Metal Frame Fabrication",
    detail: "Structural frame assembly for chairs, table bases, consoles, partitions, and custom fixtures.",
  },
  {
    name: "MIG Welding",
    detail: "Consistent structural welding for Mild Steel furniture frames and commercial sub-assemblies.",
  },
  {
    name: "TIG Welding",
    detail: "Clean, controlled welding for Stainless Steel frames and visible architectural joints.",
  },
  {
    name: "Arc Welding",
    detail: "Heavy-section structural steel joining where deep weld penetration is required.",
  },
  {
    name: "Drilling & Grinding",
    detail: "Precision mounting-hole preparation and smooth weld dressing on exposed frame joints.",
  },
  {
    name: "Stainless Steel Polishing",
    detail: "In-house buffing and surface dressing for brushed satin and polished SS finishes.",
  },
  {
    name: "Fabrication Jigs",
    detail: "Dedicated fixture jigs to maintain dimensional repeatability across bulk and OEM batches.",
  },
  {
    name: "Furniture Frame Assembly",
    detail: "Complete frame assembly and pairing with granite, rubberwood, plywood, or upholstered tops.",
  },
  {
    name: "Finishing Coordination",
    detail: "Coordinated surface preparation and dispatch through vetted external powder-coating or specialty finish partners.",
  },
  {
    name: "Product Packing & Dispatch",
    detail: "Protective wrapping and dispatch preparation for local Coimbatore delivery and Pan-India freight.",
  },
];

const COORDINATED_PROCESSES = [
  {
    title: "Powder Coating & Specialty Surface Coatings",
    detail: "Coordinated with external finishing facilities; batch shades and specialty finishes are confirmed during quotation.",
  },
  {
    title: "CNC / Laser Profile Cutting & Bending",
    detail: "When client drawings require intricate laser-cut screens or CNC-formed sheet profiles, work is evaluated as a drawing-based enquiry via specialized partner capacity.",
  },
  {
    title: "Stone, Wood & Upholstery Sourcing",
    detail: "Natural granite slabs, seasoned rubberwood, commercial plywood, and upholstery components are sourced and fitted to the fabricated steel frame.",
  },
];

const PROCESS_STEPS = [
  {
    step: "01",
    title: "Concept / Drawing Review",
    detail: "Receive CAD/PDF drawings, sketches, or catalogue model selections and confirm dimensions.",
  },
  {
    step: "02",
    title: "Technical Feasibility",
    detail: "Evaluate section sizes, welding access, finish sequence, and transport/handling splits.",
  },
  {
    step: "03",
    title: "Quotation & Approval",
    detail: "Issue itemized pricing with GST, material/finish notes, and estimated production timeline.",
  },
  {
    step: "04",
    title: "Cutting, Jigging & Welding",
    detail: "Pipe cutting, drilling, jig alignment, and MIG/TIG/Arc welding on the SIDCO shop floor.",
  },
  {
    step: "05",
    title: "Grinding & Finishing",
    detail: "Weld grinding, in-house SS polishing, or coordinated powder coating and top fitting.",
  },
  {
    step: "06",
    title: "Quality Checks",
    detail: "Dimensional verification, frame squareness/level check, and visual finish inspection.",
  },
  {
    step: "07",
    title: "Packing & Dispatch",
    detail: "Protective packing for Coimbatore delivery or Pan-India transport.",
  },
];

export default async function ManufacturingPage() {
  const media = getFactoryMediaSet();
  const visuals = await getCachedWebsiteVisualsMap().catch(() => null);
  const processVideo = visuals?.["manufacturing-process-video"];

  const breadcrumbJsonLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: SITE_URL },
      { "@type": "ListItem", position: 2, name: "Manufacturing", item: `${SITE_URL}/manufacturing` },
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
          { label: "Manufacturing" },
        ]}
        eyebrow="Indian Make Steel Industries · K-6, SIDCO Coimbatore"
        title="Fabrication capabilities & quality process."
        subtitle="Verified in-house steel cutting, jigged frame fabrication, MIG/TIG/Arc welding, stainless steel polishing, and assembly—paired with transparent finishing coordination."
        surface="charcoal"
        primaryAction={{
          label: "Schedule a Factory Visit",
          href: "#factory-visit",
          variant: "paper",
        }}
        secondaryAction={{
          label: "Materials & Finishes",
          href: "/materials-and-finishes",
          variant: "outline",
        }}
      />

      {/* Verified In-House Capabilities */}
      <section className="sanra-section" aria-labelledby="inhouse-heading">
        <div className="sanra-container">
          <header className="sanra-section-intro">
            <div>
              <p className="sanra-label">Verified In-House Processes</p>
              <h2 id="inhouse-heading" className="sanra-h2 mt-2">
                Core factory floor capabilities.
              </h2>
            </div>
            <p className="text-xs text-[var(--muted)] max-w-md">
              Processes carried out directly at Indian Make Steel Industries, SIDCO Industrial Estate, Kurichi, Coimbatore.
            </p>
          </header>

          <div className="sanra-app-grid">
            {IN_HOUSE_CAPABILITIES.map((cap) => (
              <div key={cap.name} className="sanra-app-item">
                <h3>{cap.name}</h3>
                <p>{cap.detail}</p>
              </div>
            ))}
          </div>

          {processVideo && processVideo.asset_url && (
            <div className="mt-12 max-w-3xl">
              <p className="sanra-label mb-3">Fabrication Process Video</p>
              <MediaVideoPlayer
                src={processVideo.asset_url}
                posterUrl={processVideo.poster_url}
                title={processVideo.title}
                caption={processVideo.caption}
                isIllustrative={
                  processVideo.provenance_type !== "ORIGINAL_SANRA_FACTORY" &&
                  processVideo.provenance_type !== "VERIFIED_SANRA_PROJECT"
                }
              />
            </div>
          )}
        </div>
      </section>

      {/* Outsourced / Coordinated Processes (Clear Distinction) */}
      <section
        className="sanra-section sanra-section--ivory sanra-section--border"
        aria-labelledby="coordinated-heading"
      >
        <div className="sanra-container">
          <header className="sanra-section-intro">
            <div>
              <p className="sanra-label">Coordinated &amp; Drawing-Dependent Processes</p>
              <h2 id="coordinated-heading" className="sanra-h2 mt-2">
                Finishing coordination &amp; specialized work.
              </h2>
            </div>
            <p className="text-xs text-[var(--muted)] max-w-md">
              We distinguish verified in-house fabrication from coordinated external finishing and drawing-dependent partner processes.
            </p>
          </header>

          <div className="sanra-grid-3">
            {COORDINATED_PROCESSES.map((item) => (
              <div key={item.title} className="border-t border-[var(--line)] pt-5">
                <h3 className="text-base font-semibold text-[var(--ink)]">{item.title}</h3>
                <p className="mt-2 text-sm text-[var(--muted)] leading-relaxed">
                  {item.detail}
                </p>
              </div>
            ))}
          </div>

          {processVideo && processVideo.asset_url && (
            <div className="mt-12 max-w-3xl">
              <p className="sanra-label mb-3">Fabrication Process Video</p>
              <MediaVideoPlayer
                src={processVideo.asset_url}
                posterUrl={processVideo.poster_url}
                title={processVideo.title}
                caption={processVideo.caption}
                isIllustrative={
                  processVideo.provenance_type !== "ORIGINAL_SANRA_FACTORY" &&
                  processVideo.provenance_type !== "VERIFIED_SANRA_PROJECT"
                }
              />
            </div>
          )}
        </div>
      </section>

      {/* Visual Manufacturing Process + Representative Media */}
      <section className="sanra-section sanra-section--border" aria-labelledby="visual-process-heading">
        <div className="sanra-container">
          <header className="sanra-section-intro">
            <div>
              <p className="sanra-label">Quality &amp; Manufacturing Process</p>
              <h2 id="visual-process-heading" className="sanra-h2 mt-2">
                Seven stages from drawing to dispatch.
              </h2>
            </div>
          </header>

          <ol className="sanra-workflow mb-14">
            {PROCESS_STEPS.map((item) => (
              <li key={item.step} className="sanra-workflow-step">
                <span className="sanra-workflow-num">{item.step}</span>
                <h3>{item.title}</h3>
                <p>{item.detail}</p>
              </li>
            ))}
          </ol>

          <div className="sanra-grid-3">
            {[
              {
                src: "/images/concepts/steel-pipe-cutting.webp",
                alt: "Representative steel pipe cutting process — not an actual SANRA factory photograph",
                title: "01 · Steel Pipe Cutting",
                note: "Representative stock visual — not a SANRA facility",
              },
              {
                src: "/images/concepts/mig-welding.webp",
                alt: "Representative MIG and arc welding process — not an actual SANRA workshop photograph",
                title: "02 · MIG & Arc Welding",
                note: "Representative stock visual — not a SANRA worker",
              },
              {
                src: media.welding.src,
                alt: media.welding.alt,
                title: "03 · TIG Welding",
                note: media.welding.label,
              },
              {
                src: "/images/concepts/metal-grinding.webp",
                alt: "Representative metal drilling and grinding process — not an actual SANRA workshop photograph",
                title: "04 · Drilling & Grinding",
                note: "Representative stock visual — not a SANRA facility",
              },
              {
                src: media.finishing.src,
                alt: media.finishing.alt,
                title: "05 · Stainless Steel Polishing",
                note: media.finishing.label,
              },
              {
                src: media.workshop.src,
                alt: media.workshop.alt,
                title: "06 · Jigs, Assembly & Packing",
                note: media.workshop.label,
              },
            ].map((item) => (
              <figure key={item.title} className="sanra-media-frame">
                <div className="relative aspect-[4/3] w-full">
                  <Image
                    src={item.src}
                    alt={item.alt}
                    fill
                    sizes="(max-width: 760px) 94vw, 31vw"
                    className="object-cover"
                  />
                  <span className="sanra-illustrative-tag absolute bottom-2.5 left-2.5">
                    Representative Visual
                  </span>
                </div>
                <figcaption className="px-1 py-3 space-y-1">
                  <strong className="block text-sm text-[var(--ink)]">{item.title}</strong>
                  <span className="block text-xs text-[var(--muted)]">{item.note}</span>
                </figcaption>
              </figure>
            ))}
          </div>

          {processVideo && processVideo.asset_url && (
            <div className="mt-12 max-w-3xl">
              <p className="sanra-label mb-3">Fabrication Process Video</p>
              <MediaVideoPlayer
                src={processVideo.asset_url}
                posterUrl={processVideo.poster_url}
                title={processVideo.title}
                caption={processVideo.caption}
                isIllustrative={
                  processVideo.provenance_type !== "ORIGINAL_SANRA_FACTORY" &&
                  processVideo.provenance_type !== "VERIFIED_SANRA_PROJECT"
                }
              />
            </div>
          )}
        </div>
      </section>

      {/* Factory Visit Enquiry Section */}
      <section
        id="factory-visit"
        className="sanra-section sanra-section--ivory sanra-section--border scroll-mt-24"
        aria-labelledby="visit-heading"
      >
        <div className="sanra-container sanra-grid-2 items-center">
          <div>
            <p className="sanra-label">Factory Visit</p>
            <h2 id="visit-heading" className="sanra-h2 mt-2">
              Visit Indian Make Steel Industries in SIDCO.
            </h2>
            <p className="sanra-lead mt-4">
              Architects, interior designers, contractors, and procurement teams are welcome to visit our Coimbatore facility by appointment to inspect weld quality, frame gauges, and material samples.
            </p>
            <div className="mt-6 space-y-2 text-sm text-[var(--muted)]">
              <p>
                <strong className="text-[var(--ink)]">Address:</strong> {company.address}
              </p>
              <p>
                <strong className="text-[var(--ink)]">Hours:</strong> {WORKING_HOURS}
              </p>
              <p>
                <strong className="text-[var(--ink)]">Phone:</strong> {company.phone}
              </p>
            </div>
          </div>

          <div className="border border-[var(--line)] bg-[var(--chalk)] p-6 sm:p-8 space-y-5">
            <h3 className="sanra-h3">Book an appointment</h3>
            <p className="text-sm text-[var(--muted)] leading-relaxed">
              Share your preferred date, team size, and the products or custom fabrication scope you wish to review.
            </p>
            <div className="sanra-actions">
              <Link href="/request-project-quote" className="sanra-button sanra-button--rust">
                Request Factory Visit <ArrowRight size={15} aria-hidden="true" />
              </Link>
              {company.whatsappNumber && (
                <a
                  href={whatsappHref(
                    "Hello SANRA LIVING, I would like to schedule a factory visit at SIDCO Kurichi, Coimbatore."
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="sanra-text-link"
                >
                  Coordinate on WhatsApp <ArrowUpRight size={15} aria-hidden="true" />
                </a>
              )}
            </div>
          </div>

          {processVideo && processVideo.asset_url && (
            <div className="mt-12 max-w-3xl">
              <p className="sanra-label mb-3">Fabrication Process Video</p>
              <MediaVideoPlayer
                src={processVideo.asset_url}
                posterUrl={processVideo.poster_url}
                title={processVideo.title}
                caption={processVideo.caption}
                isIllustrative={
                  processVideo.provenance_type !== "ORIGINAL_SANRA_FACTORY" &&
                  processVideo.provenance_type !== "VERIFIED_SANRA_PROJECT"
                }
              />
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
