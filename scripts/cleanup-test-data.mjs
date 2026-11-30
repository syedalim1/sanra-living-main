/**
 * Safe cleanup utility for SANRA LIVING sample products, test quotations, orders, and payments.
 *
 * SAFETY:
 * - Defaults strictly to DRY-RUN (read-only inspection).
 * - Never deletes anything without explicit:
 *     1) --execute
 *     2) --confirm=DELETE_APPROVED_RECORDS
 *     3) Explicit allowlist flags (--products=..., --quotes=..., --orders=..., --projects=...)
 *
 * Usage:
 *   node scripts/cleanup-test-data.mjs
 *   node scripts/cleanup-test-data.mjs --execute --confirm=DELETE_APPROVED_RECORDS --orders=SLO-EF64FF8F --quotes=SLQ-20261128-EC2K,SLQ-20261128-1X50 --products=IMS-001
 */

import fs from "node:fs";
import path from "node:path";
import { createClient } from "@supabase/supabase-js";

function loadEnv() {
  const envPath = path.join(process.cwd(), ".env");
  const env = { ...process.env };
  if (fs.existsSync(envPath)) {
    for (const line of fs.readFileSync(envPath, "utf8").split(/\r?\n/)) {
      const match = line.match(/^([A-Z0-9_]+)=(.*)$/);
      if (match) {
        env[match[1]] = match[2].replace(/^"|"$/g, "");
      }
    }
  }
  return env;
}

function parseArgList(args, prefix) {
  const found = args.find((arg) => arg.startsWith(prefix));
  if (!found) return [];
  return found
    .slice(prefix.length)
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
}

function mediaKeyFromPath(urlOrPath) {
  if (!urlOrPath || typeof urlOrPath !== "string") return null;
  if (urlOrPath.startsWith("/api/media/")) return urlOrPath.slice("/api/media/".length);
  return null;
}

async function main() {
  const args = process.argv.slice(2);
  const execute = args.includes("--execute");
  const confirmed = args.includes("--confirm=DELETE_APPROVED_RECORDS");
  const targetSkus = parseArgList(args, "--products=").map((s) => s.toUpperCase());
  const targetQuotes = parseArgList(args, "--quotes=").map((s) => s.toUpperCase());
  const targetOrders = parseArgList(args, "--orders=").map((s) => s.toUpperCase());
  const targetProjects = parseArgList(args, "--projects=");

  const env = loadEnv();
  if (!env.NEXT_PUBLIC_SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY) {
    console.error("Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY.");
    process.exit(1);
  }

  const db = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
    auth: { persistSession: false },
  });

  const [productsRes, quotesRes, ordersRes, projectsRes] = await Promise.all([
    db.from("products").select("id, sku, name, is_active, main_image_url, hover_blueprint_img, top_category_images, gallery_images, created_at").order("created_at"),
    db.from("quotes").select("id, reference, status, customer_name, total_amount, converted_order_id, created_at").order("created_at"),
    db.from("orders").select("id, tracking_code, current_stage, total_amount, advance_paid, balance_due, quote_id, created_at").order("created_at"),
    db.from("supply_projects").select("id, title, published, photo_urls, created_at").order("created_at"),
  ]);

  if (productsRes.error || quotesRes.error || ordersRes.error || projectsRes.error) {
    console.error("Failed to inspect database records.");
    process.exit(1);
  }

  const products = productsRes.data ?? [];
  const quotes = quotesRes.data ?? [];
  const orders = ordersRes.data ?? [];
  const projects = projectsRes.data ?? [];

  console.log("=== SANRA LIVING TEST DATA INVENTORY (READ-ONLY) ===");
  console.log(`Products (${products.length}):`);
  for (const p of products) {
    console.log(`  - ${p.sku} | ${p.name} | active=${p.is_active} | id=${p.id}`);
  }
  console.log(`Quotes (${quotes.length}):`);
  for (const q of quotes) {
    console.log(`  - ${q.reference} | status=${q.status} | total=${q.total_amount} | order=${q.converted_order_id ?? "none"} | id=${q.id}`);
  }
  console.log(`Orders (${orders.length}):`);
  for (const o of orders) {
    console.log(`  - ${o.tracking_code} | stage=${o.current_stage} | total=${o.total_amount} paid=${o.advance_paid} bal=${o.balance_due} | id=${o.id}`);
  }
  console.log(`Supply Projects (${projects.length}):`);
  for (const pr of projects) {
    console.log(`  - ${pr.title} | published=${pr.published} | id=${pr.id}`);
  }

  if (!execute) {
    console.log("\nDRY-RUN COMPLETE. Zero rows or storage objects were modified.");
    console.log("To delete approved targets, pass --execute --confirm=DELETE_APPROVED_RECORDS and explicit target lists.");
    return;
  }

  if (!confirmed) {
    console.error("Aborted: missing --confirm=DELETE_APPROVED_RECORDS.");
    process.exit(1);
  }

  if (
    targetSkus.length === 0 &&
    targetQuotes.length === 0 &&
    targetOrders.length === 0 &&
    targetProjects.length === 0
  ) {
    console.error("Aborted: specify at least one explicit target list (--products=..., --quotes=..., --orders=..., --projects=...).");
    process.exit(1);
  }

  // 1. Delete approved orders (payments -> photos + storage -> stage events -> tracking_attempts -> order)
  for (const code of targetOrders) {
    const order = orders.find((o) => o.tracking_code.toUpperCase() === code);
    if (!order) {
      console.log(`Order ${code} not found, skipping.`);
      continue;
    }

    const { data: photos } = await db
      .from("order_photos")
      .select("id, storage_path")
      .eq("order_id", order.id);

    const photoPaths = (photos ?? []).map((p) => p.storage_path).filter(Boolean);
    if (photoPaths.length > 0) {
      await db.storage.from("order-photos").remove(photoPaths);
      await db.storage.from("sanra-image-originals").remove(photoPaths.map((p) => `order/${p}`));
    }

    await db.from("order_payments").delete().eq("order_id", order.id);
    await db.from("order_photos").delete().eq("order_id", order.id);
    await db.from("order_stage_events").delete().eq("order_id", order.id);
    await db.from("tracking_attempts").delete().eq("tracking_code", order.tracking_code);
    await db.from("quotes").update({ converted_order_id: null }).eq("converted_order_id", order.id);
    const { error } = await db.from("orders").delete().eq("id", order.id);
    if (error) throw new Error(`Failed deleting order ${code}: ${error.message}`);
    console.log(`Deleted order ${code} (${order.id}) and ${photoPaths.length} photo(s).`);
  }

  // 2. Delete approved quotes (quote_item_costs -> quote_items -> quotes)
  for (const ref of targetQuotes) {
    const quote = quotes.find((q) => q.reference.toUpperCase() === ref);
    if (!quote) {
      console.log(`Quote ${ref} not found, skipping.`);
      continue;
    }

    const { data: qItems } = await db.from("quote_items").select("id").eq("quote_id", quote.id);
    const itemIds = (qItems ?? []).map((i) => i.id);
    if (itemIds.length > 0) {
      await db.from("quote_item_costs").delete().in("quote_item_id", itemIds);
      await db.from("quote_items").delete().in("id", itemIds);
    }
    await db.from("leads").update({ quote_id: null }).eq("quote_id", quote.id);
    const { error } = await db.from("quotes").delete().eq("id", quote.id);
    if (error) throw new Error(`Failed deleting quote ${ref}: ${error.message}`);
    console.log(`Deleted quote ${ref} (${quote.id}).`);
  }

  // 3. Delete approved sample products (and cascading variants + managed media)
  for (const sku of targetSkus) {
    const product = products.find((p) => p.sku.toUpperCase() === sku);
    if (!product) {
      console.log(`Product ${sku} not found, skipping.`);
      continue;
    }

    const urls = [
      product.main_image_url,
      product.hover_blueprint_img,
      ...(Array.isArray(product.gallery_images) ? product.gallery_images : []),
      ...(product.top_category_images && typeof product.top_category_images === "object"
        ? Object.values(product.top_category_images)
        : []),
    ];
    const keys = [...new Set(urls.map(mediaKeyFromPath).filter(Boolean))];
    if (keys.length > 0) {
      await db.storage.from("sanra-image-derivatives").remove(keys.flatMap((k) => [k, `mobile/${k}`]));
      await db.storage.from("sanra-image-originals").remove(keys);
    }

    const { error } = await db.from("products").delete().eq("id", product.id);
    if (error) throw new Error(`Failed deleting product ${sku}: ${error.message}`);
    console.log(`Deleted product ${sku} (${product.id}) and ${keys.length} media key(s).`);
  }

  // 4. Delete approved sample supply projects
  for (const id of targetProjects) {
    const project = projects.find((p) => p.id === id);
    if (!project) {
      console.log(`Project ${id} not found, skipping.`);
      continue;
    }
    const keys = [...new Set((project.photo_urls ?? []).map(mediaKeyFromPath).filter(Boolean))];
    if (keys.length > 0) {
      await db.storage.from("sanra-image-derivatives").remove(keys.flatMap((k) => [k, `mobile/${k}`]));
      await db.storage.from("sanra-image-originals").remove(keys);
    }
    const { error } = await db.from("supply_projects").delete().eq("id", project.id);
    if (error) throw new Error(`Failed deleting project ${id}: ${error.message}`);
    console.log(`Deleted supply project ${project.title} (${id}).`);
  }

  await db.from("admin_audit_log").insert({
    actor_email: "cleanup-script",
    action: "CLEANUP_TEST_DATA",
    target_table: "multiple",
    target_id: "approved-batch",
    summary: `Cleaned orders=[${targetOrders.join(",")}] quotes=[${targetQuotes.join(",")}] products=[${targetSkus.join(",")}] projects=[${targetProjects.join(",")}]`,
  });
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
