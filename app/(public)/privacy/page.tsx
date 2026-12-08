import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import SectionHeading from "@/components/SectionHeading";
import { company, whatsappHref } from "@/lib/company";

export const metadata: Metadata = {
  title: "Privacy Policy | SANRA LIVING",
  description:
    "How SANRA LIVING (Indian Make Steel Industries) collects, stores, and protects project enquiries, drawings, BOQ documents, and order records.",
  alternates: { canonical: "/privacy" },
};

export default function PrivacyPage() {
  return (
    <div className="sanra-subpage min-h-[70vh] py-12 md:py-16">
      <div className="sanra-container max-w-3xl">
        <div className="mb-6">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--muted)] hover:text-[var(--ink)] uppercase tracking-wider"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back to Home
          </Link>
        </div>

        <SectionHeading
          badge="Legal & Data Handling (Draft — Pending Legal Review)"
          title="Privacy Policy"
          subtitle={`How ${company.brand} (${company.manufacturer}) handles enquiry details, project drawings, BOQ attachments, and order records.`}
          align="left"
          as="h1"
        />

        <div className="space-y-8 text-sm text-[var(--muted)] leading-relaxed border-t border-[var(--line)] pt-8">
          <section>
            <h2 className="text-base font-bold text-[var(--ink)] mb-2">
              1. Information We Collect
            </h2>
            <p>
              When you submit a project quotation request, architect trade enquiry, sample request, CAD reference request, or bulk quote, we collect the contact details you provide (name, phone number, optional email, company/studio name, city, and role) along with project specifications, dimensions, quantities, and notes.
            </p>
            <p className="mt-2">
              For manufacturing orders, we collect billing, delivery, GST, and warranty certificate details required to fabricate, dispatch, and service your order.
            </p>
          </section>

          <section>
            <h2 className="text-base font-bold text-[var(--ink)] mb-2">
              2. Client Drawings, BOQs &amp; Project Attachments
            </h2>
            <p>
              Architectural drawings, CAD/SketchUp files, PDFs, BOQ spreadsheets, and reference photographs uploaded through our Project Quote form are stored in private, access-restricted cloud storage. These files are never published publicly and are accessed only by authorized {company.manufacturer} personnel for technical feasibility review and quotation preparation.
            </p>
          </section>

          <section>
            <h2 className="text-base font-bold text-[var(--ink)] mb-2">
              3. How We Use Information
            </h2>
            <p>
              Enquiry and project details are used strictly to evaluate fabrication feasibility, prepare quotations, coordinate sample dispatches, and fulfill orders. We do not sell customer data or share proprietary project drawings with third-party marketers.
            </p>
          </section>

          <section>
            <h2 className="text-base font-bold text-[var(--ink)] mb-2">
              4. Analytics &amp; Attribution
            </h2>
            <p>
              Where analytics is enabled, we record page interactions and campaign attribution (such as UTM parameters) to understand website performance. Personal contact details (names, phone numbers, emails) and uploaded technical drawing filenames are never transmitted to analytics providers.
            </p>
          </section>

          <section>
            <h2 className="text-base font-bold text-[var(--ink)] mb-2">
              5. Storage, Retention &amp; Your Rights
            </h2>
            <p>
              Data is hosted on managed cloud infrastructure with role-based administrative access controls. You may request correction or deletion of enquiry details and attached project files by contacting our factory desk, subject to statutory GST, invoicing, and warranty record-keeping obligations.
            </p>
          </section>

          <section className="border-t border-[var(--line)] pt-6">
            <h2 className="text-base font-bold text-[var(--ink)] mb-2">
              6. Factory Data Contact
            </h2>
            <p>{company.manufacturer} ({company.brand})</p>
            {company.address && <p>{company.address}</p>}
            {company.phone && <p className="mt-1">Phone: {company.phone}</p>}
            {company.email && <p className="mt-1">Email: {company.email}</p>}
            <a
              href={whatsappHref(
                "Hello SANRA LIVING, I have a question regarding privacy or my project data."
              )}
              target="_blank"
              rel="noopener noreferrer"
              className="sanra-text-link mt-3"
            >
              Contact Factory Desk on WhatsApp
            </a>
          </section>
        </div>
      </div>
    </div>
  );
}
