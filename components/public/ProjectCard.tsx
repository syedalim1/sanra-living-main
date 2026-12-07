import Image from "next/image";
import Link from "next/link";

interface ProjectCardProps {
  imageSrc: string;
  imageAlt: string;
  eyebrow: string;
  title: string;
  meta?: string;
  href?: string;
  isIllustrative?: boolean;
}

export default function ProjectCard({
  imageSrc,
  imageAlt,
  eyebrow,
  title,
  meta,
  href = "/projects",
  isIllustrative = false,
}: ProjectCardProps) {
  return (
    <article className="sanra-project-card">
      <Link href={href} className="sanra-project-card-media">
        <Image
          src={imageSrc}
          alt={imageAlt}
          fill
          sizes="(max-width: 760px) 92vw, 44vw"
        />
        {isIllustrative && (
          <span className="sanra-illustrative-tag absolute bottom-2.5 left-2.5">
            Illustrative
          </span>
        )}
      </Link>
      <div className="sanra-project-card-body">
        <p className="sanra-label">{eyebrow}</p>
        <h3>
          <Link href={href}>{title}</Link>
        </h3>
        {meta && <p className="sanra-project-card-meta">{meta}</p>}
      </div>
    </article>
  );
}
