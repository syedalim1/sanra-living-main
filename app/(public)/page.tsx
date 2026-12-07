import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import { Suspense } from "react";
import { ArrowRight, ArrowUpRight, Factory, Layers, ReceiptIndianRupee, Truck } from "lucide-react";
import DiningGallery from "@/components/public/DiningGallery";
import FeaturedRange from "@/components/public/FeaturedRange";
import PublishedProjectsPreview from "@/components/public/PublishedProjectsPreview";
import ServiceCard from "@/components/public/ServiceCard";
import ProjectCard from "@/components/public/ProjectCard";
import { company, whatsappHref, SOCIAL } from "@/lib/company";
import { SITE_NAME, SITE_URL } from "@/lib/site";

const HOME_TITLE =
  "SANRA LIVING | Architectural Metalwork, Custom Steel Fabrication & Commercial Furniture | Coimbatore";
const HOME_DESCRIPTION =
  "Architectural metalwork, custom steel fabrication and commercial furniture manufacturing by Indian Make Steel Industries at K-6 SIDCO Industrial Estate, Coimbatore. Your Vision. Our Fabrication.";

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
        alt: "SANRA LIVING — Architectural metalwork, custom steel fabrication and commercial furniture in SIDCO Coimbatore",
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

const chairsUrl = "/products?category=SS+%26+MS+Chairs";
const tablesUrl = "/products?category=SS+%26+MS+Tables";
const diningUrl = "/products?category=SS+%26+MS+Chair+%26+Table+Sets";
const diningPhoto = "/images/sanra-granite-dining-set.webp";
const framePhoto = "/images/sanra-pedestal-frame.webp";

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

const services = [
  {
    index: "01",
    title: "Architectural Interior Metalwork",
    description:
      "Drawing-driven interior partitions, balustrade frames, console structures, and architectural steel accents built for design studios.",
    specNote: "Drawing-based enquiry · Subject to technical feasibility",
    href: "/services/architectural-interior-metalwork",
    ctaLabel: "Explore architectural metalwork",
  },
  {
    index: "02",
    title: "Custom Metal Fabrication",
    description:
      "Bespoke Mild Steel and Stainless Steel assemblies fabricated from CAD drawings, BOQs, or custom dimensional requirements.",
    specNote: "Economy, Standard & Heavy Duty structural specifications",
    href: "/services/custom-metal-fabrication",
    ctaLabel: "Explore custom fabrication",
  },
  {
    index: "03",
    title: "Commercial Furniture Manufacturing",
    description:
      "Factory-direct chairs, dining tables, pedestal bases, canteen seating, and configurable sets for hospitality, workplaces, and institutions.",
    specNote: "Granite, rubberwood, plywood & commercial upholstery pairings",
    href: "/services/commercial-furniture-manufacturing",
    ctaLabel: "Explore commercial manufacturing",
  },
  {
    index: "04",
    title: "OEM & Retail Fixture Production",
    description:
      "Repeatable white-label steel frames, boutique display racks, and knock-down assemblies for furniture brands and multi-site rollouts.",
    specNote: "Batch consistency · Flat-pack & assembled dispatch options",
    href: "/services/oem-metal-furniture-manufacturing",
    ctaLabel: "Explore OEM capabilities",
  },
];

const applications = [
  {
    title: "Staircase Railings & Balustrades",
    detail: "Custom mild steel and stainless steel railings, handrails, and structural balustrades for residential and commercial spaces.",
  },
  {
    title: "Partitions & Decorative Screens",
    detail: "Architectural metal dividers, space screens, and framed glass-and-steel partitions for interiors and hospitality.",
  },
  {
    title: "Retail Fixtures & Display Racks",
    detail: "Garment racks, showroom display frames, gondolas, and counter structures built for consistent multi-store rollouts.",
  },
  {
    title: "Hospitality & Counter Structures",
    detail: "Bar frames, reception counter bases, pass-throughs, and custom dining furniture built for daily commercial service.",
  },
  {
    title: "Canopies, Pergolas & Exterior Frames",
    detail: "Structural steel frames and architectural shade structures engineered for site requirements.",
  },
  {
    title: "Bespoke Furniture & Table Bases",
    detail: "Custom welded pedestal bases, dining frames, and conference table structures paired with stone or wood tops.",
  },
];

const workflowSteps = [
  {
    step: "01",
    title: "Concept / Drawing",
    detail: "Share architectural drawings, CAD/SketchUp files, BOQ lists, or reference dimensions.",
  },
  {
    step: "02",
    title: "Feasibility",
    detail: "Our fabrication desk reviews structural tolerances, steel grade, joinery, and finish requirements.",
  },
  {
    step: "03",
    title: "Quotation",
    detail: "Clear itemized commercial pricing with GST, lead-time estimate, and dispatch terms.",
  },
  {
    step: "04",
    title: "Fabrication",
    detail: "Precision cutting, forming, and MIG/TIG welding in Mild Steel or Stainless Steel at SIDCO.",
  },
  {
    step: "05",
    title: "Finishing",
    detail: "Powder coating, brushed/satin/mirror SS polishing, and stone or wood surface fitting.",
  },
  {
    step: "06",
    title: "Quality Checks",
    detail: "Dimensional verification, weld inspection, and finish checks prior to packing.",
  },
  {
    step: "07",
    title: "Dispatch",
    detail: "Protective packing for local Coimbatore delivery or Pan-India transport.",
  },
];

const industries = [
  { title: "Residential interiors", detail: "Bespoke partitions, console frames, and custom dining pieces", href: "/services/architectural-interior-metalwork" },
  { title: "Commercial interiors", detail: "Lobby metalwork, feature frames, and custom seating", href: "/industries/offices" },
  { title: "Hospitality", detail: "Hotel dining, banquet halls, and guest-area metalwork", href: "/industries/hotels" },
  { title: "Retail showrooms", detail: "Display racks, perimeter frames, and checkout counters", href: "/services/retail-display-fixtures" },
  { title: "Restaurants and cafes", detail: "Dining tables, pedestal bases, and high-traffic chairs", href: "/industries/restaurants" },
  { title: "Offices", detail: "Workstations, breakout seating, and metal dividers", href: "/industries/offices" },
  { title: "Institutions", detail: "Schools, colleges, hostels, and industrial canteens", href: "/industries/schools-and-colleges" },
  { title: "Furniture brands", detail: "OEM steel frames, components, and white-label runs", href: "/services/oem-metal-furniture-manufacturing" },
];

const faqs = [
  {
    q: "Are you an interior design company or a fabrication partner?",
    a: "SANRA LIVING (manufactured by Indian Make Steel Industries) is strictly a manufacturing and fabrication partner. We work alongside architects, interior designers, contractors, and commercial buyers to fabricate your designs—never competing for interior design fees.",
  },
  {
    q: "Can we submit architectural drawings, CAD files, or BOQs for custom quotes?",
    a: "Yes. Share your 2D/3D drawings, SketchUp/CAD references, or quantity BOQ through our project enquiry form or WhatsApp factory desk. Our team reviews feasibility, material grade, and finishes before issuing an itemized quotation.",
  },
  {
    q: "What materials and structural grades do you fabricate in?",
    a: "We fabricate in Mild Steel (MS) with powder-coated finishes and Stainless Steel (SS) in brushed, matte, or mirror finishes, paired with natural granite, seasoned rubberwood, plywood, or commercial upholstery across Economy, Standard, and Heavy Duty specifications.",
  },
  {
    q: "Do you handle both bespoke architectural metalwork and standard catalogue furniture?",
    a: "Yes. Clients can source custom architectural elements (railings, partitions, retail fixtures, bespoke frames) alongside our standard and configurable chairs, tables, and dining sets from a single SIDCO Coimbatore factory.",
  },
  {
    q: "Do you supply outside Coimbatore and provide GST invoices?",
    a: "Yes. All commercial, trade, and retail orders include GST invoicing, with local Coimbatore delivery and Pan-India freight dispatch.",
  },
];

export default function Home() {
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

      {/* 01. Premium Hero */}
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
              Custom steel fabrication, architectural metalwork and commercial furniture manufacturing for architects, interior designers and project contractors.
            </p>
            <p className="text-xs font-semibold tracking-wide text-[var(--muted)] mb-7">
              Manufactured by {company.manufacturer}, SIDCO, Coimbatore.
            </p>
            <div className="sanra-actions">
              <Link className="sanra-button sanra-button--rust" href="/request-project-quote">
                Discuss Your Project
                <ArrowRight size={15} aria-hidden="true" />
              </Link>
              <Link className="sanra-text-link" href="/projects">
                Explore Our Work
              </Link>
            </div>
          </div>
          <figure className="sanra-hero-figure">
            <div className="sanra-hero-photo">
              <Image
                src={framePhoto}
                alt="Welded mild steel architectural pedestal frame fabricated by Indian Make Steel Industries in SIDCO Coimbatore"
                fill
                preload
                sizes="(max-width: 760px) 94vw, (max-width: 1320px) 45vw, 590px"
              />
            </div>
            <figcaption>
              <span>Fabricated steel frame · SIDCO Coimbatore</span>
              <Link href="/services" aria-label="Explore architectural metalwork and custom fabrication services">
                <ArrowUpRight size={18} aria-hidden="true" />
              </Link>
            </figcaption>
          </figure>
        </div>
      </section>

      {/* 02. Verified Company Credibility Strip */}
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

      {/* 03. Custom Fabrication Services */}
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
              All fabrication services <ArrowUpRight size={15} aria-hidden="true" />
            </Link>
          </header>

          <div className="sanra-grid-4">
            {services.map((service) => (
              <ServiceCard key={service.index} {...service} />
            ))}
          </div>
        </div>
      </section>

      {/* 04. Architectural Metalwork Applications */}
      <section className="sanra-section sanra-section--ivory sanra-section--border" aria-labelledby="applications-heading">
        <div className="sanra-container">
          <header className="sanra-section-intro">
            <div>
              <p className="sanra-label">04 · Architectural Applications</p>
              <h2 id="applications-heading" className="sanra-h2 mt-2">
                Where our metalwork lives.
              </h2>
            </div>
            <Link className="sanra-text-link" href="/services#architectural-metalwork">
              Specification scope <ArrowUpRight size={15} aria-hidden="true" />
            </Link>
          </header>

          <div className="sanra-app-grid">
            {applications.map((item) => (
              <div key={item.title} className="sanra-app-item">
                <h3>{item.title}</h3>
                <p>{item.detail}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 05. Selected Verified Projects */}
      <Suspense fallback={null}>
        <PublishedProjectsPreview />
      </Suspense>

      {/* 06. Concept & Design Inspiration Gallery (Clearly Separated) */}
      <section className="sanra-section sanra-section--border" aria-labelledby="concepts-heading">
        <div className="sanra-container">
          <header className="sanra-section-intro">
            <div>
              <p className="sanra-label">06 · Illustrative Concept Studies (Separate from Completed Projects)</p>
              <h2 id="concepts-heading" className="sanra-h2 mt-2">
                Material &amp; form studies.
              </h2>
            </div>
            <p className="text-xs text-[var(--muted)] max-w-md">
              Visual studies below are illustrative references demonstrating steel joinery and surface pairings—distinct from our verified client deliveries on the Projects page.
            </p>
          </header>

          <div className="sanra-grid-2">
            <ProjectCard
              imageSrc={framePhoto}
              imageAlt="Illustrative structural mild steel pedestal frame study"
              eyebrow="Illustrative Concept · Structural Frame"
              title="Powder-Coated Mild Steel Architectural Base"
              meta="Heavy-gauge welded frame study for commercial dining & hospitality tables"
              href="/services"
              isIllustrative
            />
            <ProjectCard
              imageSrc={diningPhoto}
              imageAlt="Illustrative stainless steel and granite top dining study"
              eyebrow="Illustrative Concept · Surface Pairing"
              title="Stainless Steel Frame with Natural Granite Top"
              meta="High-traffic dining and institutional canteen specification reference"
              href="/materials-and-finishes"
              isIllustrative
            />
          </div>
        </div>
      </section>

      {/* 07. Dedicated Architects & Interior Designers Section */}
      <section className="sanra-section sanra-section--charcoal" aria-labelledby="architects-heading">
        <div className="sanra-container sanra-grid-2 items-center">
          <div>
            <p className="sanra-label">07 · For Architects &amp; Interior Designers</p>
            <h2 id="architects-heading" className="sanra-h2 mt-3">
              A fabrication partner that protects your design intent.
            </h2>
            <p className="sanra-lead mt-4">
              SANRA LIVING is a manufacturing and fabrication partner — never a competing interior design firm. Share your drawings, tolerances, and finish palettes; our SIDCO Coimbatore desk handles feasibility, sample sign-offs, and factory production.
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
                <h3 className="text-base font-semibold text-white">Drawing &amp; BOQ Feasibility</h3>
                <p className="text-xs text-[#b5b3aa] mt-1">Send CAD, SketchUp, or dimension sheets for fabrication review.</p>
              </div>
              <Link href="/request-project-quote" className="sanra-text-link text-[#dfb59d] shrink-0">
                Submit <ArrowUpRight size={15} aria-hidden="true" />
              </Link>
            </div>
            <div className="py-5 border-b border-[#3b3e3c] flex justify-between items-center gap-4">
              <div>
                <h3 className="text-base font-semibold text-white">Physical Material &amp; Finish Samples</h3>
                <p className="text-xs text-[#b5b3aa] mt-1">Evaluate steel sections, powder coats, and surfaces before production.</p>
              </div>
              <Link href="/b2b#sample" className="sanra-text-link text-[#dfb59d] shrink-0">
                Request <ArrowUpRight size={15} aria-hidden="true" />
              </Link>
            </div>
            <div className="py-5 border-b border-[#3b3e3c] flex justify-between items-center gap-4">
              <div>
                <h3 className="text-base font-semibold text-white">3D CAD &amp; SketchUp Library</h3>
                <p className="text-xs text-[#b5b3aa] mt-1">Download reference models directly for space planning and BOQs.</p>
              </div>
              <Link href="/b2b#cad" className="sanra-text-link text-[#dfb59d] shrink-0">
                Download <ArrowUpRight size={15} aria-hidden="true" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* 08. Manufacturing Capabilities & 09. Materials & Finishes */}
      <section className="sanra-section sanra-section--ivory" aria-labelledby="manufacturing-heading">
        <div className="sanra-container sanra-grid-2">
          <div>
            <p className="sanra-label">08 · Manufacturing Capabilities</p>
            <h2 id="manufacturing-heading" className="sanra-h2 mt-2">
              In-house production at SIDCO, Coimbatore.
            </h2>
            <p className="sanra-lead mt-4">
              Indian Make Steel Industries operates an integrated metal fabrication and furniture assembly unit at K-6, SIDCO Industrial Estate, Kurichi. From single architectural features to repeat commercial batches, production is managed directly on the factory floor.
            </p>
            <div className="sanra-actions mt-6">
              <Link className="sanra-text-link" href="/manufacturing">
                Explore manufacturing facility <ArrowUpRight size={15} aria-hidden="true" />
              </Link>
            </div>
          </div>

          <div className="border-t border-[var(--line)] pt-6 md:pt-0 md:border-t-0 md:border-l md:pl-10">
            <p className="sanra-label">09 · Materials &amp; Finishes</p>
            <h2 className="sanra-h3 mt-2">
              Specified for structural load and surface longevity.
            </h2>
            <ul className="mt-5 divide-y divide-[var(--line)] border-y border-[var(--line)] text-sm">
              <li className="py-3 flex justify-between gap-4">
                <strong className="font-semibold">Mild Steel (MS)</strong>
                <span className="text-[var(--muted)]">Powder-coated architectural &amp; matte finishes</span>
              </li>
              <li className="py-3 flex justify-between gap-4">
                <strong className="font-semibold">Stainless Steel (SS)</strong>
                <span className="text-[var(--muted)]">Brushed, satin &amp; mirror finish options</span>
              </li>
              <li className="py-3 flex justify-between gap-4">
                <strong className="font-semibold">Surface Pairings</strong>
                <span className="text-[var(--muted)]">Natural granite, rubberwood, plywood &amp; upholstery</span>
              </li>
              <li className="py-3 flex justify-between gap-4">
                <strong className="font-semibold">Build Grades</strong>
                <span className="text-[var(--muted)]">Economy, Standard &amp; Heavy Duty configurations</span>
              </li>
            </ul>
            <div className="sanra-actions mt-6">
              <Link className="sanra-text-link" href="/materials-and-finishes">
                View materials &amp; finishes guide <ArrowUpRight size={15} aria-hidden="true" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* 10. Design-to-Production Process */}
      <section className="sanra-section sanra-section--border" aria-labelledby="process-heading">
        <div className="sanra-container">
          <header className="sanra-section-intro">
            <div>
              <p className="sanra-label">10 · Design-to-Production Process</p>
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

      {/* 11. Industries We Serve */}
      <section className="sanra-industries" aria-labelledby="industries-heading">
        <div className="sanra-container sanra-industries-inner">
          <div>
            <p className="sanra-label">11 · Industries We Serve</p>
            <h2 className="sanra-display" id="industries-heading">
              Built for demanding spaces.
            </h2>
            <p>
              Supplying residential interiors, commercial spaces, hospitality venues, retail rollouts, and OEM furniture brands across Coimbatore, Tamil Nadu, South India, and India.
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

      {/* 12. Existing Furniture Collections */}
      <section id="collections" className="sanra-collections sanra-container" aria-labelledby="collections-heading">
        <header className="sanra-section-intro">
          <div>
            <p className="sanra-label">12 · Standard &amp; Configurable Furniture</p>
            <h2 id="collections-heading" className="sanra-display">
              Factory furniture collections.
            </h2>
          </div>
          <Link className="sanra-text-link" href="/products">
            View full catalogue <ArrowUpRight size={15} aria-hidden="true" />
          </Link>
        </header>

        <div className="sanra-collection-pair">
          <article className="sanra-chairs">
            <div className="sanra-chairs-copy">
              <p className="sanra-label">Stainless &amp; mild steel</p>
              <h3>Chairs</h3>
              <p>Welded steel seating for dining floors, cafés and high-traffic commercial spaces.</p>
              <Link className="sanra-text-link" href={chairsUrl}>Explore chairs</Link>
            </div>
            <figure>
              <div className="sanra-chairs-photo">
                <Image src={diningPhoto} alt="Stainless steel chair backs and wood seats from a SANRA dining set" fill sizes="(max-width: 760px) 90vw, 42vw" />
              </div>
              <figcaption>Chair detail from the six-seater dining set</figcaption>
            </figure>
          </article>

          <article className="sanra-tables">
            <figure className="sanra-tables-photo">
              <Image src={framePhoto} alt="SANRA black welded mild steel pedestal table base" fill sizes="(max-width: 760px) 92vw, 44vw" />
            </figure>
            <div className="sanra-tables-copy">
              <p className="sanra-label">Stainless &amp; mild steel</p>
              <h3>Tables</h3>
              <p>Steel bases with hardwood, plywood and natural granite top options.</p>
              <Link className="sanra-text-link" href={tablesUrl}>Explore tables</Link>
            </div>
          </article>
        </div>

        <article className="sanra-sets">
          <DiningGallery src={diningPhoto} />
          <div className="sanra-sets-copy">
            <p className="sanra-label">Chairs &amp; tables together</p>
            <h3>Dining sets</h3>
            <p>Matching chairs and tables make it easier to specify a whole dining room and keep finishes consistent across a bulk order.</p>
            <Link className="sanra-button sanra-button--ink" href={diningUrl}>Explore dining sets</Link>
            <Link className="sanra-text-link" href="/sets">Configurable sets</Link>
          </div>
        </article>
      </section>

      <Suspense fallback={null}>
        <FeaturedRange />
      </Suspense>

      {/* 14. Frequently Asked Questions */}
      <section className="sanra-section sanra-section--border" aria-labelledby="faq-heading">
        <div className="sanra-container">
          <header className="sanra-section-intro">
            <div>
              <p className="sanra-label">14 · Frequently Asked Questions</p>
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

      {/* 15. Strong Project Enquiry CTA */}
      <section className="sanra-quote" aria-labelledby="quote-heading">
        <div className="sanra-container sanra-quote-inner">
          <div>
            <p className="sanra-label text-[#ffe6d8] mb-2">15 · Start a Conversation</p>
            <h2 className="sanra-display" id="quote-heading">
              Discuss your project.
            </h2>
            <p>
              Share your architectural drawings, BOQ quantities, or furniture specifications directly with the Indian Make Steel Industries fabrication desk.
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
                  "Hello SANRA LIVING, I would like to discuss a custom steel fabrication or commercial furniture project."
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
