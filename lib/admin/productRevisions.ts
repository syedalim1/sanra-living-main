import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import { writeAudit } from "@/lib/admin/audit";
import { refreshCatalogProduct } from "@/lib/admin/productWorkflow";

export interface ProductRevisionSummary {
  id: string;
  product_id: string;
  sku: string;
  actor_email: string;
  summary: string;
  created_at: string;
}

interface RevisionSnapshotPayload {
  product: Record<string, unknown>;
  variants: Array<Record<string, unknown>>;
  pricingPrivate: Array<Record<string, unknown>>;
}

function fallbackSectionKey(productId: string): string {
  return `product-rev-${productId}`;
}

export async function recordProductSnapshot(
  db: SupabaseClient,
  productId: string,
  actorEmail: string,
  summary: string
): Promise<void> {
  try {
    const [prodRes, varRes] = await Promise.all([
      db
        .from("products")
        .select(
          "id, sku, name, category, product_type, short_description, warranty_text, base_length_ft, base_width_ft, base_height_ft, frame_material, available_frame_materials, material_tags, allowed_top_categories, is_active, sort_order"
        )
        .eq("id", productId)
        .maybeSingle(),
      db
        .from("product_variants")
        .select("id, variant_code, availability, lead_time_days, status, is_active")
        .eq("product_id", productId),
    ]);

    if (prodRes.error || !prodRes.data) return;

    const variantIds = (varRes.data ?? []).map((v) => v.id as string);
    const vpRes =
      variantIds.length > 0
        ? await db
            .from("variant_pricing_private")
            .select(
              "variant_id, manufacturing_cost, pricing_profile_id, price_override_ex_gst, min_selling_price"
            )
            .in("variant_id", variantIds)
        : { data: [] as Array<Record<string, unknown>> };

    const snapshot: RevisionSnapshotPayload = {
      product: prodRes.data as Record<string, unknown>,
      variants: (varRes.data ?? []) as Array<Record<string, unknown>>,
      pricingPrivate: (vpRes.data ?? []) as Array<Record<string, unknown>>,
    };

    const sku = String(prodRes.data.sku ?? "");
    const { error: insertErr } = await db.from("product_revisions").insert({
      product_id: productId,
      sku,
      actor_email: actorEmail,
      summary,
      snapshot_json: snapshot,
    });

    if (!insertErr) return;

    // Graceful fallback when product_revisions table has not been migrated yet:
    const sectionKey = fallbackSectionKey(productId);
    const existing = await db
      .from("cms_sections")
      .select("published_json")
      .eq("section_key", sectionKey)
      .maybeSingle();

    const prevList = Array.isArray((existing.data?.published_json as { revisions?: unknown } | null)?.revisions)
      ? ((existing.data?.published_json as { revisions: Array<Record<string, unknown>> }).revisions)
      : [];

    const entry = {
      id: crypto.randomUUID(),
      product_id: productId,
      sku,
      actor_email: actorEmail,
      summary,
      snapshot_json: snapshot,
      created_at: new Date().toISOString(),
    };

    const updatedList = [entry, ...prevList].slice(0, 10);
    await db.from("cms_sections").upsert(
      {
        section_key: sectionKey,
        published_json: { revisions: updatedList },
        updated_at: new Date().toISOString(),
      },
      { onConflict: "section_key" }
    );
  } catch {
    // Non-fatal: history snapshots must never block primary admin saves.
  }
}

export async function listProductRevisions(
  db: SupabaseClient,
  productId: string
): Promise<ProductRevisionSummary[]> {
  try {
    const { data, error } = await db
      .from("product_revisions")
      .select("id, product_id, sku, actor_email, summary, created_at")
      .eq("product_id", productId)
      .order("created_at", { ascending: false })
      .limit(12);

    if (!error && Array.isArray(data)) {
      return data as ProductRevisionSummary[];
    }
  } catch {
    // Fall back cleanly
  }

  try {
    const { data } = await db
      .from("cms_sections")
      .select("published_json")
      .eq("section_key", fallbackSectionKey(productId))
      .maybeSingle();

    const list = (data?.published_json as { revisions?: unknown } | null)?.revisions;
    if (!Array.isArray(list)) return [];
    return list.map((r) => {
      const obj = r as Record<string, unknown>;
      return {
        id: String(obj.id ?? ""),
        product_id: String(obj.product_id ?? productId),
        sku: String(obj.sku ?? ""),
        actor_email: String(obj.actor_email ?? ""),
        summary: String(obj.summary ?? "Saved snapshot"),
        created_at: String(obj.created_at ?? ""),
      };
    });
  } catch {
    return [];
  }
}

export async function restoreProductRevisionSnapshot(
  db: SupabaseClient,
  productId: string,
  revisionId: string,
  actorEmail: string
): Promise<{ ok: boolean; error?: string; message?: string }> {
  let snapshot: RevisionSnapshotPayload | null = null;
  let restoredLabel = revisionId;

  try {
    const { data, error } = await db
      .from("product_revisions")
      .select("snapshot_json, created_at")
      .eq("id", revisionId)
      .eq("product_id", productId)
      .maybeSingle();

    if (!error && data?.snapshot_json) {
      snapshot = data.snapshot_json as RevisionSnapshotPayload;
      restoredLabel = String(data.created_at).slice(0, 16);
    }
  } catch {
    // Fallback below
  }

  if (!snapshot) {
    const { data } = await db
      .from("cms_sections")
      .select("published_json")
      .eq("section_key", fallbackSectionKey(productId))
      .maybeSingle();
    const list = (data?.published_json as { revisions?: Array<Record<string, unknown>> } | null)
      ?.revisions;
    const hit = Array.isArray(list) ? list.find((r) => String(r.id) === revisionId) : null;
    if (hit?.snapshot_json) {
      snapshot = hit.snapshot_json as RevisionSnapshotPayload;
      restoredLabel = String(hit.created_at ?? "").slice(0, 16);
    }
  }

  if (!snapshot || !snapshot.product) {
    return { ok: false, error: "Snapshot revision not found." };
  }

  await recordProductSnapshot(db, productId, actorEmail, `Auto backup before restore (${restoredLabel})`);

  const p = snapshot.product;
  const { error: prodErr } = await db
    .from("products")
    .update({
      name: p.name,
      category: p.category,
      short_description: p.short_description,
      warranty_text: p.warranty_text,
      base_length_ft: p.base_length_ft,
      base_width_ft: p.base_width_ft,
      base_height_ft: p.base_height_ft,
      frame_material: p.frame_material,
      available_frame_materials: p.available_frame_materials,
      material_tags: p.material_tags,
      allowed_top_categories: p.allowed_top_categories,
      is_active: p.is_active,
      sort_order: p.sort_order,
    })
    .eq("id", productId);

  if (prodErr) {
    return { ok: false, error: `Unable to restore product: ${prodErr.message}` };
  }

  for (const v of snapshot.variants ?? []) {
    if (!v.id) continue;
    await db
      .from("product_variants")
      .update({
        availability: v.availability,
        lead_time_days: v.lead_time_days,
        status: v.status,
        is_active: v.is_active,
      })
      .eq("id", String(v.id))
      .eq("product_id", productId);
  }

  for (const vp of snapshot.pricingPrivate ?? []) {
    if (!vp.variant_id) continue;
    await db
      .from("variant_pricing_private")
      .update({
        manufacturing_cost: vp.manufacturing_cost,
        pricing_profile_id: vp.pricing_profile_id,
        price_override_ex_gst: vp.price_override_ex_gst,
        min_selling_price: vp.min_selling_price,
        updated_by: actorEmail,
      })
      .eq("variant_id", String(vp.variant_id));
  }

  await writeAudit(db, actorEmail, {
    action: "RESTORE_PRODUCT_REVISION",
    target_table: "products",
    target_id: productId,
    summary: `Restored product snapshot from ${restoredLabel}`,
  });

  refreshCatalogProduct(productId);
  return { ok: true, message: `Restored snapshot from ${restoredLabel}.` };
}
