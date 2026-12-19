"use server";

import "server-only";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdmin } from "@/lib/admin/auth";
import { createServerClient } from "@/lib/supabase/server";
import { writeAudit } from "@/lib/admin/audit";
import { recordProductSnapshot } from "@/lib/admin/productRevisions";
import { invalidateCatalogCategoriesCache } from "@/lib/catalogCategoriesServer";
import { invalidatePricingCaches } from "@/lib/pricing/costImport";
import { NonNegativeMoney } from "@/lib/admin/validation";

const VariantPatchSchema = z.object({
  variant_id: z.string().uuid(),
  product_id: z.string().uuid(),
  price_override_ex_gst: z.coerce.number().pipe(NonNegativeMoney.max(10_000_000)).nullable(),
  availability: z.enum(["IN_STOCK", "MADE_TO_ORDER", "QUOTE_ONLY", "UNAVAILABLE"]),
  status: z.enum(["DRAFT", "PUBLISHED"]),
  is_active: z.boolean(),
});

export interface PricingManagerSaveResult {
  ok: boolean;
  message?: string;
  error?: string;
}

export async function savePricingManagerBatchAction(payload: {
  edits: Array<z.infer<typeof VariantPatchSchema>>;
  confirmLargeChange?: boolean;
}): Promise<PricingManagerSaveResult> {
  const session = await requireAdmin();
  const parsed = z.array(VariantPatchSchema).min(1).max(500).safeParse(payload.edits);
  if (!parsed.success) {
    return { ok: false, error: "Invalid variant edit payload. Check prices and status values." };
  }

  // Accidental bulk-overwrite protection
  if (parsed.data.length > 10 && !payload.confirmLargeChange) {
    return {
      ok: false,
      error: "Confirm the bulk update checkbox before saving more than 10 variants at once.",
    };
  }

  // Never allow publishing a ₹0 manual override
  const zeroPublished = parsed.data.find(
    (e) =>
      e.is_active &&
      e.status === "PUBLISHED" &&
      e.availability !== "QUOTE_ONLY" &&
      e.price_override_ex_gst === 0
  );
  if (zeroPublished) {
    return {
      ok: false,
      error: "Cannot publish a variant with a ₹0 selling price. Set a valid price or mark Quote Only.",
    };
  }

  try {
    const db = createServerClient();
    const nowIso = new Date().toISOString();

    const affectedProductIds = [...new Set(parsed.data.map((e) => e.product_id))];
    for (let i = 0; i < affectedProductIds.length; i += 10) {
      await Promise.all(
        affectedProductIds
          .slice(i, i + 10)
          .map((pid) =>
            recordProductSnapshot(
              db,
              pid,
              session.email,
              "Pre-edit snapshot (Universal Variant & Pricing Manager)"
            )
          )
      );
    }

    const existingVpMap = new Map<
      string,
      { price_override_ex_gst: number | null; cost_source: string | null }
    >();
    const varIds = parsed.data.map((e) => e.variant_id);
    for (let i = 0; i < varIds.length; i += 100) {
      const { data } = await db
        .from("variant_pricing_private")
        .select("variant_id, price_override_ex_gst, cost_source")
        .in("variant_id", varIds.slice(i, i + 100));
      for (const r of data ?? []) {
        existingVpMap.set(String(r.variant_id), {
          price_override_ex_gst:
            r.price_override_ex_gst != null ? Number(r.price_override_ex_gst) : null,
          cost_source: (r.cost_source as string | null) ?? null,
        });
      }
    }

    for (let i = 0; i < parsed.data.length; i += 15) {
      const chunk = parsed.data.slice(i, i + 15);
      const errors = await Promise.all(
        chunk.map(async (item) => {
          const { error: varErr } = await db
            .from("product_variants")
            .update({
              availability: item.availability,
              status: item.status,
              is_active: item.is_active,
              updated_at: nowIso,
            })
            .eq("id", item.variant_id)
            .eq("product_id", item.product_id);
          if (varErr) return `Variant update failed: ${varErr.message}`;

          const prev = existingVpMap.get(item.variant_id);
          const priceChanged =
            (prev?.price_override_ex_gst ?? null) !== item.price_override_ex_gst;
          if (priceChanged) {
            const { error: vpErr } = await db.from("variant_pricing_private").upsert(
              {
                variant_id: item.variant_id,
                price_override_ex_gst: item.price_override_ex_gst,
                cost_source: "ADMIN_MANUAL",
                updated_by: session.email,
                updated_at: nowIso,
              },
              { onConflict: "variant_id" }
            );
            if (vpErr) return `Price update failed: ${vpErr.message}`;
          }
          return null;
        })
      );
      const firstErr = errors.find(Boolean);
      if (firstErr) return { ok: false, error: firstErr };
    }

    await writeAudit(db, session.email, {
      action: "PRICING_MANAGER_BULK_SAVE",
      target_table: "variant_pricing_private",
      target_id: parsed.data[0].variant_id,
      summary: `Universal Pricing Manager updated ${parsed.data.length} variant(s) across ${affectedProductIds.length} product(s)`,
    });

    invalidateCatalogCategoriesCache();
    invalidatePricingCaches();
    revalidatePath("/products");
    revalidatePath("/products/[sku]", "page");
    revalidatePath("/admin/products");
    revalidatePath("/admin/products/pricing-manager");
    revalidatePath("/admin/products/quick-prices");

    return {
      ok: true,
      message: `Saved ${parsed.data.length} variant update(s) across ${affectedProductIds.length} product(s).`,
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Unable to save variant updates.",
    };
  }
}

export interface CsvPreviewRow {
  rowNumber: number;
  variant_code: string;
  variant_id: string | null;
  product_id: string | null;
  old_price: number | null;
  new_price: number | null;
  availability: "IN_STOCK" | "MADE_TO_ORDER" | "QUOTE_ONLY" | "UNAVAILABLE";
  status: "DRAFT" | "PUBLISHED";
  is_active: boolean;
  error: string | null;
}

function parseSimpleCsvLine(line: string): string[] {
  const out: string[] = [];
  let cur = "";
  let inQuote = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (inQuote) {
      if (ch === '"' && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else if (ch === '"') {
        inQuote = false;
      } else {
        cur += ch;
      }
    } else if (ch === '"') {
      inQuote = true;
    } else if (ch === ",") {
      out.push(cur.trim());
      cur = "";
    } else {
      cur += ch;
    }
  }
  out.push(cur.trim());
  return out;
}

const VALID_AVAIL = new Set(["IN_STOCK", "MADE_TO_ORDER", "QUOTE_ONLY", "UNAVAILABLE"]);
const VALID_STATUS = new Set(["DRAFT", "PUBLISHED"]);

export async function previewPricingCsvImportAction(
  csvText: string
): Promise<{ ok: boolean; error?: string; rows?: CsvPreviewRow[] }> {
  await requireAdmin();
  const lines = csvText
    .replace(/^\uFEFF/, "")
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length < 2) {
    return { ok: false, error: "CSV must include a header row and at least one variant row." };
  }
  if (lines.length > 501) {
    return { ok: false, error: "Import up to 500 variant rows at a time." };
  }

  const headers = parseSimpleCsvLine(lines[0]).map((h) => h.toLowerCase());
  const codeIdx = headers.indexOf("variant_code");
  const priceIdx =
    headers.indexOf("selling_price_ex_gst") >= 0
      ? headers.indexOf("selling_price_ex_gst")
      : headers.indexOf("manual_selling_price_ex_gst");
  const availIdx = headers.indexOf("availability");
  const statusIdx =
    headers.indexOf("status") >= 0
      ? headers.indexOf("status")
      : headers.indexOf("variant_status");
  const activeIdx = headers.indexOf("is_active");

  if (codeIdx < 0) {
    return { ok: false, error: "CSV must contain a `variant_code` column." };
  }

  const db = createServerClient();
  const rawRows = lines.slice(1).map((line, i) => ({
    rowNumber: i + 2,
    cols: parseSimpleCsvLine(line),
  }));
  const codes = [...new Set(rawRows.map((r) => r.cols[codeIdx]?.trim()).filter(Boolean))];

  const varByCode = new Map<
    string,
    { id: string; product_id: string; availability: string; status: string; is_active: boolean }
  >();
  for (let i = 0; i < codes.length; i += 100) {
    const { data } = await db
      .from("product_variants")
      .select("id, product_id, variant_code, availability, status, is_active")
      .in("variant_code", codes.slice(i, i + 100));
    for (const v of data ?? []) {
      varByCode.set(String(v.variant_code), {
        id: String(v.id),
        product_id: String(v.product_id),
        availability: String(v.availability),
        status: String(v.status),
        is_active: Boolean(v.is_active),
      });
    }
  }

  const varIds = [...varByCode.values()].map((v) => v.id);
  const priceById = new Map<string, number | null>();
  for (let i = 0; i < varIds.length; i += 100) {
    const { data } = await db
      .from("variant_pricing_private")
      .select("variant_id, price_override_ex_gst")
      .in("variant_id", varIds.slice(i, i + 100));
    for (const vp of data ?? []) {
      priceById.set(
        String(vp.variant_id),
        vp.price_override_ex_gst != null ? Number(vp.price_override_ex_gst) : null
      );
    }
  }

  const previewRows: CsvPreviewRow[] = rawRows.map(({ rowNumber, cols }) => {
    const variantCode = (cols[codeIdx] ?? "").trim();
    const match = varByCode.get(variantCode);
    if (!match) {
      return {
        rowNumber,
        variant_code: variantCode,
        variant_id: null,
        product_id: null,
        old_price: null,
        new_price: null,
        availability: "MADE_TO_ORDER",
        status: "DRAFT",
        is_active: true,
        error: "Variant code not found in database.",
      };
    }

    const oldPrice = priceById.get(match.id) ?? null;
    const rawPrice = priceIdx >= 0 ? (cols[priceIdx] ?? "").trim() : "";
    let newPrice: number | null = oldPrice;
    let error: string | null = null;
    if (priceIdx >= 0 && rawPrice !== "") {
      const parsedNum = Number(rawPrice);
      if (!Number.isFinite(parsedNum) || parsedNum < 0 || parsedNum > 10_000_000) {
        error = "Invalid selling price.";
      } else {
        newPrice = parsedNum;
      }
    } else if (priceIdx >= 0 && rawPrice === "") {
      newPrice = null;
    }

    const rawAvail = availIdx >= 0 ? (cols[availIdx] ?? "").trim().toUpperCase() : "";
    const availability = rawAvail
      ? VALID_AVAIL.has(rawAvail)
        ? (rawAvail as CsvPreviewRow["availability"])
        : (() => {
            error = error || `Invalid availability: ${rawAvail}`;
            return match.availability as CsvPreviewRow["availability"];
          })()
      : (match.availability as CsvPreviewRow["availability"]);

    const rawStatus = statusIdx >= 0 ? (cols[statusIdx] ?? "").trim().toUpperCase() : "";
    const status = rawStatus
      ? VALID_STATUS.has(rawStatus)
        ? (rawStatus as CsvPreviewRow["status"])
        : (() => {
            error = error || `Invalid status: ${rawStatus}`;
            return match.status as CsvPreviewRow["status"];
          })()
      : (match.status as CsvPreviewRow["status"]);

    const rawActive = activeIdx >= 0 ? (cols[activeIdx] ?? "").trim().toLowerCase() : "";
    const isActive =
      rawActive === ""
        ? match.is_active
        : rawActive === "true" || rawActive === "1" || rawActive === "yes"
          ? true
          : rawActive === "false" || rawActive === "0" || rawActive === "no"
            ? false
            : match.is_active;

    if (!error && isActive && status === "PUBLISHED" && availability !== "QUOTE_ONLY" && newPrice === 0) {
      error = "Cannot publish a ₹0 selling price.";
    }

    return {
      rowNumber,
      variant_code: variantCode,
      variant_id: match.id,
      product_id: match.product_id,
      old_price: oldPrice,
      new_price: newPrice,
      availability,
      status,
      is_active: isActive,
      error,
    };
  });

  return { ok: true, rows: previewRows };
}
