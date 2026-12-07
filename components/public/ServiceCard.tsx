import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";

interface ServiceCardProps {
  index: string;
  title: string;
  description: string;
  specNote?: string;
  href: string;
  ctaLabel?: string;
  imageSrc?: string;
  imageAlt?: string;
  isIllustrative?: boolean;
}

export default function ServiceCard({
  index,
  title,
  description,
  specNote,
  href,
  ctaLabel = "Explore capability",
  imageSrc,
  imageAlt,
  isIllustrative = true,
}: ServiceCardProps) {
  return (
    <article className="sanra-service-card">
      <div>
        {imageSrc && (
          <Link
            href={href}
            className="relative block aspect-[16/10] w-full overflow-hidden bg-[var(--surface-steel)] mb-5"
          >
            <Image
              src={imageSrc}
              alt={imageAlt || title}
              fill
              sizes="(max-width: 760px) 94vw, (max-width: 1120px) 46vw, 24vw"
              className="object-cover transition-transform duration-500 hover:scale-[1.03]"
            />
            {isIllustrative && (
              <span className="sanra-illustrative-tag absolute bottom-2 left-2">
                Illustrative
              </span>
            )}
          </Link>
        )}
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
