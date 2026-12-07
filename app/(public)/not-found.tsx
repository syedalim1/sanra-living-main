import Link from "next/link";
import { ArrowRight, MessageSquare } from "lucide-react";
import { company, whatsappHref } from "@/lib/company";

export default function NotFound() {
  return (
    <div className="sanra-subpage min-h-[65vh] flex items-center justify-center px-4 py-16">
      <div className="max-w-xl text-center space-y-5">
        <p className="sanra-label">
          {company.brand} · {company.manufacturer} · 404
        </p>
        <h1 className="sanra-h2">This page cannot be found.</h1>
        <p className="sanra-lead mx-auto">
          The link may have moved or is no longer available. Explore our fabrication services, furniture catalogue, or request a project quote.
        </p>
        <div className="flex flex-wrap items-center justify-center gap-3 pt-3">
          <Link href="/" className="sanra-button sanra-button--ink">
            Back to Home <ArrowRight size={14} aria-hidden="true" />
          </Link>
          <Link href="/services" className="sanra-button sanra-button--outline">
            Fabrication Services
          </Link>
          <Link href="/products" className="sanra-button sanra-button--outline">
            Furniture Catalogue
          </Link>
          <Link href="/request-project-quote" className="sanra-button sanra-button--rust">
            Request Project Quote
          </Link>
        </div>
        {company.whatsappNumber && (
          <div className="pt-2">
            <a
              href={whatsappHref(
                "Hello SANRA LIVING, I could not find a page on your website."
              )}
              target="_blank"
              rel="noopener noreferrer"
              className="sanra-text-link"
            >
              <MessageSquare size={14} aria-hidden="true" />
              Ask Factory Desk on WhatsApp ({company.phone})
            </a>
          </div>
        )}
      </div>
    </div>
  );
}
