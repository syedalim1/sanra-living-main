import "server-only";

import Link from "next/link";
import { connection } from "next/server";
import { Download, Plus, Upload } from "lucide-react";
import { requireAdmin } from "@/lib/admin/auth";
import { createServerClient } from "@/lib/supabase/server";
import { getCachedFromPrices } from "@/lib/pricing/fromPrice";
import { canonicalizeCategoryName } from "@/lib/catalogCategories";
import { getCatalogCategories } from "@/lib/catalogCategoriesServer";
import ProductsTable from "@/app/admin/(dashboard)/products/ProductsTable";
import type { AdminProduct } from "@/lib/admin/product-types";
import {
  AdminPageHeader,
  adminBtnPrimary,
  adminBtnSecondary,
} from "@/components/admin/ui/AdminPrimitives";

export const metadata = {
  title: "Products | SANRA Console V2",
};

const PAGE_SIZE = 25;

interface ProductsPageProps {
  searchParams: Promise<{
    q?: string;
    category?: string;
    material?: string;
    status?: string;
    filter?: string;
    sort?: string;
    page?: string;
  }>;
}

export const instant = false;

export default async function AdminProductsPage({ searchParams }: ProductsPageProps) {
  await connection();
  await requireAdmin();
  const db = createServerClient();
  const sp = await searchParams;

  const trimmedQuery = (sp.q ?? "").trim();
  const categoryFilter = (sp.category ?? "").trim();
  const materialFilter = (sp.material ?? "").trim().toUpperCase();
  const statusFilter = (sp.status ?? "").trim().toLowerCase();
  const specialFilter = (sp.filter ?? "").trim().toLowerCase();
  const sortParam = (sp.sort ?? "recommended").trim().toLowerCase();
  const currentPage = Math.max(1, Math.trunc(Number(sp.page) || 1));

  // Fetch products (paginated in batches so filtering past 1,000 products stays accurate)
  const fetchAllProducts = async () => {
    const out: Array<Record<string, unknown>> = [];
    for (let from = 0; ; from += 1000) {
      const { data, error } = await db
        .from("products")
        .select(
          "id, sku, name, category, product_type, base_length_ft, base_width_ft, base_height_ft, frame_material, available_frame_materials, ms_main_image_url, ss_main_image_url, image_review_required, allowed_top_categories, is_knockdown_available, warranty_text, main_image_url, hover_blueprint_img, is_active, use_cases, material_tags, sort_order, created_at"
        )
        .order("sort_order")
        .order("sku")
        .range(from, from + 999);
      if (error) throw new Error("Unable to load products.");
      out.push(...((data ?? []) as Array<Record<string, unknown>>));
      if (!data || data.length < 1000) return out;
    }
  };

  const [rawRows, priceMap, categories, pubVarsRes] = await Promise.all([
    fetchAllProducts(),
    getCachedFromPrices(),
    getCatalogCategories(),
    db
      .from("product_variants")
      .select("product_id, frame_material")
      .eq("is_active", true)
      .eq("status", "PUBLISHED"),
  ]);

  const pubMatsByProd = new Map<string, Set<string>>();
  for (const v of pubVarsRes.data ?? []) {
    const pid = String(v.product_id);
    if (!pubMatsByProd.has(pid)) pubMatsByProd.set(pid, new Set());
    pubMatsByProd.get(pid)!.add(String(v.frame_material));
  }

  const allProducts: AdminProduct[] = rawRows.map((row) => ({
    id: String(row.id),
    sku: String(row.sku),
    name: String(row.name),
    category: canonicalizeCategoryName(String(row.category ?? ""), categories),
    product_type: String(row.product_type),
    base_length_ft: row.base_length_ft != null ? Number(row.base_length_ft) : null,
    base_width_ft: row.base_width_ft != null ? Number(row.base_width_ft) : null,
    base_height_ft: row.base_height_ft != null ? Number(row.base_height_ft) : null,
    frame_material: (row.frame_material as string | null) ?? null,
    available_frame_materials: Array.isArray(row.available_frame_materials)
      ? (row.available_frame_materials as string[]).filter(
          (m): m is "MS" | "SS" => m === "MS" || m === "SS"
        )
      : undefined,
    ms_main_image_url: (row.ms_main_image_url as string | null) ?? null,
    ss_main_image_url: (row.ss_main_image_url as string | null) ?? null,
    image_review_required: Boolean(row.image_review_required),
    allowed_top_categories: Array.isArray(row.allowed_top_categories)
      ? (row.allowed_top_categories as string[])
      : [],
    is_knockdown_available: Boolean(row.is_knockdown_available),
    warranty_text: String(row.warranty_text ?? ""),
    main_image_url: String(row.main_image_url ?? ""),
    hover_blueprint_img: (row.hover_blueprint_img as string | null) ?? null,
    is_active: Boolean(row.is_active),
    use_cases: Array.isArray(row.use_cases) ? (row.use_cases as string[]) : [],
    material_tags: Array.isArray(row.material_tags) ? (row.material_tags as string[]) : [],
    sort_order: Number(row.sort_order ?? 100),
    from_price: priceMap[String(row.id)] ?? null,
  }));

  const categoryNames = [...new Set(allProducts.map((p) => p.category).filter(Boolean))].sort();

  const qLower = trimmedQuery.toLowerCase();
  let filtered = allProducts.filter((p) => {
    if (
      qLower &&
      !(
        p.name.toLowerCase().includes(qLower) ||
        p.sku.toLowerCase().includes(qLower) ||
        p.category.toLowerCase().includes(qLower)
      )
    ) {
      return false;
    }
    if (categoryFilter && p.category.toLowerCase() !== categoryFilter.toLowerCase()) {
      return false;
    }
    const mats = p.available_frame_materials ?? (p.frame_material ? [p.frame_material] : []);
    if ((materialFilter === "MS" || materialFilter === "SS") && !mats.includes(materialFilter)) {
      return false;
    }
    if (statusFilter === "published" && !p.is_active) return false;
    if (statusFilter === "draft" && p.is_active) return false;

    if (specialFilter === "missing_photo") {
      const hasMsMissing =
        mats.includes("MS") &&
        (!p.ms_main_image_url || p.ms_main_image_url.includes("product-placeholder.svg"));
      const hasSsMissing =
        mats.includes("SS") &&
        (!p.ss_main_image_url || p.ss_main_image_url.includes("product-placeholder.svg"));
      if (!hasMsMissing && !hasSsMissing) return false;
    } else if (specialFilter === "missing_price") {
      if (p.from_price != null && p.from_price > 0) return false;
    } else if (specialFilter === "pricing_issues") {
      const pubCount = pubMatsByProd.get(p.id)?.size ?? 0;
      if (p.from_price != null && p.from_price > 0 && pubCount > 0) return false;
    }
    return true;
  });

  if (sortParam === "price_asc") {
    filtered = [...filtered].sort((a, b) => (a.from_price ?? Infinity) - (b.from_price ?? Infinity));
  } else if (sortParam === "price_desc") {
    filtered = [...filtered].sort((a, b) => (b.from_price ?? -1) - (a.from_price ?? -1));
  } else if (sortParam === "name") {
    filtered = [...filtered].sort((a, b) => a.name.localeCompare(b.name));
  } else if (sortParam === "recent") {
    const tsById = new Map(rawRows.map((r) => [String(r.id), Date.parse(String(r.created_at ?? "")) || 0]));
    filtered = [...filtered].sort((a, b) => (tsById.get(b.id) ?? 0) - (tsById.get(a.id) ?? 0));
  }

  const totalCount = filtered.length;
  const totalPages = Math.max(1, Math.ceil(totalCount / PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);
  const pageProducts = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  return (
    <div className="space-y-4">
      <AdminPageHeader
        title="Products"
        subtitle={`${totalCount} product${totalCount === 1 ? "" : "s"} in catalogue`}
        actions={
          <>
            <a href="/api/admin/products/export-csv" className={adminBtnSecondary}>
              <Download className="w-3.5 h-3.5" />
              Export
            </a>
            <Link href="/admin/products/bulk" className={adminBtnSecondary}>
              <Upload className="w-3.5 h-3.5" />
              Import CSV
            </Link>
            <Link href="/admin/products/quick-add" className={adminBtnPrimary}>
              <Plus className="w-4 h-4" />
              Add Product
            </Link>
          </>
        }
      />

      <ProductsTable
        products={pageProducts}
        categories={categoryNames}
        query={trimmedQuery}
        category={categoryFilter}
        material={materialFilter}
        status={statusFilter}
        filter={specialFilter}
        sort={sortParam}
        currentPage={safePage}
        totalPages={totalPages}
        totalCount={totalCount}
      />
    </div>
  );
}
