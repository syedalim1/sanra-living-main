import Link from "next/link";
import { ArrowUpRight } from "lucide-react";

interface ServiceCardProps {
  index: string;
  title: string;
  description: string;
  specNote?: string;
  href: string;
  ctaLabel?: string;
}

export default function ServiceCard({
  index,
  title,
  description,
  specNote,
  href,
  ctaLabel = "Explore capability",
}: ServiceCardProps) {
  return (
    <article className="sanra-service-card">
      <div>
        <p className="sanra-service-index">{index}</p>
        <h3>{title}</h3>
        <p>{description}</p>
      </div>
      <div>
        {specNote && <p className="sanra-service-spec">{specNote}</p>}
        <Link href={href} className="sanra-text-link">
          {ctaLabel}
          <ArrowUpRight size={15} aria-hidden="true" />
        </Link>
      </div>
    </article>
  );
}
