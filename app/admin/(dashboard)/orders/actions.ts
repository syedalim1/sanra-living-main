"use server";

import "server-only";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/admin/auth";
import { createServerClient } from "@/lib/supabase/server";
import { writeAudit } from "@/lib/admin/audit";
import {
  formString,
  parseBoolean,
  parseNumber,
  validateImageSize,
} from "@/lib/admin/validation";
import {
  buildOrderPhotoPath,
  removeOrderPhoto,
  uploadOrderPhoto,
} from "@/lib/admin/orderImages";
import {
  DeletePaymentSchema,
  OrderArchiveSchema,
  OrderCreateSchema,
  OrderPhotoDeleteSchema,
  OrderPhotoSchema,
  OrderPhotoVisibilitySchema,
  OrderStageSchema,
  OrderUndoSchema,
  OrderUpdateSchema,
  RecordPaymentSchema,
  parseItemsJson,
} from "@/lib/admin/orderValidation";
import type { OrderActionResult } from "@/lib/admin/order-types";
import { maskName, normalizePhoneFull } from "@/lib/tracking/mask";
import { resolveOrderWarrantySummary } from "@/lib/tracking/service";
import type { Stage } from "@/lib/tracking/types";
import { todayInIST } from "@/lib/dates";

function revalidateOrders(orderId?: string): void {
  revalidatePath("/admin/orders");
  revalidatePath("/admin/audit");
  if (orderId) revalidatePath(`/admin/orders/${orderId}`);
}

function getUploadFiles(formData: FormData): File[] {
  const entries = [...formData.getAll("files"), ...formData.getAll("file")];
  return entries
    .filter((entry): entry is File => entry instanceof File && entry.size > 0)
    .slice(0, 10);
}

import { getNextStage } from "@/lib/admin/orderValidation";

function parseOptionalInt(value: FormDataEntryValue | null): number | null {
  if (typeof value !== "string" || value.trim() === "") return null;
  const parsed = Number(value.trim());
  return Number.isFinite(parsed) ? Math.trunc(parsed) : Number.NaN;
}

function parseOrderForm(formData: FormData) {
  const phoneDigits = normalizePhoneFull(formString(formData.get("customer_phone_full")));
  const phone =
    phoneDigits.length === 12 && phoneDigits.startsWith("91")
      ? phoneDigits.slice(2)
      : phoneDigits;

  return {
    customer_name_full: formString(formData.get("customer_name_full")),
    customer_phone_full: phone,
    notes_internal: formString(formData.get("notes_internal")) || null,
    items: parseItemsJson(formString(formData.get("items_json"))),
    total_amount: parseNumber(formData.get("total_amount")),
    advance_paid: parseNumber(formData.get("advance_paid")),
    initial_payment_date: formString(formData.get("initial_payment_date")) || null,
    initial_payment_method: (formString(formData.get("initial_payment_method")) || "UPI").toUpperCase(),
    initial_payment_reference: formString(formData.get("initial_payment_reference")) || null,
    warranty_years: parseOptionalInt(formData.get("warranty_years")),
    warranty_terms: formString(formData.get("warranty_terms")) || null,
    delivered_on: formString(formData.get("delivered_on")) || null,
  };
}

export async function createOrderAction(
  _prevState: OrderActionResult,
  formData: FormData
): Promise<OrderActionResult> {
  const session = await requireAdmin();
  const db = createServerClient();

  let redirectTo: string | null = null;

  try {
    const parsed = OrderCreateSchema.safeParse(parseOrderForm(formData));
    if (!parsed.success) {
      return {
        ok: false,
        error: parsed.error.issues[0]?.message ?? "Check the order fields.",
      };
    }

    const values = parsed.data;
    const { data, error } = await db.rpc("admin_create_order", {
      p_order: {
        customer_name_full: values.customer_name_full,
        customer_name_masked: maskName(values.customer_name_full),
        customer_phone_full: values.customer_phone_full,
        phone_last_4: values.customer_phone_full.slice(-4),
        configured_items_json: values.items,
        total_amount: values.total_amount,
        warranty_years: values.warranty_years ?? null,
        warranty_terms: values.warranty_terms || null,
        notes_internal: values.notes_internal || null,
      },
      p_payment:
        values.advance_paid > 0
          ? {
              amount: values.advance_paid,
              payment_date: values.initial_payment_date || todayInIST(),
              method: values.initial_payment_method || "UPI",
              reference: values.initial_payment_reference || null,
              note: "Initial advance recorded on order creation",
            }
          : {},
      p_actor: session.email,
    });

    const createdRow = Array.isArray(data) ? data[0] : data;
    if (error || !createdRow?.id) {
      return {
        ok: false,
        error: error?.code === "P0001" ? error.message : "Unable to create the order.",
      };
    }

    revalidateOrders(createdRow.id);
    redirectTo = `/admin/orders/${createdRow.id}`;
  } catch {
    return { ok: false, error: "Unable to create the order. Please try again." };
  }

  if (redirectTo) {
    redirect(redirectTo);
  }

  return { ok: false, error: "Unable to create the order." };
}

export async function updateOrderAction(
  _prevState: OrderActionResult,
  formData: FormData
): Promise<OrderActionResult> {
  const session = await requireAdmin();
  const db = createServerClient();

  try {
    const orderId = formString(formData.get("order_id"));
    const parsed = OrderUpdateSchema.safeParse(parseOrderForm(formData));

    if (!parsed.success) {
      return {
        ok: false,
        error: parsed.error.issues[0]?.message ?? "Check the order fields.",
      };
    }

    const { data: current, error: currentError } = await db
      .from("orders")
      .select(
        "id, tracking_code, current_stage, delivered_on, warranty_years"
      )
      .eq("id", orderId)
      .maybeSingle();

    if (currentError || !current) {
      return { ok: false, error: "Order not found." };
    }

    const values = parsed.data;
    const isDelivered = current.current_stage === "DELIVERED";
    const isLegacyReadyDelivered =
      current.current_stage === "READY" && Boolean(current.delivered_on);

    const deliveredOn = isDelivered
      ? values.delivered_on ?? current.delivered_on
      : isLegacyReadyDelivered
      ? values.delivered_on ?? current.delivered_on
      : null;

    if (isDelivered && !deliveredOn) {
      return { ok: false, error: "A handover date is required for a delivered order." };
    }

    const warrantySummary = resolveOrderWarrantySummary(
      {
        delivered_on: deliveredOn,
        warranty_years: values.warranty_years ?? null,
        warranty_terms: values.warranty_terms ?? null,
        warranty_expiry_date: null,
        configured_items_json: values.items,
      },
      deliveredOn
    );

    if (isDelivered && !warrantySummary.hasConfiguredWarranty) {
      return {
        ok: false,
        error: "Configure warranty years (on the order or line items) for a delivered order.",
      };
    }

    const warrantyExpiry = deliveredOn ? warrantySummary.expiryDate : null;

    const { error } = await db.rpc("admin_update_order", {
      p_order_id: orderId,
      p_patch: {
        customer_name_full: values.customer_name_full,
        customer_name_masked: maskName(values.customer_name_full),
        customer_phone_full: values.customer_phone_full,
        phone_last_4: values.customer_phone_full.slice(-4),
        configured_items_json: values.items,
        total_amount: values.total_amount,
        warranty_years: values.warranty_years ?? null,
        warranty_terms: values.warranty_terms || null,
        warranty_expiry_date: warrantyExpiry,
        delivered_on: deliveredOn,
        notes_internal: values.notes_internal || null,
      },
      p_actor: session.email,
    });

    if (error) {
      return {
        ok: false,
        error: error.code === "P0001" ? error.message : "Unable to update the order.",
      };
    }

    revalidateOrders(orderId);
    return { ok: true, message: "Order details updated." };
  } catch {
    return { ok: false, error: "Unable to update the order. Please try again." };
  }
}

export async function moveStageAction(
  _prevState: OrderActionResult,
  formData: FormData
): Promise<OrderActionResult> {
  const session = await requireAdmin();
  const db = createServerClient();

  try {
    const parsed = OrderStageSchema.safeParse({
      order_id: formString(formData.get("order_id")),
      next_stage: formString(formData.get("next_stage")),
      note: formString(formData.get("note")) || null,
      delivered_on: formString(formData.get("delivered_on")) || null,
    });

    if (!parsed.success) {
      return {
        ok: false,
        error: parsed.error.issues[0]?.message ?? "Check the stage details.",
      };
    }

    const { data: order, error: orderError } = await db
      .from("orders")
      .select(
        "id, tracking_code, current_stage, warranty_years, warranty_terms, delivered_on, warranty_expiry_date, configured_items_json"
      )
      .eq("id", parsed.data.order_id)
      .maybeSingle();

    if (orderError || !order) {
      return { ok: false, error: "Order not found." };
    }

    const next = getNextStage(order.current_stage as Stage);
    if (!next) {
      return { ok: false, error: "This order is already delivered / handed over." };
    }

    if (parsed.data.next_stage !== next) {
      return { ok: false, error: "Move one stage at a time." };
    }

    let deliveredOn: string | null = order.delivered_on ?? null;
    let warrantyExpiry: string | null = order.warranty_expiry_date ?? null;

    if (next === "READY") {
      // Ready for pickup/dispatch does NOT start warranty until actual handover.
      deliveredOn = null;
      warrantyExpiry = null;
    }

    if (next === "DELIVERED") {
      const handoverDate = parsed.data.delivered_on || order.delivered_on;
      if (!handoverDate) {
        return { ok: false, error: "Record the actual handover date before marking Delivered." };
      }

      const summary = resolveOrderWarrantySummary(
        {
          delivered_on: handoverDate,
          warranty_years: order.warranty_years ?? null,
          warranty_terms: order.warranty_terms ?? null,
          warranty_expiry_date: null,
          configured_items_json: order.configured_items_json,
        },
        handoverDate
      );

      if (!summary.hasConfiguredWarranty || !summary.expiryDate) {
        return {
          ok: false,
          error: "Set warranty years on this order (or on its line items) before marking Delivered.",
        };
      }

      deliveredOn = handoverDate;
      warrantyExpiry = summary.expiryDate;
    }

    const { error: eventError } = await db.from("order_stage_events").insert({
      order_id: order.id,
      stage: next,
      note: parsed.data.note || null,
    });

    if (eventError) {
      return { ok: false, error: "Unable to add the stage event." };
    }

    const { error: updateError } = await db
      .from("orders")
      .update({
        current_stage: next,
        warranty_expiry_date: warrantyExpiry,
        delivered_on: deliveredOn,
      })
      .eq("id", order.id);

    if (updateError) {
      return { ok: false, error: "Stage event saved, but the order update failed." };
    }

    await writeAudit(db, session.email, {
      action: "STAGE",
      target_table: "orders",
      target_id: order.id,
      summary: `Order ${order.tracking_code} moved ${order.current_stage} -> ${next}${
        deliveredOn ? ` (handover ${deliveredOn})` : ""
      }`,
    });

    revalidateOrders(order.id);
    return { ok: true, stage: next };
  } catch {
    return { ok: false, error: "Unable to move the stage. Please try again." };
  }
}

export async function undoStageAction(
  _prevState: OrderActionResult,
  formData: FormData
): Promise<OrderActionResult> {
  const session = await requireAdmin();
  const db = createServerClient();

  try {
    const parsed = OrderUndoSchema.safeParse({
      order_id: formString(formData.get("order_id")),
    });

    if (!parsed.success) {
      return { ok: false, error: "Invalid order." };
    }

    const { data: order, error: orderError } = await db
      .from("orders")
      .select("id, tracking_code, current_stage")
      .eq("id", parsed.data.order_id)
      .maybeSingle();

    if (orderError || !order) {
      return { ok: false, error: "Order not found." };
    }

    const { data: events, error: eventsError } = await db
      .from("order_stage_events")
      .select("id, stage, at")
      .eq("order_id", order.id)
      .order("at", { ascending: false })
      .order("id", { ascending: false })
      .limit(2);

    if (eventsError || !events || events.length === 0) {
      return { ok: false, error: "No stage event to undo." };
    }

    const latest = events[0];
    if (latest.stage === "PIPE_CUT") {
      return { ok: false, error: "Cannot undo the first stage." };
    }

    const previous = events[1];
    const newStage = (previous?.stage ?? "PIPE_CUT") as Stage;

    const { error: deleteError } = await db
      .from("order_stage_events")
      .delete()
      .eq("id", latest.id)
      .eq("order_id", order.id);

    if (deleteError) {
      return { ok: false, error: "Unable to undo the stage." };
    }

    const { error: updateError } = await db
      .from("orders")
      .update({
        current_stage: newStage,
        warranty_expiry_date: null,
        delivered_on: null,
      })
      .eq("id", order.id);

    if (updateError) {
      return { ok: false, error: "Stage event removed, but the order update failed." };
    }

    await writeAudit(db, session.email, {
      action: "UNDO_STAGE",
      target_table: "orders",
      target_id: order.id,
      summary: `Order ${order.tracking_code} stage undone ${latest.stage} -> ${newStage}`,
    });

    revalidateOrders(order.id);
    return { ok: true, stage: newStage };
  } catch {
    return { ok: false, error: "Unable to undo the stage. Please try again." };
  }
}

export async function uploadOrderPhotoAction(
  _prevState: OrderActionResult,
  formData: FormData
): Promise<OrderActionResult> {
  const session = await requireAdmin();
  const db = createServerClient();

  try {
    const parsed = OrderPhotoSchema.safeParse({
      order_id: formString(formData.get("order_id")),
      caption: formString(formData.get("caption")) || null,
      is_visible_to_customer: parseBoolean(
        formData.get("is_visible_to_customer")
      ),
    });

    if (!parsed.success) {
      return { ok: false, error: "Check the photo fields." };
    }

    const files = getUploadFiles(formData);
    if (files.length === 0) {
      return { ok: false, error: "Choose at least one photo first." };
    }

    for (const file of files) {
      validateImageSize(file.size);
    }

    const { data: order, error: orderError } = await db
      .from("orders")
      .select("id, tracking_code")
      .eq("id", parsed.data.order_id)
      .maybeSingle();

    if (orderError || !order) {
      return { ok: false, error: "Order not found." };
    }

    let uploadedCount = 0;
    const failures: string[] = [];

    for (const file of files) {
      const path = buildOrderPhotoPath(order.tracking_code);
      try {
        await uploadOrderPhoto(db, path, Buffer.from(await file.arrayBuffer()));

        const { data: photo, error } = await db
          .from("order_photos")
          .insert({
            order_id: order.id,
            storage_path: path,
            caption: parsed.data.caption || null,
            is_visible_to_customer: parsed.data.is_visible_to_customer,
          })
          .select("id")
          .single();

        if (error || !photo) {
          await removeOrderPhoto(db, path).catch(() => undefined);
          failures.push(file.name);
          continue;
        }

        await writeAudit(db, session.email, {
          action: "UPLOAD_PHOTO",
          target_table: "order_photos",
          target_id: photo.id,
          summary: `Order ${order.tracking_code} photo added (${file.name})`,
        });

        uploadedCount += 1;
      } catch {
        await removeOrderPhoto(db, path).catch(() => undefined);
        failures.push(file.name);
      }
    }

    revalidateOrders(order.id);

    if (uploadedCount === 0) {
      return { ok: false, error: "Unable to upload the selected photo(s)." };
    }

    if (failures.length > 0) {
      return {
        ok: true,
        message: `Uploaded ${uploadedCount} watermarked photo(s). Failed: ${failures.join(", ")}.`,
      };
    }

    return {
      ok: true,
      message:
        uploadedCount === 1
          ? "1 watermarked photo uploaded."
          : `${uploadedCount} watermarked photos uploaded.`,
    };
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Unable to upload the photo.";
    return { ok: false, error: message };
  }
}

export async function deleteOrderPhotoAction(
  _prevState: OrderActionResult,
  formData: FormData
): Promise<OrderActionResult> {
  const session = await requireAdmin();
  const db = createServerClient();

  try {
    const parsed = OrderPhotoDeleteSchema.safeParse({
      photo_id: formString(formData.get("photo_id")),
    });

    if (!parsed.success) {
      return { ok: false, error: "Invalid photo." };
    }

    const { data: photo, error } = await db
      .from("order_photos")
      .select("id, order_id, storage_path")
      .eq("id", parsed.data.photo_id)
      .maybeSingle();

    if (error || !photo) {
      return { ok: false, error: "Photo not found." };
    }

    await removeOrderPhoto(db, photo.storage_path);

    const { error: deleteError } = await db
      .from("order_photos")
      .delete()
      .eq("id", photo.id);

    if (deleteError) {
      return { ok: false, error: "Unable to delete the photo record." };
    }

    const { data: order } = await db
      .from("orders")
      .select("tracking_code")
      .eq("id", photo.order_id)
      .maybeSingle();

    await writeAudit(db, session.email, {
      action: "DELETE_PHOTO",
      target_table: "order_photos",
      target_id: photo.id,
      summary: `Order ${order?.tracking_code ?? photo.order_id} photo removed`,
    });

    revalidateOrders(photo.order_id);
    return { ok: true };
  } catch {
    return { ok: false, error: "Unable to delete the photo." };
  }
}

export async function toggleOrderPhotoVisibilityAction(
  _prevState: OrderActionResult,
  formData: FormData
): Promise<OrderActionResult> {
  const session = await requireAdmin();
  const db = createServerClient();

  try {
    const parsed = OrderPhotoVisibilitySchema.safeParse({
      photo_id: formString(formData.get("photo_id")),
      is_visible_to_customer: parseBoolean(
        formData.get("is_visible_to_customer")
      ),
    });

    if (!parsed.success) {
      return { ok: false, error: "Invalid photo." };
    }

    const { data: photo, error } = await db
      .from("order_photos")
      .select("id, order_id")
      .eq("id", parsed.data.photo_id)
      .maybeSingle();

    if (error || !photo) {
      return { ok: false, error: "Photo not found." };
    }

    const { error: updateError } = await db
      .from("order_photos")
      .update({ is_visible_to_customer: parsed.data.is_visible_to_customer })
      .eq("id", photo.id);

    if (updateError) {
      return { ok: false, error: "Unable to update photo visibility." };
    }

    await writeAudit(db, session.email, {
      action: "UPDATE_PHOTO_VISIBILITY",
      target_table: "order_photos",
      target_id: photo.id,
      summary: `Photo visibility ${
        parsed.data.is_visible_to_customer ? "shown" : "hidden"
      }`,
    });

    revalidateOrders(photo.order_id);
    return { ok: true };
  } catch {
    return { ok: false, error: "Unable to update photo visibility." };
  }
}

export async function markAdvanceReceivedAction(
  _prevState: OrderActionResult,
  formData: FormData
): Promise<OrderActionResult> {
  const session = await requireAdmin();
  const db = createServerClient();

  try {
    const parsed = RecordPaymentSchema.safeParse({
      order_id: formString(formData.get("order_id")),
      payment_date: formString(formData.get("payment_date")) || todayInIST(),
      amount: parseNumber(formData.get("amount")),
      method: (formString(formData.get("method")) || "UPI").toUpperCase(),
      reference: formString(formData.get("reference")) || null,
      note: formString(formData.get("note")) || null,
    });

    if (!parsed.success) {
      return {
        ok: false,
        error: parsed.error.issues[0]?.message ?? "Enter valid payment details.",
      };
    }

    const d = parsed.data;
    const { data, error } = await db.rpc("admin_record_order_payment", {
      p_order_id: d.order_id,
      p_payment_date: d.payment_date,
      p_amount: d.amount,
      p_method: d.method,
      p_reference: d.reference ?? null,
      p_note: d.note ?? null,
      p_actor: session.email,
    });

    if (error || !data) {
      return {
        ok: false,
        error: error?.code === "P0001" ? error.message : "Unable to record the payment.",
      };
    }

    revalidateOrders(d.order_id);
    return { ok: true, id: String(data), message: "Payment recorded." };
  } catch {
    return { ok: false, error: "Unable to record the payment." };
  }
}

export async function deleteOrderPaymentAction(
  _prevState: OrderActionResult,
  formData: FormData
): Promise<OrderActionResult> {
  const session = await requireAdmin();
  const db = createServerClient();

  try {
    const parsed = DeletePaymentSchema.safeParse({
      payment_id: formString(formData.get("payment_id")),
    });

    if (!parsed.success) {
      return { ok: false, error: "Invalid payment entry." };
    }

    const { data: orderId, error } = await db.rpc("admin_delete_order_payment", {
      p_payment_id: parsed.data.payment_id,
      p_actor: session.email,
    });

    if (error || !orderId) {
      return { ok: false, error: "Unable to remove the payment entry." };
    }

    revalidateOrders(String(orderId));
    return { ok: true, message: "Payment entry removed." };
  } catch {
    return { ok: false, error: "Unable to remove the payment entry." };
  }
}

export async function toggleOrderArchiveAction(
  _prevState: OrderActionResult,
  formData: FormData
): Promise<OrderActionResult> {
  const session = await requireAdmin();
  const db = createServerClient();

  try {
    const parsed = OrderArchiveSchema.safeParse({
      order_id: formString(formData.get("order_id")),
      archived: parseBoolean(formData.get("archived")),
    });

    if (!parsed.success) {
      return { ok: false, error: "Invalid order." };
    }

    const { data: order, error } = await db
      .from("orders")
      .select("id, tracking_code")
      .eq("id", parsed.data.order_id)
      .maybeSingle();

    if (error || !order) {
      return { ok: false, error: "Order not found." };
    }

    const { error: updateError } = await db
      .from("orders")
      .update({ archived: parsed.data.archived })
      .eq("id", order.id);

    if (updateError) {
      return { ok: false, error: "Unable to update the archive state." };
    }

    await writeAudit(db, session.email, {
      action: parsed.data.archived ? "ARCHIVE" : "UNARCHIVE",
      target_table: "orders",
      target_id: order.id,
      summary: `Order ${order.tracking_code} ${
        parsed.data.archived ? "archived" : "restored"
      }`,
    });

    revalidateOrders(order.id);
    return { ok: true };
  } catch {
    return { ok: false, error: "Unable to update the archive state." };
  }
}
