import { NextResponse } from "next/server";
import { getPublicCatalogSnapshot } from "@/lib/catalog/publicCatalogService";

export async function GET() {
  const { products, revision } = await getPublicCatalogSnapshot();
  return NextResponse.json(
    { products, revision },
    {
      status: 200,
      headers: {
        "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300",
      },
    }
  );
}
