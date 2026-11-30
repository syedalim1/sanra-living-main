"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireAdmin } from "@/lib/admin/auth";
import { writeAudit } from "@/lib/admin/audit";
import { createServerClient } from "@/lib/supabase/server";
import { formString } from "@/lib/admin/validation";

export interface QuoteAdminActionState {
  ok?: boolean;
  error?: string;
  message?: string;
}

const UpdateQuoteSchema = z.object({
  id: z.string().uuid(),
  status: z.enum([
    "NEW_ENQUIRY",
    "QUOTATION_SENT",
    "NEGOTIATION",
    "CONFIRMED",
    "EXPIRED",
    "CLOSED",
  ]),
  notes_internal: z.string().max(1000).optional(),
  valid_until: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
});

export async function updateQuoteAction(
  _prev: QuoteAdminActionState,
  formData: FormData
): Promise<QuoteAdminActionState> {
  const session = await requireAdmin();
  const db = createServerClient();

  const parsed = UpdateQuoteSchema.safeParse({
    id: formData.get("id"),
    status: formData.get("status"),
    notes_internal: formData.get("notes_internal") || undefined,
    valid_until: formData.get("valid_until"),
  });

  if (!parsed.success) {
    return { ok: false, error: "Invalid quotation update values." };
  }

  const d = parsed.data;
  const { error } = await db
    .from("quotes")
    .update({
      status: d.status,
      notes_internal: d.notes_internal ?? null,
      valid_until: d.valid_until,
      updated_at: new Date().toISOString(),
    })
    .eq("id", d.id);

  if (error) {
    return { ok: false, error: "Failed to update quotation." };
  }

  await writeAudit(db, session.email, {
    action: "UPDATE_QUOTE",
    target_table: "quotes",
    target_id: d.id,
    summary: `Updated quote ${d.id} status to ${d.status}`,
  });

  revalidatePath(`/admin/quotes/${d.id}`);
  revalidatePath("/admin/leads");
  return { ok: true, message: "Quotation updated." };
}

const NegotiateItemSchema = z.object({
  quote_id: z.string().uuid(),
  item_id: z.string().uuid(),
  negotiated_unit_price: z.string().trim().regex(/^\d+(?:\.\d{1,2})?$/)
    .transform(Number).pipe(z.number().min(0).max(10_000_000)),
  price_basis: z.enum(["GST_INCLUSIVE", "GST_EXCLUSIVE"]).nullable(),
});

function quoteWriteError(error: { code?: string; message: string } | null, fallback: string) {
  if (error?.code === "P0001") return error.message;
  if (error?.code === "P0002") return "Quotation not found.";
  if (error?.code === "22003") return "The amount is too large for this quotation.";
  return fallback;
}

export async function negotiateQuoteItemAction(
  _prev: QuoteAdminActionState,
  formData: FormData,
): Promise<QuoteAdminActionState> {
  const session = await requireAdmin();
  const parsed = NegotiateItemSchema.safeParse({
    quote_id: formData.get("quote_id"),
    item_id: formData.get("item_id"),
    negotiated_unit_price: formData.get("negotiated_unit_price"),
    price_basis: formData.get("price_basis"),
  });
  if (!parsed.success) return { ok: false, error: "Enter a negotiated price with up to two decimal places." };

  const d = parsed.data;
  try {
    const db = createServerClient();
    const { error } = await db.rpc("admin_negotiate_quotation_item", {
      p_quote_id: d.quote_id,
      p_item_id: d.item_id,
      p_unit_price: d.negotiated_unit_price,
      p_price_basis: d.price_basis,
      p_actor: session.email,
    });
    if (error) return { ok: false, error: quoteWriteError(error, "Failed to save the negotiated price.") };
    revalidatePath(`/admin/quotes/${d.quote_id}`);
    revalidatePath("/admin/leads");
    revalidatePath("/admin/audit");
    return { ok: true, message: "Negotiated price saved." };
  } catch {
    return { ok: false, error: "Failed to save the negotiated price." };
  }
}

export async function convertQuoteToOrderAction(
  _prev: QuoteAdminActionState,
  formData: FormData,
): Promise<QuoteAdminActionState> {
  const session = await requireAdmin();
  const quoteId = formString(formData.get("quote_id"));
  if (!z.string().uuid().safeParse(quoteId).success) {
    return { ok: false, error: "Invalid quote ID." };
  }

  const name = formString(formData.get("customer_name")).trim();
  const phone = formString(formData.get("customer_phone")).trim();
  const rawWarrantyYears = formString(formData.get("warranty_years")).trim();
  const warrantyTerms = formString(formData.get("warranty_terms")).trim();
  if (name.length > 160 || phone.length > 32 || warrantyTerms.length > 800) {
    return { ok: false, error: "Check the customer name, mobile number, and warranty details." };
  }

  let warrantyYears: number | undefined;
  if (rawWarrantyYears) {
    const parsedYears = Number(rawWarrantyYears);
    if (!Number.isInteger(parsedYears) || parsedYears < 0 || parsedYears > 50) {
      return { ok: false, error: "Warranty years must be a whole number between 0 and 50." };
    }
    warrantyYears = parsedYears;
  }

  let orderId: string;
  try {
    const db = createServerClient();
    const rpcArgs: Record<string, unknown> = {
      p_quote_id: quoteId,
      p_customer_name: name || null,
      p_customer_phone: phone || null,
      p_actor: session.email,
    };
    if (warrantyYears !== undefined || Boolean(warrantyTerms)) {
      rpcArgs.p_warranty_years = warrantyYears ?? null;
      rpcArgs.p_warranty_terms = warrantyTerms || null;
    }

    const { data, error } = await db.rpc("admin_convert_quotation_to_order", rpcArgs);
    if (error || typeof data !== "string") {
      if (error && !["P0001", "P0002", "22003"].includes(error.code)) {
        console.error("Quotation conversion failed", { quoteId, code: error.code });
      }
      return { ok: false, error: quoteWriteError(error, "Failed to create order from quotation. Please try again.") };
    }
    orderId = data;
  } catch {
    return { ok: false, error: "Unable to confirm the conversion. Try again to open or create the order." };
  }

  revalidatePath("/admin/orders");
  revalidatePath(`/admin/orders/${orderId}`);
  revalidatePath("/admin/leads");
  revalidatePath("/admin/audit");
  revalidatePath(`/admin/quotes/${quoteId}`);
  redirect(`/admin/orders/${orderId}`);
}
