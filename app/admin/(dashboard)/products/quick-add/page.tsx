import "server-only";

import Link from "next/link";
import { connection } from "next/server";
import { ArrowLeft } from "lucide-react";
import { requireAdmin } from "@/lib/admin/auth";
import { getActiveCatalogCategories } from "@/lib/catalogCategoriesServer";
import { getProductConfigTemplates } from "@/lib/productTemplatesServer";
import { createServerClient } from "@/lib/supabase/server";
import QuickAddForm from "./QuickAddForm";
import QuickAddAiIntakeHelper from "./QuickAddAiIntakeHelper";

export const metadata = {
  title: "Quick Add Product | SANRA Internal",
};

export const instant = false;

export default async function QuickAddProductPage() {
  await connection();
  await requireAdmin();
  const db = createServerClient();

  const [surfacesRes, profilesRes, skusRes, categories, templates] = await Promise.all([
    db
      .from("surface_options")
      .select("id, code, kind, label, material_family, applicable_product_types")
      .eq("is_active", true)
      .order("sort_order"),
    db
      .from("pricing_profiles")
      .select("id, name, default_margin_pct, margin_type, rounding_rule")
      .eq("is_active", true)
      .order("name"),
    db.from("products").select("id, sku, name, category"),
    getActiveCatalogCategories(),
    getProductConfigTemplates(),
  ]);

  const surfaces = (surfacesRes.data ?? []).map((s) => ({
    id: s.id as string,
    code: s.code as string,
    kind: (s.kind as string) ?? "TABLETOP",
    label: s.label as string,
    material_family: (s.material_family as string | null) ?? null,
    applicable_product_types: Array.isArray(s.applicable_product_types)
      ? (s.applicable_product_types as string[])
      : [],
  }));

  const profiles = (profilesRes.data ?? []).map((p) => ({
    id: p.id as string,
    name: p.name as string,
    default_margin_pct: p.default_margin_pct != null ? Number(p.default_margin_pct) : null,
    margin_type: (p.margin_type as string | null) ?? "MARKUP_ON_COST",
    rounding_rule: (p.rounding_rule as string | null) ?? "UP_10",
  }));

  const existingProducts = (skusRes.data ?? []).map((r) => ({
    id: String(r.id),
    sku: String(r.sku),
    name: String(r.name),
    category: String(r.category ?? ""),
  }));
  const existingSkus = existingProducts.map((r) => r.sku.toUpperCase());

  return (
    <div className="space-y-5 pb-12">
      <div>
        <Link
          href="/admin/products"
          className="inline-flex items-center gap-2 text-xs font-semibold text-neutral-600 hover:text-black"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Back to Products
        </Link>
        <h1 className="text-2xl font-black text-[#111111] tracking-tight mt-2">
          Quick Add Product
        </h1>
        <p className="text-xs text-neutral-500 mt-1">
          Step 1: Upload MS/SS photos · Step 2: Enter basic details &amp; prices · Step 3: Review and save as Draft or Publish.
        </p>
      </div>

      <QuickAddAiIntakeHelper
        categories={categories.map((c) => c.name)}
        existingProducts={existingProducts}
      />

      <QuickAddForm
        surfaces={surfaces}
        profiles={profiles}
        existingSkus={existingSkus}
        categories={categories}
        templates={templates}
      />
    </div>
  );
}
