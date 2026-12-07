"use client";

import { useEffect, useState } from "react";
import { MessageSquare } from "lucide-react";

const DEFAULT_MESSAGE =
  "Hello SANRA LIVING, I would like to discuss an architectural metalwork, custom steel fabrication, or commercial furniture requirement.";

interface FloatingWhatsAppProps {
  whatsappNumber: string;
}

export default function FloatingWhatsApp({ whatsappNumber }: FloatingWhatsAppProps) {
  const [footerVisible, setFooterVisible] = useState(false);

  useEffect(() => {
    const footer = document.querySelector("footer");
    if (!footer) return;

    const observer = new IntersectionObserver(
      ([entry]) => setFooterVisible(entry.isIntersecting),
      { rootMargin: "0px 0px 96px 0px" }
    );

    observer.observe(footer);
    return () => observer.disconnect();
  }, []);

  if (footerVisible) return null;
  const base = whatsappNumber ? `https://wa.me/${whatsappNumber}` : "https://wa.me/";
  const href = `${base}?text=${encodeURIComponent(DEFAULT_MESSAGE)}`;

  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Discuss your project on WhatsApp with SANRA LIVING"
      className="site-floating-whatsapp fixed right-4 bottom-[max(1.25rem,env(safe-area-inset-bottom))] z-40 inline-flex items-center gap-2 h-11 px-3.5 text-xs font-semibold tracking-wide transition-colors"
    >
      <MessageSquare className="w-4 h-4 shrink-0" aria-hidden="true" />
      <span className="hidden sm:inline">WhatsApp Desk</span>
    </a>
  );
}
