"use client";

import React from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { X } from "lucide-react";
import { labelForUseCase } from "@/lib/useCases";
import { canonicalizeCategoryName } from "@/lib/catalogCategories";
import type { CatalogFilterState } from "@/lib/catalog/filterCatalog";

interface ActiveChipsProps {
  totalCount: number;
  filters?: CatalogFilterState;
  onRemoveFilter?: (key: string) => void;
  onResetAll?: () => void;
}

export default function ActiveChips({
  totalCount,
  filters,
  onRemoveFilter,
  onResetAll,
}: ActiveChipsProps) {
  const router = useRouter();
  const searchParams = useSearchParams();

  const q = filters ? filters.q : searchParams.get("q");
  const category = filters ? filters.category : searchParams.get("category");
  const use = filters ? filters.use : searchParams.get("use");
  const material = filters ? filters.material : searchParams.get("material");
  const size = filters ? filters.size : searchParams.get("size");
  const top = filters ? filters.top : searchParams.get("top");
  const surface = filters ? filters.surface : searchParams.get("surface");
  const budget = filters ? filters.budget : searchParams.get("budget");
  const sort = filters ? filters.sort : searchParams.get("sort");

  const removeParam = (key: string) => {
    if (onRemoveFilter) {
      onRemoveFilter(key);
      return;
    }
    const params = new URLSearchParams(searchParams.toString());
    params.delete(key);
    router.push(`/products?${params.toString()}`);
  };

  const chips: { key: string; label: string }[] = [];

  if (q) chips.push({ key: "q", label: `Search: ${q}` });
  if (category) chips.push({ key: "category", label: `Category: ${canonicalizeCategoryName(category)}` });
  if (use) chips.push({ key: "use", label: `Use: ${labelForUseCase(use)}` });
  if (material) {
    const matLabel =
      material === "MS"
        ? "Mild Steel (MS)"
        : material === "SS"
        ? "Stainless Steel (SS)"
        : material;
    chips.push({ key: "material", label: `Frame: ${matLabel}` });
  }
  if (size) chips.push({ key: "size", label: `Size: ${size}` });
  if (surface) chips.push({ key: "surface", label: `Surface: ${surface}` });
  if (top === "GRANITE" || top === "STONE") {
    chips.push({ key: "top", label: "Top: Granite Top" });
  } else if (top === "WOOD") {
    chips.push({ key: "top", label: "Top: Wood Top" });
  }
  if (budget) {
    const budgetMap: Record<string, string> = {
      "under-2000": "Under ₹2,000",
      "2000-4000": "₹2,000 – ₹4,000",
      "4000-8000": "₹4,000 – ₹8,000",
      "above-8000": "Above ₹8,000",
    };
    chips.push({ key: "budget", label: `Budget: ${budgetMap[budget] || budget}` });
  }
  if (sort && sort !== "recommended") {
    const sortLabel =
      sort === "price-asc"
        ? "Price: Low to High"
        : sort === "price-desc"
          ? "Price: High to Low"
          : sort === "newest"
            ? "Newest"
            : sort;
    chips.push({
      key: "sort",
      label: sortLabel,
    });
  }

  return (
    <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-[var(--line)]">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs font-bold text-neutral-500 uppercase tracking-wider mr-1">
          {totalCount} {totalCount === 1 ? "Product" : "Products"} Found
        </span>

        {chips.map((chip) => (
          <span
            key={chip.key}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-neutral-100 text-neutral-800 border border-neutral-300"
          >
            <span>{chip.label}</span>
            <button
              type="button"
              onClick={() => removeParam(chip.key)}
              className="p-0.5 rounded-full hover:bg-neutral-300 text-neutral-600 hover:text-black transition-colors"
              aria-label={`Remove filter ${chip.label}`}
            >
              <X className="w-3 h-3" />
            </button>
          </span>
        ))}
      </div>

      {chips.length > 0 && (
        <button
          type="button"
          onClick={() => (onResetAll ? onResetAll() : router.push("/products"))}
          className="text-xs font-bold uppercase tracking-wider text-neutral-500 hover:text-black underline transition-colors"
        >
          Reset All
        </button>
      )}
    </div>
  );
}
