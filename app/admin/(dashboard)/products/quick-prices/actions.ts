"use server";

import "server-only";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdmin } from "@/lib/admin/auth";
import { createServerClient } from "@/lib/supabase/server";
import { writeAudit } from "@/lib/admin/audit";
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

    for (const item of parsedVariants.data) {
      const { error: varErr } = await db
        .from("product_variants")
        .update({
          availability: item.availability,
          status: item.status,
          updated_at: new Date().toISOString(),
        })
        .eq("id", item.variant_id)
        .eq("product_id", item.product_id);

      if (varErr) {
        return { ok: false, error: `Variant update failed: ${varErr.message}` };
      }

      const { error: vpErr } = await db
        .from("variant_pricing_private")
        .upsert(
          {
            variant_id: item.variant_id,
            price_override_ex_gst: item.price_override_ex_gst,
            manufacturing_cost: item.manufacturing_cost,
            cost_source: "ADMIN_MANUAL",
            updated_by: session.email,
            updated_at: new Date().toISOString(),
          },
          { onConflict: "variant_id" }
        );

      if (vpErr) {
        return { ok: false, error: `Price update failed: ${vpErr.message}` };
      }
    }

    for (const prod of parsedProducts.data) {
      const { error: prodErr } = await db
        .from("products")
        .update({ is_active: prod.is_active })
        .eq("id", prod.product_id);
      if (prodErr) {
        return { ok: false, error: `Product publish update failed: ${prodErr.message}` };
      }
    }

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
