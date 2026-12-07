import type { Metadata } from "next";
import { connection } from "next/server";
import EditorialPageHeader from "@/components/public/EditorialPageHeader";
import PortfolioShowcase from "@/components/public/PortfolioShowcase";
import { listPublishedProjects } from "@/lib/media/projects";
import { DESIGN_CONCEPTS } from "@/lib/projects/concepts";
import { SITE_NAME, SITE_URL } from "@/lib/site";

export const metadata: Metadata = {
  title: "Projects & Design Concepts | SANRA LIVING Coimbatore",
  description:
    "Explore verified completed steel furniture and fabrication deliveries alongside clearly separated illustrative design concepts from Indian Make Steel Industries, SIDCO Coimbatore.",
  alternates: { canonical: "/projects" },
  openGraph: {
    type: "website",
    siteName: SITE_NAME,
    title: "Projects & Design Concepts | SANRA LIVING",
    description:
      "Verified completed factory deliveries and illustrative architectural metalwork concept studies.",
    url: `${SITE_URL}/projects`,
    images: [{ url: "/og-default.png", width: 1200, height: 630, alt: "SANRA LIVING portfolio" }],
  },
};

export const instant = false;

export default async function ProjectsPage() {
  await connection();
  const projects = await listPublishedProjects();

  return (
    <div className="sanra-subpage">
      <EditorialPageHeader
        breadcrumbs={[
          { label: "Home", href: "/" },
          { label: "Projects" },
        ]}
        eyebrow="Portfolio & Concept Studies · SIDCO Coimbatore"
        title="Verified work & design concepts."
        subtitle="Completed factory deliveries are documented strictly with verified photographs. Illustrative design and application concepts are displayed in a separate section below."
        surface="ivory"
        primaryAction={{
          label: "Discuss Your Project",
          href: "/request-project-quote",
          variant: "rust",
        }}
        secondaryAction={{
          label: "Explore Services",
          href: "/services",
          variant: "link",
        }}
      />

      <PortfolioShowcase projects={projects} concepts={DESIGN_CONCEPTS} />
    </div>
  );
}
