"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, X, ClipboardList, MessageSquare } from "lucide-react";
import Brand from "@/components/public/Brand";
import { company, whatsappHref } from "@/lib/company";
import { ENQUIRY_BASKET_EVENT, readEnquiryBasket } from "@/lib/enquiryBasket";

const NAV_LINKS = [
  { href: "/", label: "Home", exact: true },
  { href: "/services", label: "Services", matchFabrication: true },
  { href: "/projects", label: "Projects" },
  { href: "/products", label: "Furniture Catalogue", matchSets: true },
  { href: "/about", label: "About Us" },
  { href: "/contact", label: "Contact" },
];

export default function Navbar() {
  return (
    <Suspense fallback={<NavbarContent pathname="" />}>
      <CurrentNavbar />
    </Suspense>
  );
}

function CurrentNavbar() {
  const pathname = usePathname();
  return <NavbarContent pathname={pathname} />;
}

function NavbarContent({ pathname }: { pathname: string }) {
  const [openOnPath, setOpenOnPath] = useState<string | null>(null);
  const [basketCount, setBasketCount] = useState(0);
  const trigger = useRef<HTMLButtonElement>(null);
  const open = openOnPath === pathname;

  useEffect(() => {
    const sync = () => setBasketCount(readEnquiryBasket().length);
    sync();
    window.addEventListener(ENQUIRY_BASKET_EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(ENQUIRY_BASKET_EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  return (
    <header
      className="sanra-header"
      onKeyDown={(event) => {
        if (event.key !== "Escape" || !open) return;
        setOpenOnPath(null);
        trigger.current?.focus();
      }}
    >
      <div className="sanra-container sanra-header-inner">
        <Brand onClick={() => setOpenOnPath(null)} />
        <button
          ref={trigger}
          className="sanra-menu-toggle"
          type="button"
          aria-label={open ? "Close menu" : "Open menu"}
          aria-expanded={open}
          aria-controls="sanra-navigation"
          onClick={() => setOpenOnPath(open ? null : pathname)}
        >
          {open ? <X size={21} aria-hidden="true" /> : <Menu size={21} aria-hidden="true" />}
        </button>
        <nav
          id="sanra-navigation"
          className="sanra-navigation"
          data-open={open}
          aria-label="Main navigation"
        >
          {NAV_LINKS.map(({ href, label, exact, matchSets, matchFabrication }) => {
            const active = exact
              ? pathname === href
              : pathname === href ||
                pathname.startsWith(href + "/") ||
                Boolean(matchSets && (pathname.startsWith("/sets") || pathname.startsWith("/collections"))) ||
                Boolean(matchFabrication && pathname.startsWith("/custom-metal-fabrication"));
            return (
              <Link
                key={href}
                href={href}
                aria-current={active ? "page" : undefined}
                onClick={() => setOpenOnPath(null)}
              >
                {label}
              </Link>
            );
          })}
          {basketCount > 0 && (
            <Link
              href="/enquiry"
              aria-current={pathname === "/enquiry" ? "page" : undefined}
              onClick={() => setOpenOnPath(null)}
              className="sanra-nav-basket"
              aria-label={`Enquiry List (${basketCount} items)`}
            >
              <ClipboardList size={14} aria-hidden="true" />
              <span>{basketCount}</span>
            </Link>
          )}
          <Link
            href="/request-project-quote"
            className="sanra-button sanra-button--ink"
            onClick={() => setOpenOnPath(null)}
          >
            Discuss Your Project
          </Link>
          {company.whatsappNumber && (
            <a
              href={whatsappHref("Hello SANRA LIVING, I would like to enquire about steel furniture or custom fabrication.")}
              target="_blank"
              rel="noopener noreferrer"
              className="sanra-button sanra-button--outline lg:hidden"
              onClick={() => setOpenOnPath(null)}
            >
              <MessageSquare size={15} aria-hidden="true" />
              WhatsApp Enquiry
            </a>
          )}
        </nav>
      </div>
    </header>
  );
}
