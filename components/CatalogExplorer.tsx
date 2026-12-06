"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Search } from "lucide-react";
import ProductCard from "@/components/ProductCard";
import ProductFilters from "@/components/ProductFilters";
import ActiveChips from "@/components/ActiveChips";
import {
  filterAndSortCatalog,
  type CatalogFilterState,
  type CatalogProduct,
} from "@/lib/catalog/filterCatalog";
import { PRODUCT_CATEGORIES } from "@/lib/catalogCategories";
import { whatsappHref } from "@/lib/company";
import {
  getClientCatalogCache,
  refreshClientCatalog,
  seedClientCatalogCache,
  setCatalogCacheRevision,
} from "@/lib/client/catalogCache";

interface CatalogExplorerProps {
  initialProducts: CatalogProduct[];
  initialRevision?: string;
  initialFilters: CatalogFilterState;
  initialLimit: number;
}

const COLLECTION_LABELS = ["Chairs", "Tables", "Dining sets"];

function parseFiltersFromSearch(search: string): {
  filters: CatalogFilterState;
  limit: number;
} {
  const params = new URLSearchParams(search);
  const rawLimit = Number(params.get("limit")) || 12;
  return {
    filters: {
      q: params.get("q") || undefined,
      category: params.get("category") || undefined,
      use: params.get("use") || undefined,
      material: params.get("material") || undefined,
      top: params.get("top") || undefined,
      surface: params.get("surface") || undefined,
      budget: params.get("budget") || undefined,
      sort: params.get("sort") || "recommended",
    },
    limit: Math.max(12, Math.min(120, rawLimit)),
  };
}

function buildProductsUrl(filters: CatalogFilterState, limit: number): string {
  const params = new URLSearchParams();
  if (filters.q) params.set("q", filters.q);
  if (filters.category) params.set("category", filters.category);
  if (filters.use) params.set("use", filters.use);
  if (filters.material) params.set("material", filters.material);
  if (filters.top) params.set("top", filters.top);
  if (filters.surface) params.set("surface", filters.surface);
  if (filters.budget) params.set("budget", filters.budget);
  if (filters.sort && filters.sort !== "recommended") {
    params.set("sort", filters.sort);
  }
  if (limit > 12) params.set("limit", String(limit));
  const qs = params.toString();
  return qs ? `/products?${qs}` : "/products";
}

export default function CatalogExplorer({
  initialProducts,
  initialRevision,
  initialFilters,
  initialLimit,
}: CatalogExplorerProps) {
  const [products, setProducts] = useState<CatalogProduct[]>(initialProducts);
  const [filters, setFilters] = useState<CatalogFilterState>(initialFilters);
  const [pageLimit, setPageLimit] = useState<number>(initialLimit);

  // Sync revision and seed shared client cache; if initialProducts is empty or cache
  // became stale while kept mounted, refresh silently without blocking UI.
  useEffect(() => {
    if (initialRevision) {
      setCatalogCacheRevision(initialRevision);
    }
    if (initialProducts.length > 0) {
      seedClientCatalogCache(initialProducts, initialRevision);
      return;
    }
    const { isStale } = getClientCatalogCache();
    if (isStale) {
      void refreshClientCatalog().then((fresh) => {
        if (fresh && fresh.length > 0) setProducts(fresh);
      });
    }
  }, [initialProducts, initialRevision]);

  // Sync browser back/forward navigation with client filter state
  useEffect(() => {
    const onPopState = () => {
      const parsed = parseFiltersFromSearch(window.location.search);
      setFilters(parsed.filters);
      setPageLimit(parsed.limit);
    };
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  const commitNavigation = useCallback(
    (nextFilters: CatalogFilterState, nextLimit: number) => {
      setFilters(nextFilters);
      setPageLimit(nextLimit);
      const nextUrl = buildProductsUrl(nextFilters, nextLimit);
      if (typeof window !== "undefined") {
        window.history.pushState(null, "", nextUrl);
      }
    },
    []
  );

  const handleFilterChange = useCallback(
    (key: keyof CatalogFilterState, value: string | null) => {
      const nextFilters: CatalogFilterState = { ...filters };
      if (value && value !== "") {
        nextFilters[key] = value;
      } else {
        delete nextFilters[key];
      }
      commitNavigation(nextFilters, 12);
    },
    [filters, commitNavigation]
  );

  const handleResetAll = useCallback(() => {
    commitNavigation({ sort: "recommended" }, 12);
  }, [commitNavigation]);

  const filteredCatalog = useMemo(
    () => filterAndSortCatalog(products, filters),
    [products, filters]
  );

  const preferredMaterial: "MS" | "SS" | undefined =
    filters.material === "SS" || filters.material === "MS"
      ? filters.material
      : undefined;

  const visibleProducts = useMemo(
    () => filteredCatalog.slice(0, pageLimit),
    [filteredCatalog, pageLimit]
  );

  return (
    <>
      <nav className="sanra-catalog-tabs" aria-label="Browse collections">
        <Link
          href="/products"
          onClick={(e) => {
            e.preventDefault();
            handleFilterChange("category", null);
          }}
          aria-current={!filters.category ? "page" : undefined}
        >
          All products
        </Link>
        {PRODUCT_CATEGORIES.map((collection, index) => (
          <Link
            key={collection}
            href={`/products?${new URLSearchParams({ category: collection })}`}
            onClick={(e) => {
              e.preventDefault();
              handleFilterChange(
                "category",
                filters.category === collection ? null : collection
              );
            }}
            aria-current={filters.category === collection ? "page" : undefined}
          >
            {COLLECTION_LABELS[index]}
          </Link>
        ))}
        <Link href="/sets">Configurable sets</Link>
      </nav>

      {/* Main Content Layout (Sidebar + Grid) */}
      <div className="flex flex-col lg:flex-row gap-8 mt-6">
        {/* Desktop Left Sidebar & Mobile Drawer Trigger */}
        <ProductFilters
          filters={filters}
          onFilterChange={handleFilterChange}
          onResetAll={handleResetAll}
        />

        {/* Product Grid Area */}
        <div className="flex-1 min-w-0">
          {/* Active Chips & Total Count */}
          <ActiveChips
            totalCount={filteredCatalog.length}
            filters={filters}
            onRemoveFilter={(key) =>
              handleFilterChange(key as keyof CatalogFilterState, null)
            }
            onResetAll={handleResetAll}
          />

          <h2 className="sr-only">Product results</h2>

          {/* Product Cards Grid or Empty State */}
          {filteredCatalog.length > 0 ? (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 md:gap-8">
                {visibleProducts.map((product, index) => (
                  <ProductCard
                    key={product.id}
                    product={product}
                    priority={index < 3}
                    preferredMaterial={preferredMaterial}
                  />
                ))}
              </div>
              {filteredCatalog.length > pageLimit && (
                <div className="mt-8 flex justify-center">
                  <button
                    type="button"
                    onClick={() =>
                      commitNavigation(filters, Math.min(120, pageLimit + 12))
                    }
                    className="px-5 py-2.5 rounded-lg border border-neutral-300 bg-white text-xs font-bold text-neutral-800 hover:bg-neutral-50 cursor-pointer"
                  >
                    Load more ({filteredCatalog.length - pageLimit} remaining)
                  </button>
                </div>
              )}
            </>
          ) : (
            <div className="sanra-catalog-empty">
              <Search size={24} aria-hidden="true" />
              <h3 className="text-lg font-bold text-[#111111] mb-2">
                No products match these filters
              </h3>
              <p className="text-xs sm:text-sm text-neutral-600 max-w-md mx-auto mb-6 leading-relaxed">
                Tell us what you need and the factory desk can discuss options for
                your space.
              </p>
              <a
                href={whatsappHref(
                  "Hello SANRA LIVING, I am looking for a custom size or specific product not listed."
                )}
                target="_blank"
                rel="noopener noreferrer"
                className="sanra-button sanra-button--ink"
              >
                Ask the factory on WhatsApp
              </a>
            </div>
          )}
        </div>
      </div>
    </>
  );
}
