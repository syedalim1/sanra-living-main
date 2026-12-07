import { Suspense } from "react";
import type { Metadata } from "next";
import EditorialPageHeader from "@/components/public/EditorialPageHeader";
import ProjectQuoteWizard from "@/components/b2b/ProjectQuoteWizard";
import { company, WORKING_HOURS } from "@/lib/company";
import { SITE_NAME, SITE_URL } from "@/lib/site";

export const metadata: Metadata = {
  title: "Request a Project Quote | Custom Steel Fabrication | SANRA LIVING",
  description:
    "Submit your architectural drawings, BOQ, material preferences, and project quantities for a custom metal fabrication or commercial furniture quotation from Indian Make Steel Industries, SIDCO Coimbatore.",
  alternates: { canonical: "/request-project-quote" },
  openGraph: {
    type: "website",
    siteName: SITE_NAME,
    title: "Request a Project Quote | SANRA LIVING",
    description:
      "Multi-step B2B project enquiry for architects, interior designers, contractors, and commercial buyers.",
    url: `${SITE_URL}/request-project-quote`,
    images: [
      {
        url: "/og-default.png",
        width: 1200,
        height: 630,
        alt: "Request a project quote from SANRA LIVING",
      },
    ],
  },
};

async function WizardWithParams({
  searchParams,
}: {
  searchParams: Promise<{ service?: string }>;
}) {
  const { service } = await searchParams;
  return <ProjectQuoteWizard defaultService={service ?? ""} />;
}

export default function RequestProjectQuotePage({
  searchParams,
}: {
  searchParams: Promise<{ service?: string }>;
}) {
  return (
    <div className="sanra-subpage">
      <EditorialPageHeader
        breadcrumbs={[
          { label: "Home", href: "/" },
          { label: "Request Project Quote" },
        ]}
        eyebrow="Project Desk · Indian Make Steel Industries"
        title="Request a project quotation."
        subtitle="Share your contact details, project scope, dimensions, and drawings or BOQs. Every enquiry receives a unique reference number for follow-up."
        surface="ivory"
      />

      <section className="sanra-section">
        <div className="sanra-container grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_320px] gap-10 items-start">
          <Suspense fallback={<ProjectQuoteWizard defaultService="" />}>
            <WizardWithParams searchParams={searchParams} />
          </Suspense>

          <aside className="border border-[var(--line)] bg-[var(--ivory)] p-6 space-y-5 text-xs">
            <div>
              <p className="sanra-label">Direct Factory Desk</p>
              <h2 className="text-base font-semibold text-[var(--ink)] mt-1">
                {company.manufacturer}
              </h2>
              <p className="mt-2 text-[var(--muted)] leading-relaxed">{company.address}</p>
            </div>
            <div className="border-t border-[var(--line)] pt-4 space-y-1.5 text-[var(--muted)]">
              <p>
                <strong className="text-[var(--ink)]">Phone:</strong> {company.phone}
              </p>
              <p>
                <strong className="text-[var(--ink)]">Email:</strong> {company.email}
              </p>
              <p>
                <strong className="text-[var(--ink)]">Hours:</strong> {WORKING_HOURS}
              </p>
            </div>
            <div className="border-t border-[var(--line)] pt-4 text-[var(--muted)] leading-relaxed">
              <strong className="block text-[var(--ink)] mb-1">Confidentiality &amp; Privacy</strong>
              Uploaded drawings and BOQ files are stored privately and accessed only by authorized factory personnel.
            </div>
          </aside>
        </div>
      </section>
    </div>
  );
}
