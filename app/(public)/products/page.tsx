import "server-only";

import React from "react";
import type { Metadata } from "next";
import CatalogExplorer from "@/components/CatalogExplorer";
import { getPublicCatalogSnapshot } from "@/lib/catalog/publicCatalogService";
import { getActiveCatalogCategories } from "@/lib/catalogCategoriesServer";
import {
  filterAndSortCatalog,
  type CatalogFilterState,
} from "@/lib/catalog/filterCatalog";
import { buildItemListJsonLd } from "@/lib/seo/structuredData";
import { SITE_URL } from "@/lib/site";

interface ProductsPageProps {
  searchParams: Promise<{
    q?: string;
    category?: string;
    use?: string;
    material?: string;
    top?: string;
    surface?: string;
    budget?: string;
    sort?: string;
    limit?: string;
  }>;
}

export async function generateMetadata({
  searchParams,
}: ProductsPageProps): Promise<Metadata> {
  const sp = await searchParams;
  const hasFilterParams = Boolean(
    sp.q ||
      sp.category ||
      sp.use ||
      sp.material ||
      sp.top ||
      sp.surface ||
      sp.budget ||
      (sp.sort && sp.sort !== "recommended") ||
      sp.limit
  );

  return {
    title: "Steel Furniture Catalog | SANRA LIVING",
    description:
      "Direct SIDCO Coimbatore factory catalog of MS and stainless steel chairs, tables, and chair & table sets with live prices.",
    alternates: { canonical: "/products" },
    robots: hasFilterParams
      ? { index: false, follow: true }
      : { index: true, follow: true },
    openGraph: {
      title: "Steel Furniture Catalog | SANRA LIVING",
      description:
        "Browse factory-direct MS and SS chairs, tables, and chair & table sets with live prices.",
      url: "/products",
      images: [
        {
          url: "/og-default.png",
          width: 1200,
          height: 630,
          alt: "SANRA LIVING steel furniture catalog",
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title: "Steel Furniture Catalog | SANRA LIVING",
      description:
        "Factory-direct steel furniture with live prices and GST invoicing.",
      images: ["/og-default.png"],
    },
  };
}

// Search params vary per request, while catalog data itself is served from
// the shared public catalog cache and filtered instantly on the client.
export const instant = false;

export default async function ProductsPage({ searchParams }: ProductsPageProps) {
  const resolvedParams = await searchParams;
  const rawLimit = Number(resolvedParams.limit) || 12;
  const pageLimit = Math.max(12, Math.min(120, rawLimit));

  const initialFilters: CatalogFilterState = {
    q: resolvedParams.q || undefined,
    category: resolvedParams.category || undefined,
    use: resolvedParams.use || undefined,
    material: resolvedParams.material || undefined,
    top: resolvedParams.top || undefined,
    surface: resolvedParams.surface || undefined,
    budget: resolvedParams.budget || undefined,
    sort: resolvedParams.sort || "recommended",
  };

  const [{ products, revision }, activeCategories] = await Promise.all([
    getPublicCatalogSnapshot(),
    getActiveCatalogCategories(),
  ]);
  const initialFiltered = filterAndSortCatalog(products, initialFilters);
  const initialSlice = initialFiltered.slice(0, pageLimit);
  const categoryOptions = activeCategories.map((c) => ({
    value: c.name,
    label: c.name,
  }));

  const itemListJsonLd = buildItemListJsonLd({
    name: "SANRA LIVING Steel Furniture Catalog",
    url: `${SITE_URL}/products`,
    items: initialSlice.map((p) => ({
      sku: p.sku,
      name: p.name,
      image: p.main_image_url,
      price: p.from_price,
    })),
  });

  return (
    <div className="sanra-subpage min-h-[70vh] py-5 sm:py-8">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(itemListJsonLd).replace(/</g, "\\u003c"),
        }}
      />
      <div className="sanra-container">
        <div className="border-b border-[var(--line)] pb-4">
          <p className="text-[11px] font-semibold uppercase tracking-widest text-[var(--muted)]">
            SIDCO Coimbatore Direct
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#111111] mt-1">
            Steel Furniture Catalogue
          </h1>
          <p className="text-xs sm:text-sm text-[var(--muted)] mt-1 max-w-2xl">
            Wholesale commercial seating, tables, and dining sets with factory pricing and GST billing.
          </p>
        </div>

        <CatalogExplorer
          initialProducts={initialSlice}
          totalMatchingCount={initialFiltered.length}
          initialRevision={revision}
          initialFilters={initialFilters}
          initialLimit={pageLimit}
          categoryOptions={categoryOptions}
        />
      </div>
    </div>
  );
}
