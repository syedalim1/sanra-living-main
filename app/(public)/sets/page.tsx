import "server-only";

import Link from "next/link";
import type { Metadata } from "next";
import { getCachedPublicSets } from "@/lib/catalog/publicCatalogService";
import WatermarkedImage from "@/components/WatermarkedImage";
import SectionHeading from "@/components/SectionHeading";
import { SITE_NAME, SITE_URL } from "@/lib/site";

export const metadata: Metadata = {
  title: `Sets & Combos | ${SITE_NAME}`,
  description: "Factory-direct furniture sets and combos with live pricing and GST invoice.",
  alternates: { canonical: `${SITE_URL}/sets` },
  openGraph: {
    title: `Sets & Combos | ${SITE_NAME}`,
    description: "Factory-direct furniture sets and combos with live pricing.",
    url: `${SITE_URL}/sets`,
    images: [{ url: `${SITE_URL}/og-default.png` }],
  },
  twitter: { card: "summary_large_image" },
};

export default async function SetsIndexPage() {
  const sets = await getCachedPublicSets();

  return (
    <div className="sanra-subpage min-h-[60vh]">
      <div className="sanra-container py-10 lg:py-16">
        <SectionHeading
          as="h1"
          align="left"
          badge="Factory collections"
          title="Configurable sets."
          subtitle="Shop coordinated furniture from the factory and price available sets as you configure them."
        />

        {sets.length === 0 ? (
          <div className="sanra-catalog-empty space-y-3">
            <p className="text-sm font-semibold text-[var(--ink)]">
              Custom dining sets &amp; coordinated seating available to order.
            </p>
            <p className="text-xs text-[var(--muted)] max-w-xl">
              Configurable sets are being updated in our catalogue. Share your seating count, table dimensions, and finish requirements for a custom factory quotation.
            </p>
            <div className="sanra-actions pt-2">
              <Link className="sanra-button sanra-button--rust" href="/request-project-quote">
                Request Custom Set Quote
              </Link>
              <Link className="sanra-text-link" href="/products">
                Browse active furniture catalogue
              </Link>
            </div>
          </div>
        ) : (
          <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {sets.map((set) => (
              <Link
                key={set.id}
                href={`/sets/${encodeURIComponent(set.sku)}`}
                className="sanra-product-card"
              >
                <WatermarkedImage
                  src={set.main_image_url}
                  alt={set.name}
                  aspectRatio="video"
                  sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
                />
                <div className="p-4">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-neutral-500">
                    {set.sku}
                  </p>
                  <h2 className="text-base font-bold text-[#111111] mt-1">
                    {set.name}
                  </h2>
                  {set.short_description && (
                    <p className="text-xs text-neutral-600 mt-1 line-clamp-2">
                      {set.short_description}
                    </p>
                  )}
                  <p className="text-sm font-black text-[#111111] mt-3">
                    {set.from_price != null
                      ? `From ₹${set.from_price.toLocaleString("en-IN")}`
                      : "Ask on WhatsApp"}
                  </p>
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
