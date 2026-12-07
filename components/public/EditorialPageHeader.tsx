import Link from "next/link";
import { ArrowRight } from "lucide-react";
import Breadcrumbs, { type BreadcrumbItem } from "./Breadcrumbs";

interface ActionLink {
  label: string;
  href: string;
  variant?: "ink" | "rust" | "paper" | "outline" | "link";
}

interface EditorialPageHeaderProps {
  breadcrumbs?: BreadcrumbItem[];
  eyebrow: string;
  title: string;
  subtitle: string;
  surface?: "ivory" | "charcoal";
  primaryAction?: ActionLink;
  secondaryAction?: ActionLink;
}

export default function EditorialPageHeader({
  breadcrumbs,
  eyebrow,
  title,
  subtitle,
  surface = "ivory",
  primaryAction,
  secondaryAction,
}: EditorialPageHeaderProps) {
  const isCharcoal = surface === "charcoal";

  return (
    <section
      className={`sanra-masthead ${isCharcoal ? "sanra-masthead--charcoal sanra-section--charcoal" : ""}`}
    >
      <div className="sanra-container">
        {breadcrumbs && breadcrumbs.length > 0 && <Breadcrumbs items={breadcrumbs} />}
        <p className="sanra-label">{eyebrow}</p>
        <h1>{title}</h1>
        <p className="sanra-lead">{subtitle}</p>
        {(primaryAction || secondaryAction) && (
          <div className="sanra-actions">
            {primaryAction && (
              <Link
                href={primaryAction.href}
                className={`sanra-button ${
                  primaryAction.variant === "paper"
                    ? "sanra-button--paper"
                    : primaryAction.variant === "ink"
                      ? "sanra-button--ink"
                      : "sanra-button--rust"
                }`}
              >
                {primaryAction.label}
                <ArrowRight size={15} aria-hidden="true" />
              </Link>
            )}
            {secondaryAction && (
              <Link
                href={secondaryAction.href}
                className={
                  secondaryAction.variant === "outline"
                    ? "sanra-button sanra-button--outline"
                    : "sanra-text-link"
                }
              >
                {secondaryAction.label}
              </Link>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
