import { NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/admin/auth";
import { createServerClient } from "@/lib/supabase/server";

function csvCell(value: unknown): string {
  const s = value == null ? "" : String(value);
  if (/[",\r\n]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

async function fetchAllPaginated<T>(
  queryPage: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: { message: string } | null }>
): Promise<T[]> {
  const pageSize = 1000;
  const rows: T[] = [];
  for (let from = 0; ; from += pageSize) {
    const { data, error } = await queryPage(from, from + pageSize - 1);
    if (error) throw new Error(error.message);
    const batch = data ?? [];
    rows.push(...batch);
    if (batch.length < pageSize) return rows;
  }
}

export async function GET() {
  const session = await requireAdminApi();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const db = createServerClient();
    const [products, variants, vpRows, surfaces, buildCats, bulkRules] = await Promise.all([
      fetchAllPaginated<Record<string, unknown>>((from, to) =>
        db
          .from("products")
          .select(
            "id, sku, name, category, product_type, base_length_ft, base_width_ft, base_height_ft, warranty_text, is_active, sort_order"
          )
          .order("sort_order")
          .range(from, to)
      ),
      fetchAllPaginated<Record<string, unknown>>((from, to) =>
        db
          .from("product_variants")
          .select(
            "id, product_id, variant_code, frame_material, build_category_id, surface_option_id, size_code, size_label, availability, lead_time_days, status, is_active"
          )
          .eq("is_active", true)
          .range(from, to)
      ),
      fetchAllPaginated<Record<string, unknown>>((from, to) =>
        db
          .from("variant_pricing_private")
          .select("variant_id, manufacturing_cost, price_override_ex_gst, min_selling_price")
          .range(from, to)
      ),
      db.from("surface_options").select("id, code, label").then((r) => r.data ?? []),
      db.from("build_categories").select("id, level, public_label").then((r) => r.data ?? []),
      db.from("bulk_rules").select("product_type, min_qty").eq("is_active", true).then((r) => r.data ?? []),
    ]);

    const productById = new Map(products.map((p) => [String(p.id), p]));
    const vpByVariantId = new Map(vpRows.map((v) => [String(v.variant_id), v]));
    const surfById = new Map(surfaces.map((s) => [String(s.id), s]));
    const buildById = new Map(buildCats.map((b) => [String(b.id), b]));
    const moqByType = new Map(bulkRules.map((b) => [String(b.product_type), Number(b.min_qty)]));

    const headers = [
      "sku",
      "name",
      "category",
      "product_type",
      "product_active",
      "variant_code",
      "frame_material",
      "build_level",
      "surface_code",
      "size_code",
      "size_label",
      "availability",
      "variant_status",
      "moq_qty",
      "manual_selling_price_ex_gst",
      "manufacturing_cost",
      "lead_time_days",
      "warranty_text",
    ];

    const lines = [headers.join(",")];
    const seenProductWithVariants = new Set<string>();

    for (const v of variants) {
      const p = productById.get(String(v.product_id));
      if (!p) continue;
      seenProductWithVariants.add(String(p.id));
      const vp = vpByVariantId.get(String(v.id));
      const surf = v.surface_option_id ? surfById.get(String(v.surface_option_id)) : null;
      const build = buildById.get(String(v.build_category_id));
      const moq = moqByType.get(String(p.product_type)) ?? 1;

      lines.push(
        [
          p.sku,
          p.name,
          p.category,
          p.product_type,
          Boolean(p.is_active),
          v.variant_code,
          v.frame_material,
          build?.level ?? "STANDARD",
          surf?.code ?? "",
          v.size_code,
          v.size_label,
          v.availability,
          v.status,
          moq,
          vp?.price_override_ex_gst ?? "",
          vp?.manufacturing_cost ?? "",
          v.lead_time_days ?? "",
          p.warranty_text ?? "",
        ]
          .map(csvCell)
          .join(",")
      );
    }

    for (const p of products) {
      if (seenProductWithVariants.has(String(p.id))) continue;
      const moq = moqByType.get(String(p.product_type)) ?? 1;
      lines.push(
        [
          p.sku,
          p.name,
          p.category,
          p.product_type,
          Boolean(p.is_active),
          "",
          "",
          "",
          "",
          "",
          "",
          "",
          "DRAFT",
          moq,
          "",
          "",
          "",
          p.warranty_text ?? "",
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
        "Content-Disposition": `attachment; filename="sanra-catalog-export-${stamp}.csv"`,
        "Cache-Control": "no-store",
      },
    });
  } catch {
    return NextResponse.json(
      { error: "Unable to export catalogue CSV." },
      { status: 500, headers: { "Cache-Control": "no-store" } }
    );
  }
}
