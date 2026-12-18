import { NextRequest, NextResponse } from "next/server";
import {
  getPublicCatalogSnapshot,
  queryPublicCatalogPage,
} from "@/lib/catalog/publicCatalogService";

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const hasPagedQuery =
    searchParams.has("page") ||
    searchParams.has("limit") ||
    searchParams.has("q") ||
    searchParams.has("category") ||
    searchParams.has("material") ||
    searchParams.has("size") ||
    searchParams.has("sort") ||
    searchParams.has("use") ||
    searchParams.has("top") ||
    searchParams.has("surface") ||
    searchParams.has("budget") ||
    searchParams.has("group");

  if (!hasPagedQuery) {
    const { products, revision } = await getPublicCatalogSnapshot();
    const safeCap = products.length <= 250 ? products : products.slice(0, 250);
    return NextResponse.json(
      {
        products: safeCap,
        totalCount: products.length,
        hasMore: products.length > safeCap.length,
        revision,
      },
      {
        status: 200,
        headers: {
          "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300",
        },
      }
    );
  }

  const page = Math.max(1, Number(searchParams.get("page")) || 1);
  const pageSize = Math.max(1, Math.min(60, Number(searchParams.get("limit")) || 24));

  const payload = await queryPublicCatalogPage({
    page,
    pageSize,
    filters: {
      q: searchParams.get("q") || undefined,
      category: searchParams.get("category") || undefined,
      use: searchParams.get("use") || undefined,
      material: searchParams.get("material") || undefined,
      size: searchParams.get("size") || undefined,
      top: searchParams.get("top") || undefined,
      surface: searchParams.get("surface") || undefined,
      budget: searchParams.get("budget") || undefined,
      sort: searchParams.get("sort") || "recommended",
      grouped: searchParams.get("group") !== "0",
    },
  });

  return NextResponse.json(payload, {
    status: 200,
    headers: {
      "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300",
    },
  });
}
