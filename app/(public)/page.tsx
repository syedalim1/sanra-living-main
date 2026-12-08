import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import { Suspense } from "react";
import { ArrowRight, ArrowUpRight, Factory, Layers, ReceiptIndianRupee, Truck } from "lucide-react";
import FeaturedRange from "@/components/public/FeaturedRange";
import PublishedProjectsPreview from "@/components/public/PublishedProjectsPreview";
import ServiceCard from "@/components/public/ServiceCard";
import ProjectCard from "@/components/public/ProjectCard";
import { company, whatsappHref, SOCIAL } from "@/lib/company";
import { getCachedWebsiteVisualsMap, resolveVisualSlot } from "@/lib/media/registry";
import {
  getCachedPublicSets,
  getPublicCatalogProducts,
} from "@/lib/catalog/publicCatalogService";
import { SITE_NAME, SITE_URL } from "@/lib/site";

const HOME_TITLE = "Custom Metal Fabrication Coimbatore | SANRA LIVING";
const HOME_DESCRIPTION =
  "Custom MS and stainless steel fabrication, architectural metalwork and commercial furniture manufacturing for architects and interior designers in Coimbatore.";

export const metadata: Metadata = {
  title: HOME_TITLE,
  description: HOME_DESCRIPTION,
  alternates: { canonical: SITE_URL },
  openGraph: {
    type: "website",
    siteName: SITE_NAME,
    locale: "en_IN",
    title: HOME_TITLE,
    description: HOME_DESCRIPTION,
    url: SITE_URL,
    images: [
      {
        url: "/og-default.png",
        width: 1200,
        height: 630,
        alt: "SANRA LIVING — Architectural metalwork and custom steel fabrication in SIDCO Coimbatore",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: HOME_TITLE,
    description: HOME_DESCRIPTION,
    images: ["/og-default.png"],
  },
};

const credibilityItems = [
  {
    title: "Indian Make Steel Industries",
    detail: "K-6, SIDCO Industrial Estate, Coimbatore",
    icon: Factory,
  },
  {
    title: "Mild Steel & Stainless Steel",
    detail: "Cut, welded & finished in-house",
    icon: Layers,
  },
  {
    title: "GST Commercial Invoicing",
    detail: "Project, bulk & OEM billing",
    icon: ReceiptIndianRupee,
  },
  {
    title: "Pan-India Dispatch",
    detail: "Coimbatore, Tamil Nadu & India-wide",
    icon: Truck,
  },
];

const visualServices = [
  {
    index: "01",
    title: "Architectural Interior Metalwork",
    description:
      "Drawing-driven partitions, balustrade frames, staircase metalwork, and architectural steel accents for design studios.",
    specNote: "Drawing-based enquiry · Subject to technical feasibility",
    href: "/services/architectural-interior-metalwork",
    ctaLabel: "Explore metalwork",
    imageSrc: "/images/concepts/architectural-steel-glass-partition.webp",
    imageAlt: "Illustrative architectural steel and glass partition framing",
    isIllustrative: true,
  },
  {
    index: "02",
    title: "Custom Metal Fabrication",
    description:
      "Bespoke Mild Steel and Stainless Steel assemblies fabricated from architectural drawings, CAD files, and project BOQs.",
    specNote: "Economy, Standard & Heavy Duty frame builds",
    href: "/services/custom-metal-fabrication",
    ctaLabel: "Explore fabrication",
    imageSrc: "/images/concepts/fabrication-jig-assembly.webp",
    imageAlt: "Representative steel frame fabrication jig and assembly",
    isIllustrative: true,
  },
  {
    index: "03",
    title: "Retail Fixtures & Shelving",
    description:
      "Boutique garment racks, open steel shelving systems, and reception counter frames built for brand rollouts.",
    specNote: "Consistent batch finishing · Flat-pack options",
    href: "/services/retail-display-fixtures",
    ctaLabel: "Explore retail fixtures",
    imageSrc: "/images/concepts/custom-retail-metal-display-fixture.webp",
    imageAlt: "Illustrative boutique retail display fixtures and garment racks",
    isIllustrative: true,
  },
  {
    index: "04",
    title: "Commercial & OEM Furniture",
    description:
      "Custom steel-and-wood dining furniture, table bases, and repeatable white-label frames for hospitality and brands.",
    specNote: "Factory-direct batch production · GST invoicing",
    href: "/services/commercial-furniture-manufacturing",
    ctaLabel: "Explore commercial & OEM",
    imageSrc: "/images/concepts/steel-wood-furniture.webp",
    imageAlt: "Illustrative commercial steel and wood furniture concept",
    isIllustrative: true,
  },
];

const applicationGallery = [
  {
    imageSrc: "/images/concepts/metal-room-divider.webp",
    imageAlt: "Illustrative architectural metal screen and room divider",
    eyebrow: "Partitions & Screens",
    title: "Decorative Metal Dividers & Screens",
    meta: "Slim welded MS & SS framing for residential, office, and hospitality zoning",
    href: "/services/decorative-metal-partitions",
  },
  {
    imageSrc: "/images/concepts/staircase-metalwork.webp",
    imageAlt: "Illustrative architectural steel staircase metalwork",
    eyebrow: "Staircases & Railings",
    title: "Architectural Staircase & Balustrade Frames",
    meta: "Drawing-based steel handrails and staircase metalwork",
    href: "/services/architectural-interior-metalwork",
  },
  {
    imageSrc: "/images/concepts/console-counter-frame.webp",
    imageAlt: "Illustrative hotel reception console and counter structure",
    eyebrow: "Counters & Consoles",
    title: "Reception, Bar & Console Substructures",
    meta: "Rigid steel underframes for stone, timber, and millwork cladding",
    href: "/services/custom-console-and-counter-frames",
  },
];

const conceptGallery = [
  {
    imageSrc: "/images/concepts/hospitality-interior.webp",
    imageAlt: "Illustrative contemporary hospitality dining room interior",
    eyebrow: "Illustrative Concept · Hospitality",
    title: "Hospitality Dining & Interior Metalwork",
    meta: "Custom steel framing paired with natural timber and stone surfaces",
    href: "/projects",
  },
  {
    imageSrc: "/images/concepts/retail-shelving-system.webp",
    imageAlt: "Illustrative metal shelving assembly and display frame",
    eyebrow: "Illustrative Concept · Shelving",
    title: "Open-Frame Architectural Metal Shelving",
    meta: "Modular welded steel shelving for showrooms, cafes, and residences",
    href: "/services/metal-shelving-and-display-frames",
  },
];

const workflowSteps = [
  {
    step: "01",
    title: "Concept / Drawing",
    detail: "Share PDF elevations, DWG/DXF/SketchUp files, or BOQ schedules.",
  },
  {
    step: "02",
    title: "Feasibility",
    detail: "Review section sizes, tolerances, joinery, and finish practicality.",
  },
  {
    step: "03",
    title: "Quotation",
    detail: "Itemized commercial pricing with GST and estimated lead time.",
  },
  {
    step: "04",
    title: "Fabrication",
    detail: "Pipe cutting, jig alignment, and MIG/TIG/Arc welding at SIDCO.",
  },
  {
    step: "05",
    title: "Finishing",
    detail: "SS polishing, coordinated powder coating, and top fitting.",
  },
  {
    step: "06",
    title: "Quality Checks",
    detail: "Dimensional, squareness, weld, and finish inspection.",
  },
  {
    step: "07",
    title: "Dispatch",
    detail: "Protective packing for Coimbatore delivery or Pan-India freight.",
  },
];

const industries = [
  { title: "Residential interiors", detail: "Bespoke partitions, consoles, and staircase metalwork", href: "/services/architectural-interior-metalwork" },
  { title: "Commercial interiors", detail: "Lobby metalwork, feature frames, and custom seating", href: "/industries/offices" },
  { title: "Hospitality", detail: "Hotel dining, reception frames, and banquet seating", href: "/industries/hotels" },
  { title: "Retail showrooms", detail: "Garment racks, perimeter frames, and shelving", href: "/services/retail-display-fixtures" },
  { title: "Restaurants and cafes", detail: "Dining tables, pedestal bases, and commercial chairs", href: "/industries/restaurants" },
  { title: "Offices", detail: "Workstations, breakout tables, and metal dividers", href: "/industries/offices" },
  { title: "Institutions", detail: "Schools, colleges, hostels, and industrial canteens", href: "/industries/schools-and-colleges" },
  { title: "Furniture brands", detail: "OEM steel frames, components, and white-label runs", href: "/services/oem-metal-furniture-manufacturing" },
];

const catalogueLinks = [
  { label: "All Furniture", href: "/products" },
  { label: "Steel Chairs", href: "/collections/steel-chairs" },
  { label: "Steel Tables", href: "/collections/steel-tables" },
  { label: "Granite Dining Tables", href: "/collections/granite-dining-tables" },
  { label: "Configurable Sets", href: "/sets" },
];

const faqs = [
  {
    q: "Are you an interior design company or a fabrication partner?",
    a: "SANRA LIVING (manufactured by Indian Make Steel Industries) is strictly a manufacturing and fabrication partner. We work alongside architects, interior designers, and contractors—never competing for interior design fees.",
  },
  {
    q: "Can we submit architectural drawings, CAD files, or BOQs for custom quotes?",
    a: "Yes. Submit your drawings, BOQ, dimensions, and material preferences through our multi-step Project Quote form (/request-project-quote). We review feasibility before issuing an itemized quotation.",
  },
  {
    q: "What materials and finishes do you fabricate in?",
    a: "We fabricate in Mild Steel (powder-coated finishes) and Stainless Steel (brushed satin and polished finishes), paired with natural granite, rubberwood, or plywood across Economy, Standard, and Heavy Duty builds.",
  },
  {
    q: "Do you supply outside Coimbatore and provide GST invoices?",
    a: "Yes. Commercial, trade, and retail orders include GST invoicing, with local Coimbatore delivery and Pan-India freight dispatch.",
  },
];

export default async function Home() {
  const [visuals, catalogProducts, catalogSets] = await Promise.all([
    getCachedWebsiteVisualsMap().catch(() => ({})),
    getPublicCatalogProducts().catch(() => []),
    getCachedPublicSets().catch(() => []),
  ]);

  const hasChairs = catalogProducts.some((p) => p.product_type === "CHAIR");
  const hasTables = catalogProducts.some((p) => p.product_type === "TABLE");
  const hasGranite = catalogProducts.some((p) =>
    `${p.name} ${p.category} ${(p.material_tags ?? []).join(" ")}`.toLowerCase().includes("granite")
  );
  const dynamicCatalogueLinks = [
    { label: "All Furniture", href: "/products" },
    ...(hasChairs ? [{ label: "Steel Chairs", href: "/collections/steel-chairs" }] : []),
    ...(hasTables ? [{ label: "Steel Tables", href: "/collections/steel-tables" }] : []),
    ...(hasGranite ? [{ label: "Granite Dining Tables", href: "/collections/granite-dining-tables" }] : []),
    ...(catalogSets.length > 0 ? [{ label: "Configurable Sets", href: "/sets" }] : []),
    { label: "Custom Furniture Enquiry", href: "/request-project-quote" },
  ];
  const heroVisual = resolveVisualSlot(
    visuals,
    "hero-architectural-interior",
    "/images/concepts/arch-interior-hero.webp",
    "Architectural interior concept showcasing custom steel framing, natural wood, and stone surfaces"
  );
  const svc1Visual = resolveVisualSlot(
    visuals,
    "homepage-service-metalwork",
    "/images/concepts/architectural-steel-glass-partition.webp",
    "Illustrative architectural steel and glass partition framing"
  );
  const svc2Visual = resolveVisualSlot(
    visuals,
    "homepage-service-fabrication",
    "/images/concepts/fabrication-jig-assembly.webp",
    "Representative steel frame fabrication jig and assembly"
  );
  const svc3Visual = resolveVisualSlot(
    visuals,
    "homepage-service-retail",
    "/images/concepts/custom-retail-metal-display-fixture.webp",
    "Illustrative boutique retail display fixtures and garment racks"
  );
  const svc4Visual = resolveVisualSlot(
    visuals,
    "homepage-service-commercial",
    "/images/concepts/steel-wood-furniture.webp",
    "Illustrative commercial steel and wood furniture concept"
  );
  const mfgVisual = resolveVisualSlot(
    visuals,
    "manufacturing-tig-welding",
    "/images/concepts/metal-fabrication-welding-process.webp",
    "Representative TIG welding process on stainless steel"
  );
  const matVisual = resolveVisualSlot(
    visuals,
    "materials-brushed-ss",
    "/images/concepts/brushed-stainless-steel-finish.webp",
    "Brushed stainless steel architectural surface texture"
  );

  const dynamicServices = [
    { ...visualServices[0], imageSrc: svc1Visual.desktopUrl, imageAlt: svc1Visual.alt, isIllustrative: svc1Visual.isIllustrative },
    { ...visualServices[1], imageSrc: svc2Visual.desktopUrl, imageAlt: svc2Visual.alt, isIllustrative: svc2Visual.isIllustrative },
    { ...visualServices[2], imageSrc: svc3Visual.desktopUrl, imageAlt: svc3Visual.alt, isIllustrative: svc3Visual.isIllustrative },
    { ...visualServices[3], imageSrc: svc4Visual.desktopUrl, imageAlt: svc4Visual.alt, isIllustrative: svc4Visual.isIllustrative },
  ];

  const businessJsonLd = {
    "@context": "https://schema.org",
    "@type": ["LocalBusiness", "FurnitureStore"],
    "@id": `${SITE_URL}/#store`,
    name: company.name,
    url: SITE_URL,
    telephone: company.phone,
    ...(company.email ? { email: company.email } : {}),
    image: `${SITE_URL}/og-default.png`,
    logo: `${SITE_URL}/og-default.png`,
    description: HOME_DESCRIPTION,
    priceRange: "₹₹",
    address: {
      "@type": "PostalAddress",
      streetAddress: "K-6, SIDCO Industrial Estate, Kurichi",
      addressLocality: "Coimbatore",
      addressRegion: "Tamil Nadu",
      postalCode: "641021",
      addressCountry: "IN",
    },
    openingHours: "Mo-Sa 09:00-19:00",
    openingHoursSpecification: {
      "@type": "OpeningHoursSpecification",
      dayOfWeek: [
        "Monday",
        "Tuesday",
        "Wednesday",
        "Thursday",
        "Friday",
        "Saturday",
      ],
      opens: "09:00",
      closes: "19:00",
    },
    areaServed: [
      { "@type": "City", name: "Coimbatore" },
      { "@type": "City", name: "Tiruppur" },
      { "@type": "City", name: "Pollachi" },
      { "@type": "City", name: "Erode" },
      { "@type": "City", name: "Salem" },
      { "@type": "State", name: "Tamil Nadu" },
      { "@type": "Country", name: "India" },
    ],
    ...(Object.values(SOCIAL).filter(Boolean).length > 0
      ? { sameAs: Object.values(SOCIAL).filter(Boolean) }
      : {}),
  };

  return (
    <div className="sanra-home">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(businessJsonLd).replace(/</g, "\\u003c"),
        }}
      />

      {/* 1. Immersive Architectural Hero */}
      <section className="sanra-hero" aria-labelledby="hero-heading">
        <div className="sanra-container sanra-hero-inner">
          <div className="sanra-hero-copy">
            <p className="sanra-label sanra-hero-location">
              ARCHITECTURAL METALWORK &amp; CUSTOM FABRICATION
            </p>
            <h1 id="hero-heading">
              <span>Your Vision.</span>{" "}
              <span><em>Our Fabrication.</em></span>
            </h1>
            <p className="sanra-hero-description">
              Architectural Metalwork &amp; Custom Steel Fabrication for Architects, Interior Designers and Commercial Projects.
            </p>
            <p className="text-xs font-semibold tracking-wide text-[var(--muted)] mb-7">
              Manufactured by {company.manufacturer}, SIDCO, Coimbatore.
            </p>
            <div className="sanra-actions">
              <Link className="sanra-button sanra-button--rust" href="/request-project-quote">
                Discuss Your Project
                <ArrowRight size={15} aria-hidden="true" />
              </Link>
              <Link className="sanra-text-link" href="/services">
                Explore Our Capabilities
              </Link>
            </div>
          </div>
          <figure className="sanra-hero-figure">
            <div className="sanra-hero-photo">
              <Image
                src={heroVisual.desktopUrl}
                alt={heroVisual.alt}
                fill
                preload
                sizes="(max-width: 760px) 94vw, (max-width: 1320px) 45vw, 590px"
                style={{ objectPosition: heroVisual.focalPoint }}
              />
              {heroVisual.isIllustrative && (
                <span className="sanra-illustrative-tag absolute bottom-3 left-3">
                  Illustrative Concept
                </span>
              )}
            </div>
            <figcaption>
              <span>{heroVisual.caption || "Architectural metalwork & custom interior fabrication"}</span>
              <Link href="/services" aria-label="Explore architectural metalwork and custom fabrication services">
                <ArrowUpRight size={18} aria-hidden="true" />
              </Link>
            </figcaption>
          </figure>
        </div>
      </section>

      {/* 2. Verified Factory Credibility */}
      <section className="sanra-assurance" aria-label="Verified manufacturing credentials">
        <ul className="sanra-container">
          {credibilityItems.map(({ title, detail, icon: Icon }) => (
            <li key={title}>
              <Icon size={21} strokeWidth={1.5} aria-hidden="true" />
              <div>
                <strong>{title}</strong>
                <span>{detail}</span>
              </div>
            </li>
          ))}
        </ul>
      </section>

      {/* 3. Visual Fabrication Services */}
      <section className="sanra-section" aria-labelledby="services-heading">
        <div className="sanra-container">
          <header className="sanra-section-intro">
            <div>
              <p className="sanra-label">03 · Fabrication Services</p>
              <h2 id="services-heading" className="sanra-h2 mt-2">
                Built to drawing. Engineered for permanence.
              </h2>
            </div>
            <Link className="sanra-text-link" href="/services">
              All 13 fabrication services <ArrowUpRight size={15} aria-hidden="true" />
            </Link>
          </header>

          <div className="sanra-grid-4">
            {dynamicServices.map((service) => (
              <ServiceCard key={service.index} {...service} />
            ))}
          </div>
        </div>
      </section>

      {/* 4. Architectural Applications Gallery */}
      <section
        className="sanra-section sanra-section--ivory sanra-section--border"
        aria-labelledby="applications-heading"
      >
        <div className="sanra-container">
          <header className="sanra-section-intro">
            <div>
              <p className="sanra-label">04 · Architectural Applications</p>
              <h2 id="applications-heading" className="sanra-h2 mt-2">
                Where our metalwork lives.
              </h2>
            </div>
            <Link className="sanra-text-link" href="/services/architectural-interior-metalwork">
              Specification scope <ArrowUpRight size={15} aria-hidden="true" />
            </Link>
          </header>

          <div className="sanra-grid-3">
            {applicationGallery.map((item) => (
              <ProjectCard key={item.title} {...item} isIllustrative />
            ))}
          </div>
        </div>
      </section>

      {/* Verified Completed Projects (shown only when suitable published projects exist; Sulur excluded) */}
      <Suspense fallback={null}>
        <PublishedProjectsPreview />
      </Suspense>

      {/* 5. Design Concepts & Inspiration */}
      <section className="sanra-section sanra-section--border" aria-labelledby="concepts-heading">
        <div className="sanra-container">
          <header className="sanra-section-intro">
            <div>
              <p className="sanra-label">05 · Design Concepts &amp; Inspiration</p>
              <h2 id="concepts-heading" className="sanra-h2 mt-2">
                Material &amp; spatial inspiration.
              </h2>
            </div>
            <Link className="sanra-text-link" href="/projects">
              Explore portfolio &amp; concepts <ArrowUpRight size={15} aria-hidden="true" />
            </Link>
          </header>

          <div className="sanra-grid-2">
            {conceptGallery.map((item) => (
              <ProjectCard key={item.title} {...item} isIllustrative />
            ))}
          </div>
        </div>
      </section>

      {/* 6. Architects & Interior Designers Partnership */}
      <section className="sanra-section sanra-section--charcoal" aria-labelledby="architects-heading">
        <div className="sanra-container sanra-grid-2 items-center">
          <div>
            <p className="sanra-label">06 · Architects &amp; Interior Designers</p>
            <h2 id="architects-heading" className="sanra-h2 mt-3">
              Your manufacturing partner behind every design.
            </h2>
            <p className="sanra-lead mt-4">
              SANRA LIVING is strictly a manufacturing and fabrication partner—never a competing interior design firm. Share drawings, BOQs, and finish palettes for factory-direct execution.
            </p>
            <div className="sanra-actions mt-8">
              <Link className="sanra-button sanra-button--paper" href="/architects-interior-designers">
                Architect Partnership Desk <ArrowRight size={15} aria-hidden="true" />
              </Link>
              <Link className="sanra-text-link text-white" href="/b2b#sample">
                Request Material Samples
              </Link>
            </div>
          </div>

          <div className="border-t border-[#3b3e3c]">
            <div className="py-5 border-b border-[#3b3e3c] flex justify-between items-center gap-4">
              <div>
                <h3 className="text-base font-semibold text-white">Submit Drawings &amp; BOQ</h3>
                <p className="text-xs text-[#b5b3aa] mt-1">PDF, CAD/DWG, SketchUp, or dimension sheets reviewed for feasibility.</p>
              </div>
              <Link href="/request-project-quote" className="sanra-text-link text-[#dfb59d] shrink-0">
                Submit <ArrowUpRight size={15} aria-hidden="true" />
              </Link>
            </div>
            <div className="py-5 border-b border-[#3b3e3c] flex justify-between items-center gap-4">
              <div>
                <h3 className="text-base font-semibold text-white">Physical Material &amp; Finish Samples</h3>
                <p className="text-xs text-[#b5b3aa] mt-1">Evaluate steel sections and surface finishes prior to production.</p>
              </div>
              <Link href="/b2b#sample" className="sanra-text-link text-[#dfb59d] shrink-0">
                Request <ArrowUpRight size={15} aria-hidden="true" />
              </Link>
            </div>
            <div className="py-5 border-b border-[#3b3e3c] flex justify-between items-center gap-4">
              <div>
                <h3 className="text-base font-semibold text-white">CAD References</h3>
                <p className="text-xs text-[#b5b3aa] mt-1">Request CAD reference files or share your drawings for feasibility review.</p>
              </div>
              <Link href="/request-project-quote" className="sanra-text-link text-[#dfb59d] shrink-0">
                Request <ArrowUpRight size={15} aria-hidden="true" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* 7. Manufacturing Capabilities & 8. Material and Finish Samples */}
      <section className="sanra-section sanra-section--ivory" aria-labelledby="manufacturing-heading">
        <div className="sanra-container sanra-grid-2 items-start">
          <div>
            <p className="sanra-label">07 · Manufacturing Capabilities</p>
            <h2 id="manufacturing-heading" className="sanra-h2 mt-2">
              In-house fabrication at SIDCO, Coimbatore.
            </h2>
            <p className="sanra-lead mt-4">
              Steel pipe cutting, jig-aligned frame fabrication, MIG/TIG/Arc welding, grinding, stainless steel polishing, and assembly—paired with transparent finishing coordination.
            </p>
            <figure className="sanra-media-frame mt-6">
              <div className="relative aspect-[16/10] w-full">
                <Image
                  src={mfgVisual.desktopUrl}
                  alt={mfgVisual.alt}
                  fill
                  sizes="(max-width: 760px) 94vw, 44vw"
                  className="object-cover"
                  style={{ objectPosition: mfgVisual.focalPoint }}
                />
                {mfgVisual.isIllustrative && (
                  <span className="sanra-illustrative-tag absolute bottom-2.5 left-2.5">
                    Representative Process
                  </span>
                )}
              </div>
            </figure>
            <div className="sanra-actions mt-5">
              <Link className="sanra-text-link" href="/manufacturing">
                Explore manufacturing unit <ArrowUpRight size={15} aria-hidden="true" />
              </Link>
            </div>
          </div>

          <div>
            <p className="sanra-label">08 · Material &amp; Finish Samples</p>
            <h2 className="sanra-h2 mt-2">
              Mild Steel, Stainless Steel &amp; architectural pairings.
            </h2>
            <p className="sanra-lead mt-4">
              Specify powder-coated Mild Steel, brushed or polished Stainless Steel, natural granite, seasoned rubberwood, and commercial plywood.
            </p>
            <figure className="sanra-media-frame mt-6">
              <div className="relative aspect-[16/10] w-full">
                <Image
                  src={matVisual.desktopUrl}
                  alt={matVisual.alt}
                  fill
                  sizes="(max-width: 760px) 94vw, 44vw"
                  className="object-cover"
                  style={{ objectPosition: matVisual.focalPoint }}
                />
                {matVisual.isIllustrative && (
                  <span className="sanra-illustrative-tag absolute bottom-2.5 left-2.5">
                    Representative Texture
                  </span>
                )}
              </div>
            </figure>
            <div className="sanra-actions mt-5">
              <Link className="sanra-text-link" href="/materials-and-finishes">
                Materials &amp; finishes guide <ArrowUpRight size={15} aria-hidden="true" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* 9. Drawing-to-Production Process */}
      <section className="sanra-section sanra-section--border" aria-labelledby="process-heading">
        <div className="sanra-container">
          <header className="sanra-section-intro">
            <div>
              <p className="sanra-label">09 · Drawing-to-Production Process</p>
              <h2 id="process-heading" className="sanra-h2 mt-2">
                Seven stages from drawing to dispatch.
              </h2>
            </div>
          </header>

          <ol className="sanra-workflow">
            {workflowSteps.map((item) => (
              <li key={item.step} className="sanra-workflow-step">
                <span className="sanra-workflow-num">{item.step}</span>
                <h3>{item.title}</h3>
                <p>{item.detail}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* 10. Industries Served */}
      <section className="sanra-industries" aria-labelledby="industries-heading">
        <div className="sanra-container sanra-industries-inner">
          <div>
            <p className="sanra-label">10 · Industries Served</p>
            <h2 className="sanra-display" id="industries-heading">
              Built for demanding spaces.
            </h2>
            <p>
              Serving residential interiors, commercial spaces, hospitality venues, retail rollouts, and OEM furniture brands across Coimbatore, Tamil Nadu, South India, and India.
            </p>
            <div className="sanra-actions">
              <Link className="sanra-text-link" href="/b2b">
                Open trade &amp; bulk portal
              </Link>
            </div>
          </div>
          <ul className="sanra-industry-list">
            {industries.map(({ title, detail, href }) => (
              <li key={title}>
                <Link href={href}>
                  <span>
                    <strong>{title}</strong>
                    <small>{detail}</small>
                  </span>
                  <ArrowUpRight size={19} aria-hidden="true" />
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* 11. Compact Furniture Catalogue Preview */}
      <section id="collections" className="sanra-section sanra-section--border" aria-labelledby="collections-heading">
        <div className="sanra-container">
          <header className="sanra-section-intro">
            <div>
              <p className="sanra-label">11 · Standard &amp; Configurable Furniture</p>
              <h2 id="collections-heading" className="sanra-h2 mt-2">
                Ready-to-specify factory catalogue.
              </h2>
            </div>
            <Link className="sanra-text-link" href="/products">
              View full furniture catalogue <ArrowUpRight size={15} aria-hidden="true" />
            </Link>
          </header>

          <div className="flex flex-wrap gap-3 pb-6 border-b border-[var(--line)]">
            {dynamicCatalogueLinks.map((item) => (
              <Link key={item.href} href={item.href} className="sanra-button sanra-button--outline">
                {item.label}
              </Link>
            ))}
          </div>

          <Suspense fallback={null}>
            <FeaturedRange />
          </Suspense>
        </div>
      </section>

      {/* 12. FAQs */}
      <section className="sanra-section sanra-section--ivory sanra-section--border" aria-labelledby="faq-heading">
        <div className="sanra-container">
          <header className="sanra-section-intro">
            <div>
              <p className="sanra-label">12 · Frequently Asked Questions</p>
              <h2 id="faq-heading" className="sanra-h2 mt-2">
                Working with our factory.
              </h2>
            </div>
          </header>

          <div className="sanra-faq-list">
            {faqs.map((item) => (
              <details key={item.q} className="sanra-faq-item">
                <summary>{item.q}</summary>
                <p>{item.a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* 13. Project Quotation CTA */}
      <section className="sanra-quote" aria-labelledby="quote-heading">
        <div className="sanra-container sanra-quote-inner">
          <div>
            <p className="sanra-label text-[#ffe6d8] mb-2">13 · Project Quotation</p>
            <h2 className="sanra-display" id="quote-heading">
              Discuss your project.
            </h2>
            <p>
              Share your architectural drawings, BOQ quantities, or custom fabrication specifications directly with Indian Make Steel Industries.
            </p>
          </div>
          <div className="sanra-actions">
            <Link className="sanra-button sanra-button--paper" href="/request-project-quote">
              Discuss Your Project <ArrowRight size={15} aria-hidden="true" />
            </Link>
            <Link className="sanra-button sanra-button--ink" href="/b2b#bulk">
              Build Bulk Quote
            </Link>
            {company.whatsappNumber && (
              <a
                className="sanra-text-link"
                href={whatsappHref(
                  "Hello SANRA LIVING, I would like to discuss a custom steel fabrication or architectural metalwork project."
                )}
                target="_blank"
                rel="noopener noreferrer"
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
