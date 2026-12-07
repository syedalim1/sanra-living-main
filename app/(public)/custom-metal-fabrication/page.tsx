import type { Metadata } from "next";
import Link from "next/link";
import { SITE_URL } from "@/lib/site";

const url = `${SITE_URL}/custom-metal-fabrication`;
const title = "Custom Steel & Metal Fabrication in Coimbatore | SANRA LIVING";
const description = "Discuss made-to-drawing MS and stainless steel fabrication, custom furniture frames and interior metalwork with Indian Make Steel Industries in SIDCO, Coimbatore.";

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: url },
  openGraph: { title, description, url, type: "website", images: ["/og-default.png"] },
  twitter: { card: "summary_large_image", title, description, images: ["/og-default.png"] },
};

const scopes = [
  { title: "Custom furniture & frames", text: "Steel table bases, seating frames and made-to-size furniture for residential and commercial interiors." },
  { title: "Interior metalwork enquiries", text: "Discuss metal partitions, shelving frames, display fixtures and other drawing-led interior components. Each scope is subject to fabrication feasibility." },
  { title: "Commercial & hospitality projects", text: "Coordinate repeatable steel furniture and frame requirements for cafés, restaurants, offices and institutional spaces." },
];
const steps = [
  ["Share the brief", "Send a drawing, reference photo, dimensions, material preference, quantity and required date."],
  ["Review feasibility", "Discuss fabrication method, finish, tolerances, site constraints and any specialist processes before pricing."],
  ["Approve the scope", "Confirm drawings, sample requirements, quote, delivery and installation responsibilities before production."],
  ["Fabricate & dispatch", "Coordinate production, checks, packing and delivery according to the agreed project scope."],
];

export default function CustomMetalFabrication() {
  return (
    <main className="mx-auto w-full max-w-6xl px-5 py-12 sm:px-8 sm:py-20">
      <p className="mb-4 text-sm font-semibold uppercase tracking-widest text-neutral-600">Indian Make Steel Industries · SIDCO, Coimbatore</p>
      <h1 className="max-w-4xl text-4xl font-semibold tracking-tight sm:text-6xl">Custom steel fabrication for architects &amp; interior projects.</h1>
      <p className="mt-6 max-w-3xl text-lg leading-relaxed text-neutral-700">Work directly with our factory on mild steel and stainless steel furniture, frames and drawing-led metalwork. Bring your concept, dimensions or BOQ for a feasibility review and project quotation.</p>
      <div className="mt-8 flex flex-wrap gap-4">
        <Link className="rounded-md bg-neutral-900 px-6 py-3 font-semibold text-white" href="/b2b">Discuss your project</Link>
        <Link className="rounded-md border border-neutral-300 px-6 py-3 font-semibold" href="/contact">Contact the factory</Link>
      </div>
      <section className="mt-16" aria-labelledby="scope">
        <h2 id="scope" className="text-3xl font-semibold">What we can discuss</h2>
        <div className="mt-6 grid gap-5 md:grid-cols-3">
          {scopes.map(({ title, text }) => <article key={title} className="rounded-lg border border-neutral-200 p-6"><h3 className="text-xl font-semibold">{title}</h3><p className="mt-3 leading-relaxed text-neutral-700">{text}</p></article>)}
        </div>
      </section>
      <section className="mt-16" aria-labelledby="process">
        <h2 id="process" className="text-3xl font-semibold">From drawing to fabrication</h2>
        <ol className="mt-6 grid gap-6 sm:grid-cols-2">
          {steps.map(([title, text], i) => <li key={title} className="border-t border-neutral-300 pt-5"><span className="text-sm text-neutral-600">0{i+1}</span><h3 className="mt-2 text-xl font-semibold">{title}</h3><p className="mt-2 leading-relaxed text-neutral-700">{text}</p></li>)}
        </ol>
      </section>
      <section className="mt-16 rounded-lg bg-neutral-100 p-6 sm:p-10" aria-labelledby="partners">
        <h2 id="partners" className="text-3xl font-semibold">For architects, designers &amp; project contractors</h2>
        <p className="mt-4 max-w-3xl leading-relaxed text-neutral-700">Tell us whether you need a prototype, a one-off custom piece or a repeat order. We will review material, dimensions, finish and delivery requirements before confirming the scope. GST invoicing is available. Site installation and specialist finishes must be agreed separately.</p>
        <div className="mt-6 flex flex-wrap gap-5">
          <Link className="font-semibold underline underline-offset-4" href="/b2b">Trade enquiries &amp; samples</Link>
          <Link className="font-semibold underline underline-offset-4" href="/projects">Published projects</Link>
          <Link className="font-semibold underline underline-offset-4" href="/products">Furniture catalog</Link>
        </div>
      </section>
    </main>
  );
}
