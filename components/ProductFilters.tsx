"use client";

import React, { useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { SlidersHorizontal, X, RotateCcw, Search, ChevronDown } from "lucide-react";
import type { CatalogFilterState } from "@/lib/catalog/filterCatalog";

interface FilterOption {
  value: string;
  label: string;
}

const FRAME_MATERIAL_OPTIONS: FilterOption[] = [
  { value: "MS", label: "Mild Steel (MS)" },
  { value: "SS", label: "Stainless Steel (SS)" },
];

const TABLE_TOP_OPTIONS: FilterOption[] = [
  { value: "GRANITE", label: "Granite Top" },
  { value: "WOOD", label: "Wood Top" },
];

const SURFACE_OPTIONS: FilterOption[] = [
  { value: "RUBBERWOOD", label: "Rubberwood" },
  { value: "PLYWOOD", label: "Plywood" },
  { value: "PARTICLE_BOARD", label: "Particle Board" },
  { value: "GRANITE", label: "Granite" },
  { value: "CUSHION_UPHOLSTERY", label: "Cushion / Upholstery" },
  { value: "METAL_SEAT", label: "Metal Seat" },
  { value: "FRAME_ONLY", label: "Frame Only" },
];

const INDUSTRY_OPTIONS: FilterOption[] = [
  { value: "CAFE", label: "Cafés & Restaurants" },
  { value: "CANTEEN", label: "Canteens & Mess Halls" },
  { value: "SCHOOL", label: "Schools & Colleges" },
  { value: "HALL", label: "Banquet & Event Halls" },
  { value: "OFFICE", label: "Offices & Workstations" },
  { value: "BAKERY", label: "Bakeries & Juice Bars" },
];

const BUDGET_OPTIONS: FilterOption[] = [
  { value: "under-2000", label: "Under ₹2,000" },
  { value: "2000-4000", label: "₹2,000 – ₹4,000" },
  { value: "4000-8000", label: "₹4,000 – ₹8,000" },
  { value: "above-8000", label: "Above ₹8,000" },
];

const SORT_OPTIONS: FilterOption[] = [
  { value: "recommended", label: "Recommended" },
  { value: "newest", label: "Newest" },
  { value: "price-asc", label: "Price: Low to High" },
  { value: "price-desc", label: "Price: High to Low" },
];

interface ProductFiltersProps {
  filters?: CatalogFilterState;
  availableSizes?: string[];
  onFilterChange?: (key: keyof CatalogFilterState, val: string | null) => void;
  onResetAll?: () => void;
}

export default function ProductFilters({
  filters,
  availableSizes = [],
  onFilterChange,
  onResetAll,
}: ProductFiltersProps = {}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [showMoreFilters, setShowMoreFilters] = useState(false);

  const currentQuery = filters ? (filters.q || "") : (searchParams.get("q") || "");
  const currentMaterial = filters ? (filters.material || "") : (searchParams.get("material") || "");
  const currentSize = filters ? (filters.size || "") : (searchParams.get("size") || "");
  const currentTop = filters ? (filters.top || "") : (searchParams.get("top") || "");
  const currentSurface = filters ? (filters.surface || "") : (searchParams.get("surface") || "");
  const currentUse = filters ? (filters.use || "") : (searchParams.get("use") || "");
  const currentBudget = filters ? (filters.budget || "") : (searchParams.get("budget") || "");
  const currentSort = filters ? (filters.sort || "recommended") : (searchParams.get("sort") || "recommended");

  const [searchDraft, setSearchDraft] = useState<{ base: string; value: string }>({
    base: currentQuery,
    value: currentQuery,
  });
  const searchInput =
    searchDraft.base === currentQuery ? searchDraft.value : currentQuery;
  const searchDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (searchDebounceRef.current) clearTimeout(searchDebounceRef.current);
    };
  }, []);

  const updateFilter = (key: keyof CatalogFilterState, val: string | null) => {
    if (onFilterChange) {
      onFilterChange(key, val);
      return;
    }
    const params = new URLSearchParams(searchParams.toString());
    if (val && val !== "") {
      params.set(key, val);
    } else {
      params.delete(key);
    }
    router.push(`/products?${params.toString()}`);
  };

  const clearAllFilters = () => {
    if (onResetAll) {
      onResetAll();
    } else {
      router.push("/products");
    }
    setMobileDrawerOpen(false);
  };

  const activeFilterCount =
    (currentQuery ? 1 : 0) +
    (currentMaterial ? 1 : 0) +
    (currentSize ? 1 : 0) +
    (currentTop ? 1 : 0) +
    (currentSurface ? 1 : 0) +
    (currentUse ? 1 : 0) +
    (currentBudget ? 1 : 0) +
    (currentSort !== "recommended" ? 1 : 0);

  const secondaryFilterCount =
    (currentSize ? 1 : 0) +
    (currentTop ? 1 : 0) +
    (currentSurface ? 1 : 0) +
    (currentUse ? 1 : 0) +
    (currentBudget ? 1 : 0);

  return (
    <div className="space-y-2.5">
      {/* Compact Search & Controls Bar */}
      <div className="flex flex-wrap lg:flex-nowrap items-center gap-2 sm:gap-2.5">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (searchDebounceRef.current) clearTimeout(searchDebounceRef.current);
            updateFilter("q", searchInput.trim() || null);
          }}
          className="relative flex-1 min-w-[180px]"
        >
          <Search className="w-4 h-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={searchInput}
            onChange={(e) => {
              const val = e.target.value;
              setSearchDraft({ base: currentQuery, value: val });
              if (searchDebounceRef.current) clearTimeout(searchDebounceRef.current);
              const trimmed = val.trim();
              if (trimmed === "") {
                if (currentQuery) updateFilter("q", null);
                return;
              }
              searchDebounceRef.current = setTimeout(() => {
                updateFilter("q", trimmed);
              }, 280);
            }}
            placeholder="Search model, SKU, category, size..."
            className="w-full min-h-[42px] text-xs sm:text-sm pl-9 pr-3 py-2 bg-white border border-[var(--line)] text-[var(--ink)] focus:outline-hidden focus:border-[#111111]"
          />
        </form>

        {/* Desktop inline selectors */}
        <select
          aria-label="Filter by frame material"
          value={currentMaterial}
          onChange={(e) => updateFilter("material", e.target.value || null)}
          className="hidden lg:block min-h-[42px] text-xs font-medium px-3 py-2 bg-white border border-[var(--line)] text-[var(--ink)] focus:outline-hidden focus:border-[#111111]"
        >
          <option value="">All Frame Materials</option>
          {FRAME_MATERIAL_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>

        <select
          aria-label="Sort products"
          value={currentSort}
          onChange={(e) => updateFilter("sort", e.target.value)}
          className="hidden lg:block min-h-[42px] text-xs font-medium px-3 py-2 bg-white border border-[var(--line)] text-[var(--ink)] focus:outline-hidden focus:border-[#111111]"
        >
          {SORT_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>

        <button
          type="button"
          onClick={() => setShowMoreFilters((v) => !v)}
          aria-expanded={showMoreFilters}
          className="hidden lg:inline-flex items-center gap-1.5 min-h-[42px] px-3 py-2 text-xs font-medium border border-[var(--line)] bg-white text-[var(--ink)] hover:border-[#111111]"
        >
          <SlidersHorizontal className="w-3.5 h-3.5" />
          More
          {secondaryFilterCount > 0 && (
            <span className="px-1.5 py-0.5 text-[10px] font-bold bg-[#111111] text-white rounded-full">
              {secondaryFilterCount}
            </span>
          )}
          <ChevronDown
            className={`w-3.5 h-3.5 transition-transform ${showMoreFilters ? "rotate-180" : ""}`}
          />
        </button>

        {activeFilterCount > 0 && (
          <button
            type="button"
            onClick={clearAllFilters}
            className="hidden lg:inline-flex items-center gap-1 px-2.5 py-2 text-xs font-medium text-[var(--muted)] hover:text-[#111111]"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset
          </button>
        )}

        {/* Mobile compact filter drawer button */}
        <button
          type="button"
          onClick={() => setMobileDrawerOpen(true)}
          className="lg:hidden inline-flex items-center gap-1.5 min-h-[42px] px-3.5 py-2 bg-white border border-[var(--line)] text-xs font-semibold text-[#111111] shrink-0"
        >
          <SlidersHorizontal className="w-4 h-4" />
          <span>Filters</span>
          {activeFilterCount > 0 && (
            <span className="text-[10px] font-bold bg-[#111111] text-white px-1.5 py-0.5 rounded-full">
              {activeFilterCount}
            </span>
          )}
        </button>
      </div>

      {/* Collapsible Secondary Filters (Desktop) */}
      {showMoreFilters && (
        <div className="hidden lg:grid grid-cols-5 gap-3 p-4 bg-[var(--ivory)] border border-[var(--line)]">
          <div>
            <label className="block text-[11px] font-semibold uppercase tracking-wider text-[var(--muted)] mb-1.5">
              Size
            </label>
            <select
              aria-label="Filter by size"
              value={currentSize}
              onChange={(e) => updateFilter("size", e.target.value || null)}
              className="w-full text-xs p-2 bg-white border border-[var(--line)] text-[var(--ink)]"
            >
              <option value="">All sizes</option>
              {availableSizes.map((sz) => (
                <option key={sz} value={sz}>
                  {sz}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[11px] font-semibold uppercase tracking-wider text-[var(--muted)] mb-1.5">
              Table Top
            </label>
            <select
              value={currentTop}
              onChange={(e) => updateFilter("top", e.target.value || null)}
              className="w-full text-xs p-2 bg-white border border-[var(--line)] text-[var(--ink)]"
            >
              <option value="">Any top</option>
              {TABLE_TOP_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[11px] font-semibold uppercase tracking-wider text-[var(--muted)] mb-1.5">
              Surface Material
            </label>
            <select
              value={currentSurface}
              onChange={(e) => updateFilter("surface", e.target.value || null)}
              className="w-full text-xs p-2 bg-white border border-[var(--line)] text-[var(--ink)]"
            >
              <option value="">All surfaces</option>
              {SURFACE_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[11px] font-semibold uppercase tracking-wider text-[var(--muted)] mb-1.5">
              Industry / Use
            </label>
            <select
              value={currentUse}
              onChange={(e) => updateFilter("use", e.target.value || null)}
              className="w-full text-xs p-2 bg-white border border-[var(--line)] text-[var(--ink)]"
            >
              <option value="">All industries</option>
              {INDUSTRY_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[11px] font-semibold uppercase tracking-wider text-[var(--muted)] mb-1.5">
              Budget
            </label>
            <select
              value={currentBudget}
              onChange={(e) => updateFilter("budget", e.target.value || null)}
              className="w-full text-xs p-2 bg-white border border-[var(--line)] text-[var(--ink)]"
            >
              <option value="">Any budget</option>
              {BUDGET_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
        </div>
      )}

      {/* Mobile Filter Drawer */}
      {mobileDrawerOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex flex-col justify-end">
          <div
            className="fixed inset-0 bg-black/60 backdrop-blur-xs"
            onClick={() => setMobileDrawerOpen(false)}
          />
          <div className="relative bg-white rounded-t-2xl max-h-[85vh] overflow-y-auto p-5 z-10 shadow-2xl space-y-5">
            <div className="flex items-center justify-between pb-3 border-b border-neutral-200">
              <h2 className="text-sm font-bold text-[#111111]">Filter &amp; Sort</h2>
              <button
                type="button"
                onClick={() => setMobileDrawerOpen(false)}
                className="p-1 text-neutral-500 hover:text-black"
                aria-label="Close filters"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-neutral-700 mb-1.5">Frame Material</label>
                <select
                  value={currentMaterial}
                  onChange={(e) => updateFilter("material", e.target.value || null)}
                  className="w-full text-xs p-2.5 bg-white border border-neutral-300 rounded-md"
                >
                  <option value="">All Frame Materials</option>
                  {FRAME_MATERIAL_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-neutral-700 mb-1.5">Sort By</label>
                <select
                  value={currentSort}
                  onChange={(e) => updateFilter("sort", e.target.value)}
                  className="w-full text-xs p-2.5 bg-white border border-neutral-300 rounded-md"
                >
                  {SORT_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              <details className="border-t border-neutral-200 pt-3">
                <summary className="text-xs font-semibold text-neutral-700 cursor-pointer">
                  More Filters (Size, Surface, Industry, Budget)
                </summary>
                <div className="space-y-3 mt-3">
                  {availableSizes.length > 0 && (
                    <select
                      aria-label="Filter by size mobile"
                      value={currentSize}
                      onChange={(e) => updateFilter("size", e.target.value || null)}
                      className="w-full text-xs p-2.5 bg-white border border-neutral-300 rounded-md"
                    >
                      <option value="">All Sizes</option>
                      {availableSizes.map((sz) => (
                        <option key={sz} value={sz}>{sz}</option>
                      ))}
                    </select>
                  )}
                  <select
                    value={currentTop}
                    onChange={(e) => updateFilter("top", e.target.value || null)}
                    className="w-full text-xs p-2.5 bg-white border border-neutral-300 rounded-md"
                  >
                    <option value="">Any Table Top</option>
                    {TABLE_TOP_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>{opt.label}</option>
                    ))}
                  </select>
                  <select
                    value={currentSurface}
                    onChange={(e) => updateFilter("surface", e.target.value || null)}
                    className="w-full text-xs p-2.5 bg-white border border-neutral-300 rounded-md"
                  >
                    <option value="">All Surface Materials</option>
                    {SURFACE_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>{opt.label}</option>
                    ))}
                  </select>
                  <select
                    value={currentUse}
                    onChange={(e) => updateFilter("use", e.target.value || null)}
                    className="w-full text-xs p-2.5 bg-white border border-neutral-300 rounded-md"
                  >
                    <option value="">All Industries</option>
                    {INDUSTRY_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>{opt.label}</option>
                    ))}
                  </select>
                  <select
                    value={currentBudget}
                    onChange={(e) => updateFilter("budget", e.target.value || null)}
                    className="w-full text-xs p-2.5 bg-white border border-neutral-300 rounded-md"
                  >
                    <option value="">Any Budget</option>
                    {BUDGET_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>{opt.label}</option>
                    ))}
                  </select>
                </div>
              </details>
            </div>

            <div className="pt-3 border-t border-neutral-200 grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={clearAllFilters}
                className="py-2.5 px-4 border border-neutral-300 rounded-lg text-xs font-bold text-neutral-800"
              >
                Reset
              </button>
              <button
                type="button"
                onClick={() => setMobileDrawerOpen(false)}
                className="py-2.5 px-4 bg-[#111111] rounded-lg text-xs font-bold text-white"
              >
                Show Results
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
