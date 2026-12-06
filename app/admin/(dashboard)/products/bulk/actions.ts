"use server";

import { revalidatePath } from "next/cache";
import { invalidatePricingCaches } from "@/lib/pricing/costImport";
import { requireAdmin } from "@/lib/admin/auth";
import { writeAudit } from "@/lib/admin/audit";
import { createServerClient } from "@/lib/supabase/server";
import {
  applyCatalogBulkImport,
  previewCatalogBulkCsv,
  type CatalogBulkCsvRow,
  type CatalogBulkPreviewResult,
} from "@/lib/pricing/catalogBulkImport";

export interface CatalogBulkActionState {
  ok?: boolean;
  error?: string;
  preview?: CatalogBulkPreviewResult;
  importedProducts?: number;
  generatedVariants?: number;
}

export async function previewCatalogBulkAction(
  _prev: CatalogBulkActionState,
  formData: FormData
): Promise<CatalogBulkActionState> {
  await requireAdmin();

  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) {
    return { ok: false, error: "Select a CSV file to upload." };
  }
  if (file.size > 2 * 1024 * 1024) {
    return { ok: false, error: "CSV file must be 2 MB or smaller." };
  }
  if (!file.name.toLowerCase().endsWith(".csv")) {
    return { ok: false, error: "Only .csv files are supported." };
  }

  try {
    const db = createServerClient();
    const preview = await previewCatalogBulkCsv(db, file.name, await file.text());
    return { ok: true, preview };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Failed to parse CSV.",
    };
  }
}

export async function applyCatalogBulkAction(
  _prev: CatalogBulkActionState,
  formData: FormData
): Promise<CatalogBulkActionState> {
  const session = await requireAdmin();
  const raw = String(formData.get("rows_json") ?? "");
  if (!raw) {
    return { ok: false, error: "No validated rows to import." };
  }

  let rows: CatalogBulkCsvRow[];
  try {
    rows = JSON.parse(raw) as CatalogBulkCsvRow[];
  } catch {
    return { ok: false, error: "Invalid staged import payload." };
  }

  if (!Array.isArray(rows) || rows.length === 0) {
    return { ok: false, error: "No valid rows found in payload." };
  }

  try {
    const db = createServerClient();
    const result = await applyCatalogBulkImport(db, rows, session.email);

    await writeAudit(db, session.email, {
      action: "BULK_CATALOG_IMPORT",
      target_table: "products",
      target_id: "bulk-csv",
      summary: `Bulk imported ${result.importedProducts} draft product(s) and ${result.generatedVariants} draft variant(s)`,
    });

    invalidatePricingCaches();
    revalidatePath("/admin/products");
    revalidatePath("/admin/audit");

    return {
      ok: true,
      importedProducts: result.importedProducts,
      generatedVariants: result.generatedVariants,
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Bulk import failed.",
    };
  }
}
