import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import { Suspense } from "react";
import {
  ArrowRight,
  Building2,
  Compass,
  Factory,
  GraduationCap,
  Hotel,
  Layers,
  Mail,
  MessageSquare,
  Phone,
  Store,
  Utensils,
  Wrench,
} from "lucide-react";
import ProductCard from "@/components/ProductCard";
import PublishedProjectsPreview from "@/components/public/PublishedProjectsPreview";
import { company, SOCIAL, whatsappHref, WORKING_HOURS } from "@/lib/company";
import { getCachedWebsiteVisualsMap, resolveVisualSlot } from "@/lib/media/registry";
import { getPublicCatalogProducts } from "@/lib/catalog/publicCatalogService";
import { SITE_NAME, SITE_URL } from "@/lib/site";

const HOME_TITLE = "Architectural Metalwork & Custom Steel Fabrication | SANRA LIVING";
const HOME_DESCRIPTION =
  "Architectural metalwork, custom steel fabrication and commercial furniture manufacturing by Indian Make Steel Industries, SIDCO Coimbatore.";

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
        alt: "SANRA LIVING — Architectural metalwork and custom steel fabrication in Coimbatore",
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

const CORE_SERVICES = [
  {
    title: "Architectural Interior Metalwork",
    description:
      "Drawing-driven partitions, balustrade frames, staircase metalwork, and architectural steel accents for design studios.",
    href: "/services/architectural-interior-metalwork",
    imageSlot: "homepage-service-metalwork",
    fallbackSrc: "/images/concepts/architectural-steel-glass-partition.webp",
    fallbackAlt: "Illustrative architectural steel and glass partition framing",
  },
  {
    title: "Custom Steel Fabrication",
    description:
      "Bespoke Mild Steel and Stainless Steel assemblies fabricated from architectural drawings, CAD files, and project BOQs.",
    href: "/services/custom-metal-fabrication",
    imageSlot: "homepage-service-fabrication",
    fallbackSrc: "/images/concepts/fabrication-jig-assembly.webp",
    fallbackAlt: "Representative steel frame fabrication jig and assembly",
  },
  {
    title: "Retail Fixtures & Shelving",
    description:
      "Custom garment racks, open steel shelving systems, and reception counter frames built for commercial rollouts.",
    href: "/services/retail-display-fixtures",
    imageSlot: "homepage-service-retail",
    fallbackSrc: "/images/concepts/custom-retail-metal-display-fixture.webp",
    fallbackAlt: "Illustrative boutique retail display fixtures and racks",
  },
  {
    title: "Commercial & Institutional Furniture",
    description:
      "Made-to-order steel seating, dining tables, canteen furniture, and repeatable OEM frames with GST billing.",
    href: "/services/commercial-furniture-manufacturing",
    imageSlot: "homepage-service-commercial",
    fallbackSrc: "/images/concepts/steel-wood-furniture.webp",
    fallbackAlt: "Illustrative commercial steel and wood furniture",
  },
];

const AUDIENCE_SECTORS = [
  { label: "Architects & Interior Designers", icon: Compass, href: "/architects-interior-designers" },
  { label: "Builders & Contractors", icon: Wrench, href: "/request-project-quote" },
  { label: "Restaurants, Cafés & Hotels", icon: Utensils, href: "/industries/restaurants" },
  { label: "Schools, Colleges & Hostels", icon: GraduationCap, href: "/industries/industrial-canteens" },
  { label: "Corporate Offices & Retail", icon: Store, href: "/services/retail-display-fixtures" },
  { label: "Industrial & Institutional", icon: Building2, href: "/services/custom-metal-fabrication" },
  { label: "Dealers, OEM & Procurement", icon: Layers, href: "/b2b" },
  { label: "Hospitality & Resorts", icon: Hotel, href: "/services/commercial-furniture-manufacturing" },
];

const CATALOGUE_LINKS = [
  { label: "Chairs", href: "/products?category=SS+%26+MS+Chairs" },
  { label: "Stools", href: "/products?q=Stool" },
  { label: "Tables", href: "/products?category=SS+%26+MS+Tables" },
  { label: "Dining Sets", href: "/products?category=SS+%26+MS+Chair+%26+Table+Sets" },
];

export default async function HomePage() {
  const [products, visuals] = await Promise.all([
    getPublicCatalogProducts().catch(() => []),
    getCachedWebsiteVisualsMap().catch(() => ({})),
  ]);

  const featuredProducts = products.slice(0, 3);

  const heroVisual = resolveVisualSlot(
    visuals,
    "hero-architectural-interior",
    "/images/concepts/arch-interior-hero.webp",
    "Architectural metalwork and custom steel fabrication by SANRA LIVING, Coimbatore"
  );

  const resolvedServices = CORE_SERVICES.map((svc) => ({
    ...svc,
    visual: resolveVisualSlot(visuals, svc.imageSlot, svc.fallbackSrc, svc.fallbackAlt),
  }));

  const businessJsonLd = {
    "@context": "https://schema.org",
    "@type": ["LocalBusiness", "Manufacturer"],
    "@id": `${SITE_URL}/#organization`,
    name: company.name,
    url: SITE_URL,
    telephone: company.phone,
    ...(company.email ? { email: company.email } : {}),
    image: `${SITE_URL}/og-default.png`,
    logo: `${SITE_URL}/og-default.png`,
    description: HOME_DESCRIPTION,
    address: {
      "@type": "PostalAddress",
      streetAddress: "K-6, SIDCO Industrial Estate, Kurichi",
      addressLocality: "Coimbatore",
      addressRegion: "Tamil Nadu",
      postalCode: "641021",
      addressCountry: "IN",
    },
    openingHours: "Mo-Sa 09:00-19:00",
    sameAs: [SOCIAL.instagram, SOCIAL.facebook].filter(Boolean),
  };

  return (
    <div>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(businessJsonLd).replace(/</g, "\\u003c"),
        }}
      />

      {/* 1. Architectural Manufacturing Hero */}
      <section className="sanra-section sanra-section--ivory sanra-section--border">
        <div className="sanra-container grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
          <div className="lg:col-span-6 space-y-5">
            <p className="sanra-label">
              Indian Make Steel Industries · SIDCO Coimbatore
            </p>
            <h1 className="text-3xl sm:text-5xl font-semibold tracking-tight leading-[1.06] text-[var(--ink)]">
              YOUR VISION. OUR FABRICATION.
            </h1>
            <p className="text-base text-[var(--muted)] leading-relaxed max-w-xl">
              Architectural metalwork, custom steel fabrication and commercial furniture manufacturing for commercial, institutional and architectural projects.
            </p>
            <div className="sanra-actions pt-1">
              <Link href="/request-project-quote" className="sanra-button sanra-button--ink">
                Discuss Your Project <ArrowRight size={16} aria-hidden="true" />
              </Link>
              <Link href="/products" className="sanra-button sanra-button--outline">
                Explore Furniture Catalogue
              </Link>
            </div>
          </div>
          <div className="lg:col-span-6">
            <div className="relative aspect-[4/3] w-full overflow-hidden border border-[var(--line)] bg-white">
              <Image
                src={heroVisual.desktopUrl}
                alt={heroVisual.alt}
                fill
                priority
                sizes="(max-width: 1024px) 100vw, 50vw"
                className="object-cover"
              />
              {heroVisual.isIllustrative && (
                <span className="absolute bottom-2.5 right-2.5 bg-white/90 px-2 py-0.5 text-[10px] font-medium text-[var(--muted)] border border-[var(--line)]">
                  Illustrative Visual
                </span>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* 2. Core Manufacturing & Fabrication Services */}
      <section className="sanra-section sanra-section--border" aria-labelledby="services-heading">
        <div className="sanra-container space-y-8">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="max-w-2xl">
              <p className="sanra-label">Core Capabilities</p>
              <h2 id="services-heading" className="text-2xl sm:text-3xl font-semibold tracking-tight text-[var(--ink)] mt-1.5">
                Custom Steel Fabrication &amp; Architectural Metalwork
              </h2>
            </div>
            <Link href="/services" className="sanra-text-link">
              All Fabrication Services <ArrowRight size={15} aria-hidden="true" />
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {resolvedServices.map((svc) => (
              <Link
                key={svc.href}
                href={svc.href}
                className="group block border border-[var(--line)] bg-white overflow-hidden transition-colors hover:border-[var(--ink)]"
              >
                <div className="relative aspect-[4/3] w-full bg-[var(--paper)] overflow-hidden">
                  <Image
                    src={svc.visual.desktopUrl}
                    alt={svc.visual.alt}
                    fill
                    sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw"
                    className="object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                  />
                  {svc.visual.isIllustrative && (
                    <span className="absolute bottom-2 right-2 bg-white/90 px-1.5 py-0.5 text-[10px] font-medium text-[var(--muted)] border border-[var(--line)]">
                      Illustrative
                    </span>
                  )}
                </div>
                <div className="p-4 space-y-1.5">
                  <h3 className="text-sm font-semibold text-[var(--ink)] group-hover:underline">
                    {svc.title}
                  </h3>
                  <p className="text-xs text-[var(--muted)] leading-relaxed">
                    {svc.description}
                  </p>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* 3. Industries & Clients Served */}
      <section className="sanra-section sanra-section--ivory sanra-section--border" aria-labelledby="industries-heading">
        <div className="sanra-container space-y-8">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="max-w-2xl">
              <p className="sanra-label">Who We Manufacture For</p>
              <h2 id="industries-heading" className="text-2xl sm:text-3xl font-semibold tracking-tight text-[var(--ink)] mt-1.5">
                Built for Commercial, Institutional &amp; Trade Projects
              </h2>
            </div>
            <Link href="/architects-interior-designers" className="sanra-text-link">
              For Architects &amp; Designers <ArrowRight size={15} aria-hidden="true" />
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {AUDIENCE_SECTORS.map((sector) => {
              const Icon = sector.icon;
              return (
                <Link
                  key={sector.label}
                  href={sector.href}
                  className="flex items-center gap-3 p-4 border border-[var(--line)] bg-white hover:border-[var(--ink)] transition-colors"
                >
                  <Icon size={18} className="text-[var(--rust)] shrink-0" aria-hidden="true" />
                  <span className="text-xs font-semibold text-[var(--ink)]">
                    {sector.label}
                  </span>
                </Link>
              );
            })}
          </div>
        </div>
      </section>

      {/* 4. Selected Projects / Verified Manufacturing Examples */}
      <Suspense fallback={null}>
        <PublishedProjectsPreview />
      </Suspense>

      {/* 5. Compact Furniture Catalogue Introduction */}
      <section className="sanra-section sanra-section--border" aria-labelledby="catalogue-intro-heading">
        <div className="sanra-container space-y-6">
          <div className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-4">
            <div className="max-w-2xl space-y-2">
              <p className="sanra-label">Active Product Division</p>
              <h2 id="catalogue-intro-heading" className="text-2xl sm:text-3xl font-semibold tracking-tight text-[var(--ink)]">
                Commercial &amp; Steel Furniture Catalogue
              </h2>
              <p className="text-sm text-[var(--muted)] leading-relaxed">
                Alongside project-based fabrication, we manufacture standard and made-to-order steel chairs, stools, tables, and dining sets with transparent factory pricing.
              </p>
            </div>
            <Link href="/products" className="sanra-button sanra-button--ink shrink-0">
              Explore Furniture Catalogue <ArrowRight size={16} aria-hidden="true" />
            </Link>
          </div>

          <div className="flex flex-wrap gap-2.5">
            {CATALOGUE_LINKS.map((item) => (
              <Link
                key={item.label}
                href={item.href}
                className="px-4 py-2 border border-[var(--line)] bg-white text-xs font-semibold text-[var(--ink)] hover:border-[var(--ink)] transition-colors"
              >
                {item.label}
              </Link>
            ))}
          </div>

          {featuredProducts.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 pt-2">
              {featuredProducts.map((product) => (
                <ProductCard key={product.id} product={product} />
              ))}
            </div>
          )}
        </div>
      </section>

      {/* 6. Custom Project Enquiry */}
      <section className="sanra-section sanra-section--ivory sanra-section--border" aria-labelledby="project-cta-heading">
        <div className="sanra-container flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
          <div className="max-w-2xl space-y-2">
            <p className="sanra-label">Project &amp; BOQ Desk</p>
            <h2 id="project-cta-heading" className="text-2xl sm:text-3xl font-semibold tracking-tight text-[var(--ink)]">
              Have drawings, a BOQ, or custom steel fabrication requirements?
            </h2>
            <p className="text-sm text-[var(--muted)] leading-relaxed">
              Share your project scope, dimensions, or material requirements directly with Indian Make Steel Industries for technical feasibility and a factory quotation.
            </p>
          </div>
          <div className="sanra-actions shrink-0">
            <Link href="/request-project-quote" className="sanra-button sanra-button--ink">
              Discuss Your Project <ArrowRight size={16} aria-hidden="true" />
            </Link>
            {company.whatsappNumber && (
              <a
                href={whatsappHref(
                  "Hello SANRA LIVING, I would like to discuss a custom steel fabrication or architectural metalwork project."
                )}
                target="_blank"
                rel="noopener noreferrer"
                className="sanra-button sanra-button--outline"
              >
                <MessageSquare size={15} aria-hidden="true" />
                WhatsApp Factory Desk
              </a>
            )}
          </div>
        </div>
      </section>

      {/* 7. Company & Factory Information */}
      <section className="sanra-section" aria-labelledby="factory-info-heading">
        <div className="sanra-container">
          <div className="border border-[var(--line)] bg-white p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
            <div className="space-y-2">
              <div className="flex items-center gap-2 text-[var(--rust)]">
                <Factory size={16} aria-hidden="true" />
                <span className="sanra-label">Factory &amp; Manufacturing Partner</span>
              </div>
              <h2 id="factory-info-heading" className="text-xl font-semibold text-[var(--ink)]">
                {company.manufacturer}
              </h2>
              <p className="text-sm text-[var(--muted)]">{company.address}</p>
              <p className="text-xs text-[var(--muted)]">{WORKING_HOURS}</p>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              {company.phone && (
                <a href={company.phoneHref} className="sanra-button sanra-button--outline">
                  <Phone size={15} aria-hidden="true" />
                  {company.phone}
                </a>
              )}
              {company.email && (
                <a href={`mailto:${company.email}`} className="sanra-button sanra-button--outline">
                  <Mail size={15} aria-hidden="true" />
                  {company.email}
                </a>
              )}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
