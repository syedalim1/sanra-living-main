"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import WatermarkedImage from "@/components/WatermarkedImage";
import type { SupplyProject } from "@/lib/media/projects";
import { PROJECT_CATEGORIES, type ConceptStudy } from "@/lib/projects/concepts";

interface PortfolioShowcaseProps {
  projects: SupplyProject[];
  concepts: ConceptStudy[];
}

export default function PortfolioShowcase({
  projects,
  concepts,
}: PortfolioShowcaseProps) {
  const [selectedCategory, setSelectedCategory] = useState<string>("All");

  const filteredProjects = useMemo(() => {
    if (selectedCategory === "All") return projects;
    const catLower = selectedCategory.toLowerCase();
    return projects.filter(
      (p) =>
        p.project_category.toLowerCase() === catLower ||
        p.product_type.toLowerCase().includes(catLower)
    );
  }, [projects, selectedCategory]);

  const featuredProjects = useMemo(
    () => filteredProjects.filter((p) => p.featured),
    [filteredProjects]
  );

  const regularProjects = useMemo(
    () => filteredProjects.filter((p) => !p.featured),
    [filteredProjects]
  );

  const filteredConcepts = useMemo(() => {
    if (selectedCategory === "All") return concepts;
    return concepts.filter((c) => c.category === selectedCategory);
  }, [concepts, selectedCategory]);

  return (
    <div>
      {/* Category Filter Bar */}
      <div className="border-y border-[var(--line)] bg-[var(--chalk)]">
        <div className="sanra-container py-3 flex items-center gap-2 overflow-x-auto">
          <button
            type="button"
            onClick={() => setSelectedCategory("All")}
            className={`min-h-[44px] px-3.5 py-2 text-xs font-semibold whitespace-nowrap border transition-colors ${
              selectedCategory === "All"
                ? "bg-[var(--ink)] text-[var(--chalk)] border-[var(--ink)]"
                : "bg-transparent text-[var(--muted)] border-transparent hover:text-[var(--ink)]"
            }`}
          >
            All Categories
          </button>
          {PROJECT_CATEGORIES.map((category) => (
            <button
              key={category}
              type="button"
              onClick={() => setSelectedCategory(category)}
              className={`min-h-[44px] px-3.5 py-2 text-xs font-semibold whitespace-nowrap border transition-colors ${
                selectedCategory === category
                  ? "bg-[var(--ink)] text-[var(--chalk)] border-[var(--ink)]"
                  : "bg-transparent text-[var(--muted)] border-transparent hover:text-[var(--ink)]"
              }`}
            >
              {category}
            </button>
          ))}
        </div>
      </div>

      {/* SECTION A: VERIFIED COMPLETED PROJECTS */}
      <section className="sanra-section" aria-labelledby="verified-projects-heading">
        <div className="sanra-container">
          <header className="sanra-section-intro">
            <div>
              <p className="sanra-label">A · Verified Completed Projects</p>
              <h2 id="verified-projects-heading" className="sanra-h2 mt-2">
                Actual SANRA LIVING deliveries &amp; installations.
              </h2>
            </div>
            <p className="text-xs text-[var(--muted)] max-w-md">
              Every entry in this section represents verified factory production and delivery with authentic photographs approved for publication.
            </p>
          </header>

          {filteredProjects.length === 0 ? (
            <div className="sanra-catalog-empty">
              <p className="text-sm text-[var(--ink)] font-semibold">
                {projects.length === 0
                  ? "Verified project case studies are published here as client approvals and site photographs are finalized."
                  : `No verified completed projects are currently listed under "${selectedCategory}".`}
              </p>
              <p className="text-xs text-[var(--muted)] mt-2 max-w-xl">
                We never present stock photography or concept renders as completed client work. View our illustrative design concepts below or contact our SIDCO Coimbatore desk for relevant reference specifications.
              </p>
              <div className="sanra-actions mt-5">
                {selectedCategory !== "All" && (
                  <button
                    type="button"
                    onClick={() => setSelectedCategory("All")}
                    className="sanra-button sanra-button--outline"
                  >
                    Show All Categories
                  </button>
                )}
                <Link href="/request-project-quote" className="sanra-text-link">
                  Request project references from our factory desk
                </Link>
              </div>
            </div>
          ) : (
            <div className="space-y-12">
              {/* Featured Projects */}
              {featuredProjects.length > 0 && (
                <div>
                  <p className="sanra-label mb-5">Featured Completed Projects</p>
                  <div className="sanra-grid-2">
                    {featuredProjects.map((project) => (
                      <article key={project.id} className="sanra-project-card">
                        <Link
                          href={`/projects/${encodeURIComponent(project.slug)}`}
                          className="sanra-project-card-media"
                        >
                          <WatermarkedImage
                            src={project.cover_image_url ?? project.photo_urls[0]}
                            alt={`${project.title} — ${project.location}`}
                            aspectRatio="video"
                            sizes="(max-width: 768px) 94vw, 46vw"
                          />
                          <span className="sanra-illustrative-tag absolute bottom-2.5 left-2.5 bg-[var(--ink)] text-white border-[var(--ink)]">
                            Verified Completed Project
                          </span>
                        </Link>
                        <div className="sanra-project-card-body">
                          <p className="sanra-label">
                            {project.project_category} · {project.location}
                          </p>
                          <h3>
                            <Link href={`/projects/${encodeURIComponent(project.slug)}`}>
                              {project.title}
                            </Link>
                          </h3>
                          <p className="sanra-project-card-meta">
                            {project.quantity > 0
                              ? `${project.quantity.toLocaleString("en-IN")} ${project.quantity === 1 ? "piece" : "pieces"} · `
                              : ""}
                            {project.product_type}
                            {project.delivery_date && (
                              <>
                                {" · "}
                                <time dateTime={project.delivery_date}>
                                  {project.delivery_date}
                                </time>
                              </>
                            )}
                          </p>
                          {project.delivery_details && (
                            <p className="mt-2 text-xs text-[var(--muted)] leading-relaxed">
                              {project.delivery_details}
                            </p>
                          )}
                          <Link
                            href={`/projects/${encodeURIComponent(project.slug)}`}
                            className="sanra-text-link mt-2"
                          >
                            View project specification <ArrowUpRight size={15} aria-hidden="true" />
                          </Link>
                        </div>
                      </article>
                    ))}
                  </div>
                </div>
              )}

              {/* All Verified Projects */}
              {regularProjects.length > 0 && (
                <div className="sanra-grid-3">
                  {regularProjects.map((project) => (
                    <article key={project.id} className="sanra-project-card">
                      <Link
                        href={`/projects/${encodeURIComponent(project.slug)}`}
                        className="sanra-project-card-media"
                      >
                        <WatermarkedImage
                          src={project.cover_image_url ?? project.photo_urls[0]}
                          alt={`${project.title} — ${project.location}`}
                          aspectRatio="video"
                          sizes="(max-width: 768px) 94vw, 31vw"
                        />
                        <span className="sanra-illustrative-tag absolute bottom-2.5 left-2.5">
                          Verified Project
                        </span>
                      </Link>
                      <div className="sanra-project-card-body">
                        <p className="sanra-label">
                          {project.project_category} · {project.location}
                        </p>
                        <h3>
                          <Link href={`/projects/${encodeURIComponent(project.slug)}`}>
                            {project.title}
                          </Link>
                        </h3>
                        <p className="sanra-project-card-meta">
                          {project.quantity > 0
                            ? `${project.quantity.toLocaleString("en-IN")} ${project.quantity === 1 ? "piece" : "pieces"} · `
                            : ""}
                          {project.product_type}
                          {project.delivery_date && (
                            <>
                              {" · "}
                              <time dateTime={project.delivery_date}>
                                {project.delivery_date}
                              </time>
                            </>
                          )}
                        </p>
                        {project.delivery_details && (
                          <p className="mt-2 text-xs text-[var(--muted)] leading-relaxed">
                            {project.delivery_details}
                          </p>
                        )}
                        <Link
                          href={`/projects/${encodeURIComponent(project.slug)}`}
                          className="sanra-text-link mt-2"
                        >
                          Project details <ArrowUpRight size={15} aria-hidden="true" />
                        </Link>
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </section>

      {/* SECTION B: DESIGN CONCEPTS AND APPLICATION INSPIRATION */}
      <section
        className="sanra-section sanra-section--ivory sanra-section--border"
        aria-labelledby="design-concepts-heading"
      >
        <div className="sanra-container">
          <header className="sanra-section-intro">
            <div>
              <p className="sanra-label">B · Design Concepts &amp; Application Inspiration</p>
              <h2 id="design-concepts-heading" className="sanra-h2 mt-2">
                Illustrative fabrication &amp; finish studies.
              </h2>
            </div>
            <p className="text-xs text-[var(--muted)] max-w-md">
              Clearly separated from completed client projects. These illustrative studies demonstrate joinery, material pairings, and commercial applications available to specify.
            </p>
          </header>

          {filteredConcepts.length === 0 ? (
            <p className="text-sm text-[var(--muted)]">
              No illustrative concept studies match &ldquo;{selectedCategory}&rdquo;.{" "}
              <button
                type="button"
                onClick={() => setSelectedCategory("All")}
                className="underline underline-offset-4 text-[var(--ink)] font-semibold"
              >
                Reset filter
              </button>
            </p>
          ) : (
            <div className="sanra-grid-3">
              {filteredConcepts.map((concept) => (
                <article key={concept.id} className="sanra-project-card">
                  <Link href={concept.serviceHref} className="sanra-project-card-media">
                    <Image
                      src={concept.imageSrc}
                      alt={concept.imageAlt}
                      fill
                      sizes="(max-width: 768px) 94vw, 31vw"
                    />
                    <span className="sanra-illustrative-tag absolute bottom-2.5 left-2.5">
                      Illustrative Concept
                    </span>
                  </Link>
                  <div className="sanra-project-card-body">
                    <p className="sanra-label">{concept.category}</p>
                    <h3>
                      <Link href={concept.serviceHref}>{concept.title}</Link>
                    </h3>
                    <p className="mt-2 text-xs text-[var(--muted)] leading-relaxed">
                      {concept.summary}
                    </p>
                    <p className="sanra-project-card-meta">
                      {concept.materials} · {concept.finishes}
                    </p>
                    <Link href={concept.serviceHref} className="sanra-text-link mt-2">
                      {concept.serviceLabel} <ArrowUpRight size={15} aria-hidden="true" />
                    </Link>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Bottom CTA */}
      <section className="sanra-quote" aria-labelledby="portfolio-cta-heading">
        <div className="sanra-container sanra-quote-inner">
          <div>
            <p className="sanra-label text-[#ffe6d8] mb-2">Start a Project</p>
            <h2 id="portfolio-cta-heading" className="sanra-display">
              Have a project in planning?
            </h2>
            <p>
              Share your architectural drawings, dimensions, or bulk furniture schedule with our SIDCO Coimbatore fabrication desk.
            </p>
          </div>
          <div className="sanra-actions">
            <Link href="/request-project-quote" className="sanra-button sanra-button--paper">
              Discuss Your Project <ArrowRight size={15} aria-hidden="true" />
            </Link>
            <Link href="/architects-interior-designers" className="sanra-button sanra-button--ink">
              Architect Trade Desk
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
