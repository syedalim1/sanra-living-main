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

const QuickVariantPatchSchema = z.object({
  variant_id: z.string().uuid(),
  product_id: z.string().uuid(),
  price_override_ex_gst: z.coerce.number().pipe(NonNegativeMoney.max(10_000_000)).nullable(),
  manufacturing_cost: z.coerce.number().pipe(NonNegativeMoney.max(10_000_000)).nullable(),
  availability: z.enum(["IN_STOCK", "MADE_TO_ORDER", "QUOTE_ONLY", "UNAVAILABLE"]),
  status: z.enum(["DRAFT", "PUBLISHED"]),
});

const QuickProductActiveSchema = z.object({
  product_id: z.string().uuid(),
  is_active: z.boolean(),
});

const QuickBulkMoqSchema = z.object({
  product_type: z.string().trim().min(1).max(40),
  min_qty: z.coerce.number().int().min(1).max(5000),
});

export interface QuickPricesSaveResult {
  ok: boolean;
  message?: string;
  error?: string;
}

export async function saveQuickPricesAction(payload: {
  variants: Array<z.infer<typeof QuickVariantPatchSchema>>;
  products: Array<z.infer<typeof QuickProductActiveSchema>>;
  moqs: Array<z.infer<typeof QuickBulkMoqSchema>>;
}): Promise<QuickPricesSaveResult> {
  const session = await requireAdmin();

  const parsedVariants = z.array(QuickVariantPatchSchema).max(500).safeParse(payload.variants);
  const parsedProducts = z.array(QuickProductActiveSchema).max(200).safeParse(payload.products);
  const parsedMoqs = z.array(QuickBulkMoqSchema).max(40).safeParse(payload.moqs);

  if (!parsedVariants.success || !parsedProducts.success || !parsedMoqs.success) {
    return { ok: false, error: "Check edited prices, availability or MOQ values." };
  }

  try {
    const db = createServerClient();
    const nowIso = new Date().toISOString();

    // 1. Capture pre-edit revision snapshots for every affected product
    const affectedProductIds = [
      ...new Set([
        ...parsedVariants.data.map((v) => v.product_id),
        ...parsedProducts.data.map((p) => p.product_id),
      ]),
    ];
    for (let i = 0; i < affectedProductIds.length; i += 10) {
      await Promise.all(
        affectedProductIds
          .slice(i, i + 10)
          .map((pid) =>
            recordProductSnapshot(db, pid, session.email, "Pre-edit snapshot (Quick Price Editor)")
          )
      );
    }

    // 2. Load existing variant_pricing_private rows in chunks so we only overwrite
    //    cost_source when price or manufacturing cost actually changed.
    const existingVpById = new Map<
      string,
      {
        price_override_ex_gst: number | null;
        manufacturing_cost: number | null;
        cost_source: string | null;
      }
    >();
    const editedVarIds = parsedVariants.data.map((v) => v.variant_id);
    for (let i = 0; i < editedVarIds.length; i += 100) {
      const { data: chunkRows } = await db
        .from("variant_pricing_private")
        .select("variant_id, price_override_ex_gst, manufacturing_cost, cost_source")
        .in("variant_id", editedVarIds.slice(i, i + 100));
      for (const row of chunkRows ?? []) {
        existingVpById.set(String(row.variant_id), {
          price_override_ex_gst:
            row.price_override_ex_gst != null ? Number(row.price_override_ex_gst) : null,
          manufacturing_cost:
            row.manufacturing_cost != null ? Number(row.manufacturing_cost) : null,
          cost_source: (row.cost_source as string | null) ?? null,
        });
      }
    }

    // 3. Apply variant & pricing updates in bounded parallel chunks (avoids 1,000 sequential awaits)
    for (let i = 0; i < parsedVariants.data.length; i += 15) {
      const chunk = parsedVariants.data.slice(i, i + 15);
      const results = await Promise.all(
        chunk.map(async (item) => {
          const { error: varErr } = await db
            .from("product_variants")
            .update({
              availability: item.availability,
              status: item.status,
              updated_at: nowIso,
            })
            .eq("id", item.variant_id)
            .eq("product_id", item.product_id);
          if (varErr) return `Variant update failed: ${varErr.message}`;

          const prev = existingVpById.get(item.variant_id);
          const priceChanged =
            (prev?.price_override_ex_gst ?? null) !== item.price_override_ex_gst;
          const costChanged =
            (prev?.manufacturing_cost ?? null) !== item.manufacturing_cost;

          if (priceChanged || costChanged || !prev) {
            const { error: vpErr } = await db
              .from("variant_pricing_private")
              .upsert(
                {
                  variant_id: item.variant_id,
                  price_override_ex_gst: item.price_override_ex_gst,
                  manufacturing_cost: item.manufacturing_cost,
                  cost_source:
                    priceChanged || costChanged
                      ? "ADMIN_MANUAL"
                      : (prev?.cost_source ?? "ADMIN_MANUAL"),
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
      const firstError = results.find(Boolean);
      if (firstError) return { ok: false, error: firstError };
    }

    // 4. Product publish toggles in bounded parallel chunks
    for (let i = 0; i < parsedProducts.data.length; i += 15) {
      const chunk = parsedProducts.data.slice(i, i + 15);
      const results = await Promise.all(
        chunk.map(async (prod) => {
          const { error: prodErr } = await db
            .from("products")
            .update({ is_active: prod.is_active })
            .eq("id", prod.product_id);
          return prodErr ? `Product publish update failed: ${prodErr.message}` : null;
        })
      );
      const firstError = results.find(Boolean);
      if (firstError) return { ok: false, error: firstError };
    }

    // 5. MOQ rules
    for (const rule of parsedMoqs.data) {
      const { error: moqErr } = await db
        .from("bulk_rules")
        .update({ min_qty: rule.min_qty })
        .eq("product_type", rule.product_type)
        .eq("is_active", true);
      if (moqErr) {
        return { ok: false, error: `MOQ update failed: ${moqErr.message}` };
      }
    }

    await writeAudit(db, session.email, {
      action: "QUICK_PRICE_EDITOR_SAVE",
      target_table: "variant_pricing_private",
      target_id: parsedVariants.data[0]?.variant_id ?? "batch",
      summary: `Updated ${parsedVariants.data.length} variant prices, ${parsedProducts.data.length} publish flags, ${parsedMoqs.data.length} MOQ rules`,
    });

    invalidateCatalogCategoriesCache();
    invalidatePricingCaches();
    revalidatePath("/products");
    revalidatePath("/products/[sku]", "page");
    revalidatePath("/admin/products");
    revalidatePath("/admin/products/quick-prices");

    return {
      ok: true,
      message: `Saved ${parsedVariants.data.length} variant update(s), ${parsedProducts.data.length} product status change(s), and ${parsedMoqs.data.length} MOQ rule(s).`,
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Unable to save quick price updates.",
    };
  }
}
