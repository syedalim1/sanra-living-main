import { NextRequest, NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/admin/auth";
import { createServerClient } from "@/lib/supabase/server";
import { loadPricingManagerData } from "@/lib/admin/pricingManager";

function csvCell(value: unknown): string {
  const s = value == null ? "" : String(value);
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export async function GET(req: NextRequest) {
  const session = await requireAdminApi();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const sp = req.nextUrl.searchParams;
    const db = createServerClient();
    const data = await loadPricingManagerData(db, {
      q: sp.get("q") || undefined,
      category: sp.get("category") || undefined,
      material: sp.get("material") || undefined,
      surface: sp.get("surface") || undefined,
      size: sp.get("size") || undefined,
      build: sp.get("build") || undefined,
      issue: sp.get("issue") || undefined,
      exportAll: true,
    });

    const headers = [
      "sku",
      "product_name",
      "category",
      "variant_code",
      "frame_material",
      "build_level",
      "surface_code",
      "size_code",
      "size_label",
      "selling_price_ex_gst",
      "compare_standard_price",
      "compare_premium_price",
      "availability",
      "status",
      "is_active",
      "issues",
    ];
    const lines = [headers.join(",")];
    for (const r of data.rows) {
      lines.push(
        [
          r.sku,
          r.product_name,
          r.category,
          r.variant_code,
          r.frame_material,
          r.build_level,
          r.surface_code ?? "",
          r.size_code,
          r.size_label,
          r.price_override_ex_gst ?? r.calculated_selling_price ?? "",
          r.compare_standard_price ?? "",
          r.compare_premium_price ?? "",
          r.availability,
          r.status,
          r.is_active,
          r.issues.join("|"),
        ]
          .map(csvCell)
          .join(",")
      );
    }

    const stamp = new Date().toISOString().slice(0, 10);
    return new NextResponse(lines.join("\n"), {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="sanra-pricing-manager-${stamp}.csv"`,
        "Cache-Control": "no-store",
      },
    });
  } catch {
    return NextResponse.json(
      { error: "Unable to export pricing manager CSV." },
      { status: 500, headers: { "Cache-Control": "no-store" } }
    );
  }
}
