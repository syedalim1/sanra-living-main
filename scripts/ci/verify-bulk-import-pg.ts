import { execFileSync } from "node:child_process";
import assert from "node:assert/strict";
import { applyCatalogBulkImport, previewCatalogBulkCsv } from "../../lib/pricing/catalogBulkImport";

const pgUrl = process.env.CI_PG_URL;
if (!pgUrl) {
  throw new Error("CI_PG_URL is required (must point only to disposable CI PostgreSQL).");
}

function sqlLiteral(val: unknown): string {
  if (val === null || val === undefined) return "NULL";
  if (typeof val === "number") return Number.isFinite(val) ? String(val) : "NULL";
  if (typeof val === "boolean") return val ? "TRUE" : "FALSE";
  if (typeof val === "object") {
    const json = JSON.stringify(val).replace(/'/g, "''");
    return `'${json}'::jsonb`;
  }
  const str = String(val).replace(/'/g, "''");
  return `'${str}'`;
}

function psqlJson(sql: string): unknown {
  const out = execFileSync("psql", [pgUrl!, "-X", "-A", "-t", "-v", "ON_ERROR_STOP=1", "-c", sql], {
    encoding: "utf8",
  }).trim();
  if (!out) return null;
  return JSON.parse(out);
}

function makeQuery(table: string, cols: string) {
  const filters: string[] = [];
  const builder = {
    eq(col: string, val: unknown) {
      filters.push(`${col} = ${sqlLiteral(val)}`);
      return builder;
    },
    in(col: string, vals: unknown[]) {
      if (vals.length === 0) {
        filters.push("FALSE");
      } else {
        filters.push(`${col} IN (${vals.map(sqlLiteral).join(", ")})`);
      }
      return builder;
    },
    then<TResult1 = { data: unknown[]; error: null }>(
      onfulfilled?: ((value: { data: unknown[]; error: null }) => TResult1 | PromiseLike<TResult1>) | null
    ) {
      const where = filters.length > 0 ? `WHERE ${filters.join(" AND ")}` : "";
      const selectCols = cols
        .split(",")
        .map((c) => c.trim())
        .join(", ");
      const sql = `SELECT coalesce(json_agg(t), '[]'::json) FROM (SELECT ${selectCols} FROM public.${table} ${where}) t;`;
      const data = (psqlJson(sql) as unknown[]) ?? [];
      return Promise.resolve({ data, error: null }).then(onfulfilled);
    },
  };
  return builder;
}

const pgClient = {
  from(table: string) {
    return {
      select(cols: string) {
        return makeQuery(table, cols);
      },
    };
  },
  async rpc(fn: string, args: Record<string, unknown>) {
    try {
      if (fn === "admin_save_catalog_product") {
        const sql = `SELECT to_json(public.admin_save_catalog_product(${
          args.p_id ? `${sqlLiteral(args.p_id)}::uuid` : "NULL::uuid"
        }, ${sqlLiteral(args.p_patch)}, ${sqlLiteral(args.p_legacy)}, ${sqlLiteral(args.p_actor)}::text));`;
        return { data: psqlJson(sql), error: null };
      }
      if (fn === "admin_generate_catalog_variants") {
        const sql = `SELECT public.admin_generate_catalog_variants(${sqlLiteral(args.p_id)}::uuid, ${sqlLiteral(
          args.p_rows
        )}, ${sqlLiteral(Boolean(args.p_replace))}::boolean, ${sqlLiteral(args.p_actor)}::text)::json;`;
        return { data: psqlJson(sql), error: null };
      }
      if (fn === "admin_save_catalog_variant_costs") {
        const ids = (args.p_ids as string[]) ?? [];
        const uuidArray = ids.length > 0 ? `ARRAY[${ids.map((id) => `${sqlLiteral(id)}::uuid`).join(",")}]` : "'{}'::uuid[]";
        const sql = `SELECT to_json(public.admin_save_catalog_variant_costs(${sqlLiteral(
          args.p_id
        )}::uuid, ${uuidArray}, ${sqlLiteral(args.p_details)}, ${sqlLiteral(args.p_pricing)}, ${sqlLiteral(
          args.p_expected
        )}, ${sqlLiteral(args.p_actor)}::text));`;
        return { data: psqlJson(sql), error: null };
      }
      throw new Error(`Unsupported RPC in CI shim: ${fn}`);
    } catch (err) {
      return { data: null, error: { message: err instanceof Error ? err.message : String(err) } };
    }
  },
};

async function main() {
  const csv = [
    "sku,name,category,product_type,frame_material,base_length_ft,base_width_ft,base_height_ft,short_description,warranty_text,warranty_years,warranty_terms,build_levels,sizes,surface_codes,manufacturing_cost,pricing_profile_code,lead_time_days,availability",
    '=CI-BULK-01,"CI Bulk Cafe Table",SS & MS Tables,TABLE,MS,4,2,2.5,"CI bulk MS table.","5-Yr MIG Weld Warranty",5,"5-Year MS MIG structural weld guarantee.",STANDARD;HEAVY_DUTY,STANDARD;4x2,,3500,,7,MADE_TO_ORDER',
    'CI-BULK-02,"CI Bulk SS Table",SS & MS Tables,TABLE,SS,5,2.5,2.5,"CI bulk SS table.","10-Yr TIG Rust-Free Warranty",10,"10-Year SS 304 TIG warranty.",STANDARD,STANDARD,,6200,,10,IN_STOCK',
    'BADSKU,"Invalid Row",SS & MS Tables,TABLE,MS,4,2,2.5,"Invalid","1-Yr",1,"None",STANDARD,STANDARD,,1000,,5,IN_STOCK',
  ].join("\n");

  const preview = await previewCatalogBulkCsv(pgClient as never, "ci-bulk.csv", csv);
  assert.equal(preview.total_rows, 3);
  assert.equal(preview.valid_rows, 2);
  assert.equal(preview.invalid_rows, 1);

  const validParsed = preview.rows.filter((r) => r.parsed).map((r) => r.parsed!);
  const result = await applyCatalogBulkImport(pgClient as never, validParsed, "ci-bulk@example.test");
  assert.equal(result.importedProducts, 2);
  assert.equal(result.generatedVariants, 5); // 2 levels * 2 sizes + 1 level * 1 size

  const dbCheck = psqlJson(`
    SELECT json_agg(row_to_json(x)) FROM (
      SELECT p.sku, p.is_active, p.warranty_years, p.warranty_terms,
             count(v.id)::int AS variant_count,
             bool_and(v.status = 'DRAFT') AS all_variants_draft,
             min(vp.manufacturing_cost)::numeric AS min_cost
      FROM public.products p
      JOIN public.product_variants v ON v.product_id = p.id
      JOIN public.variant_pricing_private vp ON vp.variant_id = v.id
      WHERE p.sku IN ('CI-BULK-01', 'CI-BULK-02')
      GROUP BY p.id
      ORDER BY p.sku
    ) x;
  `) as Array<{
    sku: string;
    is_active: boolean;
    warranty_years: number;
    warranty_terms: string;
    variant_count: number;
    all_variants_draft: boolean;
    min_cost: number;
  }>;

  assert.equal(dbCheck.length, 2);
  assert.deepEqual(dbCheck[0], {
    sku: "CI-BULK-01",
    is_active: false,
    warranty_years: 5,
    warranty_terms: "5-Year MS MIG structural weld guarantee.",
    variant_count: 4,
    all_variants_draft: true,
    min_cost: 3500,
  });
  assert.deepEqual(dbCheck[1], {
    sku: "CI-BULK-02",
    is_active: false,
    warranty_years: 10,
    warranty_terms: "10-Year SS 304 TIG warranty.",
    variant_count: 1,
    all_variants_draft: true,
    min_cost: 6200,
  });

  console.log("PostgreSQL bulk product import verification passed:", JSON.stringify(dbCheck));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
