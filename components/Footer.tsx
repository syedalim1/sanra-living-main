import Link from "next/link";
import Brand from "@/components/public/Brand";
import { company, SOCIAL, whatsappHref } from "@/lib/company";

const capabilityLinks = [
  ["/services", "Architectural Metalwork & Fabrication"],
  ["/architects-interior-designers", "Architects & Designers"],
  ["/manufacturing", "Manufacturing & SIDCO Facility"],
  ["/materials-and-finishes", "Materials & Finishes"],
  ["/projects", "Completed Projects"],
  ["/b2b", "Trade Portal & Bulk Tools"],
];

const catalogueLinks = [
  ["/products", "Full Furniture Catalogue"],
  ["/collections/steel-chairs", "Steel Chairs"],
  ["/collections/steel-tables", "Steel Tables"],
  ["/collections/granite-dining-tables", "Granite Dining Tables"],
  ["/collections/dining-sets", "Dining Sets"],
  ["/sets", "Configurable Sets"],
];

const serviceLinks = [
  ["/about", "About Indian Make Steel Industries"],
  ["/industries/restaurants", "Hospitality & Restaurants"],
  ["/industries/industrial-canteens", "Industrial Canteens"],
  ["/enquiry", "Enquiry List"],
  ["/track", "Track Order"],
  ["/contact", "Contact & Factory Directions"],
];

export default function Footer() {
  return (
    <footer className="sanra-footer">
      <div className="sanra-container">
        <div className="sanra-footer-grid">
          <div className="sanra-footer-brand">
            <Brand />
            <p>
              {company.manufacturer}
              <br />
              {company.address}
            </p>
            <p className="mt-3 text-xs text-[#b5b3aa]">
              Architectural Metalwork, Custom Steel Fabrication &amp; Commercial Furniture Manufacturing.
            </p>
          </div>
          <nav aria-label="Fabrication capabilities">
            <h2>Fabrication &amp; Trade</h2>
            {capabilityLinks.map(([href, title]) => (
              <Link key={href} href={href}>
                {title}
              </Link>
            ))}
          </nav>
          <nav aria-label="Furniture collections">
            <h2>Furniture Catalogue</h2>
            {catalogueLinks.map(([href, title]) => (
              <Link key={href} href={href}>
                {title}
              </Link>
            ))}
          </nav>
          <div className="sanra-footer-contact">
            <h2>Factory Desk &amp; Services</h2>
            {serviceLinks.map(([href, title]) => (
              <Link key={href} href={href}>
                {title}
              </Link>
            ))}
            <div className="mt-3 pt-3 border-t border-[#3b3e3c]">
              {company.phone && <a href={company.phoneHref}>{company.phone}</a>}
              {company.secondaryPhone && (
                <a href={company.secondaryPhoneHref}>{company.secondaryPhone}</a>
              )}
              {company.email && <a href={`mailto:${company.email}`}>{company.email}</a>}
              {company.whatsappNumber && (
                <a
                  href={whatsappHref(
                    "Hello SANRA LIVING, I would like to discuss a fabrication or furniture project."
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  WhatsApp Factory Desk
                </a>
              )}
            </div>
          </div>
        </div>
        <div className="sanra-footer-legal">
          <p>© 2026 {company.brand} · {company.manufacturer}</p>
          <div>
            <Link href="/privacy">Privacy</Link>
            <Link href="/terms">Terms</Link>
            <a href={SOCIAL.instagram} target="_blank" rel="noopener noreferrer">
              Instagram
            </a>
            <a href={SOCIAL.facebook} target="_blank" rel="noopener noreferrer">
              Facebook
            </a>
            {SOCIAL.google_maps && (
              <a href={SOCIAL.google_maps} target="_blank" rel="noopener noreferrer">
                Google reviews
              </a>
            )}
          </div>
        </div>
      </div>
    </footer>
  );
}
