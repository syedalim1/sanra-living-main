import Image from "next/image";
import Link from "next/link";

export default function Brand({ onClick }: { onClick?: () => void }) {
  return (
    <Link href="/" className="sanra-brand" aria-label="Sanra Living home" onClick={onClick}>
      <Image
        src="/SANRA Living Geometric Logo.png"
        alt="SANRA Living"
        width={150}
        height={50}
        priority
        className="sanra-brand-logo"
      />
    </Link>
  );
}
