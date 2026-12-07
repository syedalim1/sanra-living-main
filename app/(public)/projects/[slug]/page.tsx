import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import Breadcrumbs from "@/components/public/Breadcrumbs";
import WatermarkedImage from "@/components/WatermarkedImage";
import PageViewEvent from "@/components/public/PageViewEvent";
import { getPublishedProjectBySlug, listPublishedProjects } from "@/lib/media/projects";
import { company, whatsappHref } from "@/lib/company";
import { SITE_NAME, SITE_URL } from "@/lib/site";

interface ProjectDetailProps {
  params: Promise<{ slug: string }>;
}

export const instant = false;

export async function generateMetadata({ params }: ProjectDetailProps): Promise<Metadata> {
  const { slug } = await params;
  const project = await getPublishedProjectBySlug(slug);
  if (!project) return {};

  const title = project.seo_title || `${project.title} — ${project.location} | SANRA LIVING`;
  const description =
    project.seo_description ||
    project.delivery_details ||
    `${project.project_category} fabrication and supply in ${project.location} by Indian Make Steel Industries, Coimbatore.`;

  return {
    title,
    description,
    alternates: { canonical: `/projects/${encodeURIComponent(project.slug)}` },
    openGraph: {
      type: "article",
      siteName: SITE_NAME,
      title,
      description,
      url: `${SITE_URL}/projects/${encodeURIComponent(project.slug)}`,
    },
  };
}

export default async function ProjectDetailPage({ params }: ProjectDetailProps) {
  await connection();
  const { slug } = await params;
  const project = await getPublishedProjectBySlug(slug);
  if (!project) notFound();

  const allProjects = await listPublishedProjects();
  const relatedProjects = allProjects
    .filter((p) => p.id !== project.id)
    .slice(0, 3);

  const formattedDate = project.delivery_date
    ? new Intl.DateTimeFormat("en-IN", {
        day: "numeric",
        month: "short",
        year: "numeric",
        timeZone: "UTC",
      }).format(new Date(project.delivery_date))
    : null;

  const breadcrumbJsonLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: SITE_URL },
      { "@type": "ListItem", position: 2, name: "Projects", item: `${SITE_URL}/projects` },
      {
        "@type": "ListItem",
        position: 3,
        name: project.title,
        item: `${SITE_URL}/projects/${encodeURIComponent(project.slug)}`,
      },
    ],
  };

  return (
    <div className="sanra-subpage">
      <PageViewEvent
        eventName="project_viewed"
        params={{ project_slug: project.slug, category: project.project_category }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(breadcrumbJsonLd).replace(/</g, "\\u003c"),
        }}
      />

      {/* Project Header */}
      <section className="sanra-masthead">
        <div className="sanra-container">
          <Breadcrumbs
            items={[
              { label: "Home", href: "/" },
              { label: "Projects", href: "/projects" },
              { label: project.title },
            ]}
          />
          <p className="sanra-label">
            Verified Completed Project · {project.project_category}
          </p>
          <h1>{project.title}</h1>
          <p className="sanra-lead">
            {project.delivery_details ||
              `${project.product_type} fabricated and supplied for ${project.location}.`}
          </p>
          <div className="sanra-actions">
            <Link href="/request-project-quote" className="sanra-button sanra-button--rust">
              Request a Similar Project <ArrowRight size={15} aria-hidden="true" />
            </Link>
            <Link href="/projects" className="sanra-text-link">
              All projects
            </Link>
          </div>
        </div>
      </section>

      {/* Project Specification Table + Image Gallery */}
      <section className="sanra-section">
        <div className="sanra-container sanra-grid-2 items-start">
          {/* Metadata & Technical Specs */}
          <div className="border-t border-[var(--line)]">
            <dl className="divide-y divide-[var(--line)] border-b border-[var(--line)] text-sm">
              <div className="py-3.5 grid grid-cols-[140px_1fr] gap-4">
                <dt className="text-[var(--muted)] font-medium">Location</dt>
                <dd className="font-semibold text-[var(--ink)]">{project.location}</dd>
              </div>
              <div className="py-3.5 grid grid-cols-[140px_1fr] gap-4">
                <dt className="text-[var(--muted)] font-medium">Category</dt>
                <dd className="font-semibold text-[var(--ink)]">{project.project_category}</dd>
              </div>
              <div className="py-3.5 grid grid-cols-[140px_1fr] gap-4">
                <dt className="text-[var(--muted)] font-medium">Scope / Type</dt>
                <dd className="text-[var(--ink)]">{project.scope_of_work || project.product_type}</dd>
              </div>
              {project.client_authorized && project.client_name && (
                <div className="py-3.5 grid grid-cols-[140px_1fr] gap-4">
                  <dt className="text-[var(--muted)] font-medium">Client</dt>
                  <dd className="font-semibold text-[var(--ink)]">{project.client_name}</dd>
                </div>
              )}
              {project.quantity > 0 && (
                <div className="py-3.5 grid grid-cols-[140px_1fr] gap-4">
                  <dt className="text-[var(--muted)] font-medium">Quantity</dt>
                  <dd className="text-[var(--ink)]">
                    {project.quantity.toLocaleString("en-IN")} units
                  </dd>
                </div>
              )}
              {formattedDate && (
                <div className="py-3.5 grid grid-cols-[140px_1fr] gap-4">
                  <dt className="text-[var(--muted)] font-medium">Completed / Delivered</dt>
                  <dd className="text-[var(--ink)]">
                    <time dateTime={project.delivery_date ?? undefined}>{formattedDate}</time>
                  </dd>
                </div>
              )}
              {project.client_requirements && (
                <div className="py-3.5 grid grid-cols-[140px_1fr] gap-4">
                  <dt className="text-[var(--muted)] font-medium">Requirements</dt>
                  <dd className="text-[var(--ink)]">{project.client_requirements}</dd>
                </div>
              )}
              {project.materials && (
                <div className="py-3.5 grid grid-cols-[140px_1fr] gap-4">
                  <dt className="text-[var(--muted)] font-medium">Materials</dt>
                  <dd className="text-[var(--ink)]">{project.materials}</dd>
                </div>
              )}
              {project.fabrication_process && (
                <div className="py-3.5 grid grid-cols-[140px_1fr] gap-4">
                  <dt className="text-[var(--muted)] font-medium">Fabrication Process</dt>
                  <dd className="text-[var(--ink)]">{project.fabrication_process}</dd>
                </div>
              )}
              {project.finish_specifications && (
                <div className="py-3.5 grid grid-cols-[140px_1fr] gap-4">
                  <dt className="text-[var(--muted)] font-medium">Finishes</dt>
                  <dd className="text-[var(--ink)]">{project.finish_specifications}</dd>
                </div>
              )}
            </dl>

            <div className="mt-8 space-y-2">
              <p className="sanra-label">Related Fabrication Services</p>
              <div className="flex flex-wrap gap-4 pt-1">
                <Link href="/services/custom-metal-fabrication" className="sanra-text-link">
                  Custom Metal Fabrication
                </Link>
                <Link href="/services/commercial-furniture-manufacturing" className="sanra-text-link">
                  Commercial Furniture
                </Link>
                <Link href="/services/architectural-interior-metalwork" className="sanra-text-link">
                  Architectural Metalwork
                </Link>
              </div>
            </div>
          </div>

          {/* Image & Video Gallery */}
          <div className="space-y-4">
            {project.photo_urls.map((url, idx) => (
              <figure key={url} className="sanra-media-frame">
                <WatermarkedImage
                  src={url}
                  alt={`${project.title} — photograph ${idx + 1}`}
                  aspectRatio="video"
                  sizes="(max-width: 768px) 94vw, 46vw"
                />
              </figure>
            ))}

            {project.video_urls.length > 0 && (
              <div className="pt-4 space-y-4">
                <p className="sanra-label">Project Videos</p>
                {project.video_urls.map((videoUrl, idx) => (
                  <video
                    key={videoUrl}
                    controls
                    preload="metadata"
                    className="w-full border border-[var(--line)] bg-black"
                    aria-label={`${project.title} video ${idx + 1}`}
                  >
                    <source src={videoUrl} />
                  </video>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Related Verified Projects */}
      {relatedProjects.length > 0 && (
        <section className="sanra-section sanra-section--ivory sanra-section--border">
          <div className="sanra-container">
            <header className="sanra-section-intro">
              <div>
                <p className="sanra-label">More Verified Work</p>
                <h2 className="sanra-h2 mt-2">Related deliveries.</h2>
              </div>
              <Link href="/projects" className="sanra-text-link">
                All projects <ArrowUpRight size={15} aria-hidden="true" />
              </Link>
            </header>

            <div className="sanra-grid-3">
              {relatedProjects.map((rel) => (
                <article key={rel.id} className="sanra-project-card">
                  <Link
                    href={`/projects/${encodeURIComponent(rel.slug)}`}
                    className="sanra-project-card-media"
                  >
                    <WatermarkedImage
                      src={rel.cover_image_url ?? rel.photo_urls[0]}
                      alt={`${rel.title} — ${rel.location}`}
                      aspectRatio="video"
                      sizes="(max-width: 768px) 94vw, 31vw"
                    />
                  </Link>
                  <div className="sanra-project-card-body">
                    <p className="sanra-label">
                      {rel.project_category} · {rel.location}
                    </p>
                    <h3>
                      <Link href={`/projects/${encodeURIComponent(rel.slug)}`}>
                        {rel.title}
                      </Link>
                    </h3>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Request Similar Project CTA */}
      <section className="sanra-quote">
        <div className="sanra-container sanra-quote-inner">
          <div>
            <p className="sanra-label text-[#ffe6d8] mb-2">Similar Specification</p>
            <h2 className="sanra-display">Request a similar project.</h2>
            <p>
              Reference &ldquo;{project.title}&rdquo; when contacting our SIDCO Coimbatore factory desk.
            </p>
          </div>
          <div className="sanra-actions">
            <Link href="/request-project-quote" className="sanra-button sanra-button--paper">
              Discuss Your Project <ArrowRight size={15} aria-hidden="true" />
            </Link>
            {company.whatsappNumber && (
              <a
                href={whatsappHref(
                  `Hello SANRA LIVING, I would like to discuss a project similar to "${project.title}".`
                )}
                target="_blank"
                rel="noopener noreferrer"
                className="sanra-text-link"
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
