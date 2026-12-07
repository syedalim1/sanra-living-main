import "server-only";

import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { getCachedPublishedProjectsPreview } from "@/lib/catalog/publicCatalogService";
import WatermarkedImage from "@/components/WatermarkedImage";

export default async function PublishedProjectsPreview() {
  const rawProjects = await getCachedPublishedProjectsPreview(6).catch(() => []);

  // Exclude single-chair Sulur sample record from homepage featured presentation
  // while preserving the original database record on /projects.
  const projects = rawProjects
    .filter((proj) => {
      const hay = `${proj.title} ${proj.location ?? ""}`.toLowerCase();
      if (hay.includes("sulur")) return false;
      return true;
    })
    .slice(0, 3);

  if (projects.length === 0) return null;

  return (
    <section
      className="sanra-section sanra-section--border"
      aria-labelledby="projects-preview-heading"
    >
      <div className="sanra-container">
        <header className="sanra-section-intro">
          <div>
            <p className="sanra-label">Verified Completed Projects</p>
            <h2 id="projects-preview-heading" className="sanra-h2 mt-2">
              Completed factory deliveries.
            </h2>
          </div>
          <Link className="sanra-text-link" href="/projects">
            Explore all projects <ArrowUpRight size={16} aria-hidden="true" />
          </Link>
        </header>

        <div className="sanra-grid-3">
          {projects.map((proj) => (
            <article key={proj.id} className="sanra-project-card">
              {proj.photo_urls[0] && (
                <Link href="/projects" className="sanra-project-card-media">
                  <WatermarkedImage
                    src={proj.photo_urls[0]}
                    alt={`${proj.title} — ${proj.location ?? "Coimbatore"}`}
                    aspectRatio="video"
                    sizes="(max-width: 768px) 100vw, 33vw"
                  />
                  <span className="sanra-illustrative-tag absolute bottom-2.5 left-2.5">
                    Verified Project
                  </span>
                </Link>
              )}
              <div className="sanra-project-card-body">
                <p className="sanra-label">
                  {proj.product_type}
                  {proj.location ? ` · ${proj.location}` : ""}
                </p>
                <h3>
                  <Link href="/projects">{proj.title}</Link>
                </h3>
                {proj.quantity != null && proj.quantity > 0 && (
                  <p className="sanra-project-card-meta">
                    Quantity supplied: {proj.quantity.toLocaleString("en-IN")}{" "}
                    {proj.quantity === 1 ? "piece" : "pieces"}
                  </p>
                )}
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
