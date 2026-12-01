import Image from "next/image";
import Link from "next/link";
import sanraLogo from "@/public/SANRA Living Geometric Logo.png";

export default function Brand({ onClick }: { onClick?: () => void }) {
  return (
    <Link href="/" className="sanra-brand" aria-label="Sanra Living home" onClick={onClick}>
      <Image
        src={sanraLogo}
        alt="SANRA Living"
        width={150}
        height={50}
        priority
        className="sanra-brand-logo"
      />
    </Link>
  );
}
