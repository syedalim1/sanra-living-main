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
import { canonicalizeCategoryName, PRODUCT_CATEGORY_OPTIONS } from "@/lib/catalogCategories";
import { whatsappHref } from "@/lib/company";
import {
  getClientCatalogCache,
  readCatalogNavigationState,
  refreshClientCatalog,
  saveCatalogNavigationState,
  setCatalogCacheRevision,
} from "@/lib/client/catalogCache";

interface CatalogExplorerProps {
  initialProducts: CatalogProduct[];
  totalMatchingCount?: number;
  initialRevision?: string;
  initialFilters: CatalogFilterState;
  initialLimit: number;
  categoryOptions?: Array<{ value: string; label: string }>;
}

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
  totalMatchingCount,
  initialRevision,
  initialFilters,
  initialLimit,
  categoryOptions = PRODUCT_CATEGORY_OPTIONS,
}: CatalogExplorerProps) {
  const [fullCatalog, setFullCatalog] = useState<CatalogProduct[] | null>(null);
  const [filters, setFilters] = useState<CatalogFilterState>(initialFilters);
  const [pageLimit, setPageLimit] = useState<number>(initialLimit);

  // Sync revision, restore scroll position if returning from a product page,
  // and hydrate the full client catalog in the background without blocking SSR.
  useEffect(() => {
    let cancelled = false;
    if (initialRevision) {
      setCatalogCacheRevision(initialRevision);
    }

    const savedNav = readCatalogNavigationState();
    const currentUrl = window.location.pathname + window.location.search;
    if (savedNav && savedNav.url === currentUrl && savedNav.scrollY > 0) {
      requestAnimationFrame(() => {
        if (!cancelled) window.scrollTo(0, savedNav.scrollY);
      });
    }

    const { products: cachedProducts, isStale } = getClientCatalogCache();
    if (cachedProducts && cachedProducts.length > 0 && !isStale) {
      void Promise.resolve(cachedProducts).then((items) => {
        if (!cancelled) setFullCatalog(items);
      });
      return () => {
        cancelled = true;
      };
    }

    const timer = setTimeout(() => {
      void refreshClientCatalog().then((fresh) => {
        if (!cancelled && fresh && fresh.length > 0) {
          setFullCatalog(fresh);
        }
      });
    }, 150);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [initialRevision]);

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

  const ensureFullCatalog = useCallback(() => {
    if (fullCatalog) return;
    void refreshClientCatalog().then((fresh) => {
      if (fresh && fresh.length > 0) {
        setFullCatalog(fresh);
      }
    });
  }, [fullCatalog]);

  const commitNavigation = useCallback(
    (nextFilters: CatalogFilterState, nextLimit: number) => {
      ensureFullCatalog();
      setFilters(nextFilters);
      setPageLimit(nextLimit);
      const nextUrl = buildProductsUrl(nextFilters, nextLimit);
      if (typeof window !== "undefined") {
        window.history.pushState(null, "", nextUrl);
      }
    },
    [ensureFullCatalog]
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
    () =>
      fullCatalog
        ? filterAndSortCatalog(fullCatalog, filters)
        : filterAndSortCatalog(initialProducts, filters),
    [fullCatalog, initialProducts, filters]
  );

  const totalMatching = fullCatalog
    ? filteredCatalog.length
    : Math.max(totalMatchingCount ?? initialProducts.length, filteredCatalog.length);

  const preferredMaterial: "MS" | "SS" | undefined =
    filters.material === "SS" || filters.material === "MS"
      ? filters.material
      : undefined;

  const visibleProducts = useMemo(
    () => filteredCatalog.slice(0, pageLimit),
    [filteredCatalog, pageLimit]
  );

  return (
    <div className="space-y-3.5 mt-4">
      <ProductFilters
        filters={filters}
        onFilterChange={handleFilterChange}
        onResetAll={handleResetAll}
      />

      {/* Compact Horizontal Category Pills */}
      <nav
        aria-label="Category filters"
        className="flex items-center gap-2 overflow-x-auto pb-1 -mx-1 px-1"
      >
        <Link
          href="/products"
          onClick={(e) => {
            e.preventDefault();
            handleFilterChange("category", null);
          }}
          aria-current={!filters.category ? "page" : undefined}
          className={`shrink-0 inline-flex items-center min-h-[36px] px-3.5 py-1.5 text-xs font-semibold border transition-colors ${
            !filters.category
              ? "border-[#111111] bg-[#111111] text-white"
              : "border-[var(--line)] bg-white text-[#111111] hover:border-[#111111]"
          }`}
        >
          All
        </Link>
        {categoryOptions.map((cat) => {
          const isCurrent =
            Boolean(filters.category) &&
            canonicalizeCategoryName(filters.category).toLowerCase() === cat.value.toLowerCase();
          return (
            <Link
              key={cat.value}
              href={`/products?${new URLSearchParams({ category: cat.value })}`}
              onClick={(e) => {
                e.preventDefault();
                handleFilterChange("category", isCurrent ? null : cat.value);
              }}
              aria-current={isCurrent ? "page" : undefined}
              className={`shrink-0 inline-flex items-center min-h-[36px] px-3.5 py-1.5 text-xs font-semibold border transition-colors ${
                isCurrent
                  ? "border-[#111111] bg-[#111111] text-white"
                  : "border-[var(--line)] bg-white text-[#111111] hover:border-[#111111]"
              }`}
            >
              {cat.label}
            </Link>
          );
        })}
      </nav>

      {/* Active Chips & Total Count */}
      <ActiveChips
        totalCount={totalMatching}
        filters={filters}
        onRemoveFilter={(key) =>
          handleFilterChange(key as keyof CatalogFilterState, null)
        }
        onResetAll={handleResetAll}
      />

      {/* Product Grid Area */}
      <div>
        <h2 className="sr-only">Product results</h2>

        {/* Product Cards Grid or Empty State */}
        {filteredCatalog.length > 0 ? (
          <>
            <div
              className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4 lg:gap-5"
              onClick={() => {
                if (typeof window !== "undefined") {
                  saveCatalogNavigationState(
                    window.location.pathname + window.location.search,
                    window.scrollY
                  );
                }
              }}
            >
              {visibleProducts.map((product, index) => (
                <ProductCard
                  key={product.id}
                  product={product}
                  priority={index < 4}
                  preferredMaterial={preferredMaterial}
                />
              ))}
            </div>
            {totalMatching > visibleProducts.length && (
              <div className="mt-8 flex justify-center">
                <button
                  type="button"
                  onClick={() =>
                    commitNavigation(filters, Math.min(120, pageLimit + 12))
                  }
                  className="px-6 py-3 border border-[#111111] bg-white text-xs font-semibold text-[#111111] hover:bg-[#111111] hover:text-white transition-colors cursor-pointer"
                >
                  Load more ({totalMatching - visibleProducts.length} remaining)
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
  );
}
