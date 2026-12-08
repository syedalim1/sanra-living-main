import "server-only";

import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  Factory,
  FileCheck2,
  MessageCircle,
  Package,
  ShieldCheck,
} from "lucide-react";
import SectionHeading from "@/components/SectionHeading";
import SampleRequestForm from "@/components/b2b/SampleRequestForm";
import B2BOrderToolsLoader from "@/components/b2b/B2BOrderToolsLoader";
import B2BPriceGate from "@/components/b2b/B2BPriceGate";
import CadDownloads from "@/components/b2b/CadDownloads";
import { getCachedB2BCatalogData } from "@/lib/catalog/publicCatalogService";
import { company, whatsappHref } from "@/lib/company";

export const instant = false;

export const metadata: Metadata = {
  title: "Projects & B2B | SANRA LIVING",
  description:
    "Factory-direct steel furniture for cafes, offices, hostels, hospitals and architects. Request samples, estimate room layouts, build a bulk order sheet and download CAD models.",
  alternates: { canonical: "/b2b" },
  openGraph: {
    title: "Projects & B2B | SANRA LIVING",
    description: "Samples, room estimates, bulk order sheets and CAD models for commercial furniture projects.",
    url: "/b2b",
    images: [{ url: "/og-default.png", width: 1200, height: 630, alt: "SANRA LIVING projects desk" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "Projects & B2B | SANRA LIVING",
    description: "Samples, room estimates, bulk order sheets and CAD models for commercial furniture projects.",
    images: ["/og-default.png"],
  },
};

const WHY_CARDS = [
  {
    icon: Factory,
    title: "Direct SIDCO Coimbatore Factory",
    body: "One production line from cutting to finishing, without showroom layers.",
  },
  {
    icon: FileCheck2,
    title: "GST Invoice Available",
    body: "Commercial GST invoicing for business procurement.",
  },
  {
    icon: ShieldCheck,
    title: "Product-specific warranty",
    body: "Warranty terms stated per product and issued on each official certificate.",
  },
  {
    icon: Package,
    title: "Flat-Pack for Pan-India projects",
    body: "Knock-down options for multi-city rollouts and courier-friendly dispatch.",
  },
];

export default async function B2BPage() {
  const { products, bulkProducts, groups, options, cadFiles } =
    await getCachedB2BCatalogData();

  const projectWhatsApp = whatsappHref(
    "Hi SANRA LIVING, I'd like to talk to your project team about a bulk furniture requirement."
  );

  return (
    <div className="sanra-subpage min-h-[70vh]">
      <div className="sanra-container py-8 md:py-12">
        <div className="mb-6">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-neutral-600 hover:text-black uppercase tracking-wider transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back to Home
          </Link>
        </div>

        <section className="sanra-trade-masthead">
          <div className="max-w-3xl space-y-5 relative z-10">
            <span className="sanra-label flex items-center gap-2">
              <Building2 className="w-4 h-4" />
              Projects & Commercial
            </span>
            <h1 className="sanra-display">
              Trade &amp; projects.
            </h1>
            <p className="text-sm sm:text-base text-neutral-300 leading-relaxed max-w-2xl">
              One factory desk for samples, room estimates, bulk pricing and CAD
              references. Built in SIDCO Coimbatore for projects across India.
            </p>
            <div className="flex flex-wrap gap-3 pt-2">
              <Link
                href="/request-project-quote"
                className="sanra-button sanra-button--paper"
              >
                Submit Drawings / Project Quote
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
              <a
                href="#sample"
                className="sanra-button sanra-button--rust"
              >
                Request Sample
                <ArrowRight className="w-3.5 h-3.5" />
              </a>
              <a
                href="#bulk"
                className="sanra-button sanra-button--outline border-[#4f5452] text-white hover:bg-[#2b2e2d]"
              >
                Build Bulk Quote
                <ArrowRight className="w-3.5 h-3.5" />
              </a>
            </div>
          </div>
        </section>

        <section className="py-10 md:py-12">
          <SectionHeading
            badge="Project Advantages"
            title="Why SANRA for projects"
            subtitle="Straight factory coordination, clear commercial documents and project-ready dispatch options."
            align="left"
          />
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mt-6">
            {WHY_CARDS.map((card) => {
              const Icon = card.icon;
              return (
                <div
                  key={card.title}
                  className="sanra-trade-benefit space-y-3"
                >
                  <Icon className="w-6 h-6 text-neutral-800" />
                  <h3 className="text-sm font-bold text-[#111111]">{card.title}</h3>
                  <p className="text-[11px] text-neutral-600 leading-relaxed">
                    {card.body}
                  </p>
                </div>
              );
            })}
          </div>
        </section>

        <section id="sample" className="scroll-mt-24 pb-10 md:pb-12">
          <SectionHeading
            badge="Express Sample Request"
            title="See and feel the material first"
            subtitle="Tell us what you need. Express sample requests are prioritized."
            align="left"
          />
          <div className="mt-6 bg-white rounded-xl border border-neutral-200 p-5 sm:p-7">
            <SampleRequestForm
              products={products}
              whatsappNumber={company.whatsappNumber}
            />
          </div>
        </section>

        <div className="space-y-8 pb-10 md:pb-12">
          <B2BPriceGate>
            <B2BOrderToolsLoader
              products={bulkProducts}
              groups={groups}
              options={options}
              whatsappNumber={company.whatsappNumber}
            />
          </B2BPriceGate>
        </div>

        <section id="cad" className="scroll-mt-24 pb-10 md:pb-12">
          <SectionHeading
            badge="CAD References"
            title={
              cadFiles.length > 0
                ? "Free 3D CAD / SketchUp Models"
                : "Request CAD References"
            }
            subtitle={
              cadFiles.length > 0
                ? "Use our models as a design starting point for your drawings and layouts."
                : "Share your product or custom frame requirements to request CAD reference files from our factory desk."
            }
            align="left"
          />
          <div className="mt-6">
            <CadDownloads
              files={cadFiles}
              whatsappNumber={company.whatsappNumber}
            />
          </div>
        </section>

        <section className="sanra-quote p-6 sm:p-8 text-center space-y-4">
          <MessageCircle className="w-8 h-8 mx-auto" />
          <h2 className="text-xl sm:text-2xl font-black tracking-tight">
            Need a project conversation?
          </h2>
          <p className="text-xs sm:text-sm text-emerald-50 max-w-xl mx-auto leading-relaxed">
            Share your room list, BOQ or drawing set with our project team on
            WhatsApp.
          </p>
          <a
            href={projectWhatsApp}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 px-5 py-3 rounded-lg bg-white text-emerald-800 text-[10px] font-bold uppercase tracking-wider hover:bg-emerald-50"
          >
            <MessageCircle className="w-4 h-4" />
            Talk to our project team
          </a>
        </section>
      </div>
    </div>
  );
}
