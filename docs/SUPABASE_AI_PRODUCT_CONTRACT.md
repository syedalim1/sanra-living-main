# SANRA LIVING — Supabase & External AI Product Contract

This contract defines the safe, backward-compatible rules for creating or updating products, variants, and pricing directly in Supabase (e.g., via ChatGPT + Supabase workflows) so changes appear automatically in **SANRA Business Console V2** and remain consistent with the storefront.

## 1. Core Principles (Non-Negotiable)

- **Supabase is the single source of truth.** Never maintain duplicate product tables or hardcode product arrays in code.
- **Draft by default.** Insert newly created products with `is_active = false` and new variants with `status = 'DRAFT'` until the owner uploads/verifies photos and publishes in `/admin/products/[id]`.
- **Never fabricate specs or claims.** Do not invent dimensions, steel grade, pipe thickness, weight capacity, waterproof claims, manufacturing cost, or warranty terms not explicitly provided by the owner.
- **Never delete products, variants, images, or pricing rows.** Use `is_active = false` / `status = 'DRAFT'` instead.
- **Never overwrite `manufacturing_cost` when changing selling prices.**

## 2. Authoritative Tables

| Table | Purpose | Public or Private |
| --- | --- | --- |
| `products` | Design-level record (one row per unique furniture design) | Public (active rows) |
| `product_variants` | Exact orderable SKU (`product_id + frame_material + build_category_id + surface_option_id + size_code`) | Public (`is_active = true AND status = 'PUBLISHED'`) |
| `variant_pricing_private` | Manufacturing cost, `pricing_profile_id`, `price_override_ex_gst`, `min_selling_price` | **Admin / Server-only (RLS protected)** |
| `pricing_profiles` | Auto-costing markup/margin & rounding profiles (`MS_CHAIR`, `SS_CHAIR`, `MS_TABLE`, `SS_TABLE`, `DINING_SET`) | Private |
| `pricing_tiers` | Optional quantity tier overrides | Private / Evaluated server-side |
| `bulk_rules` | Category-level MOQ & surcharge rules | Configured in `/admin/pricing-rules` |
| `surface_options` | Seat / tabletop materials (`PARTICLE_BOARD`, `RUBBERWOOD`, `PLYWOOD`, `GRANITE`, `FRAME_ONLY`, `METAL_SEAT`, `CUSHION_UPHOLSTERY`) | Public reference |
| `build_categories` | Frame build levels (`ECONOMY`, `STANDARD`, `HEAVY_DUTY` per `MS`/`SS`) | Public reference |
| `product_seo` | Optional SEO metadata overrides (never overrides visible H1 `products.name`) | Public |
| `product_revisions` | Immutable snapshot history used by Undo/Restore | Admin-only |

## 3. Creating a New Product (Safe Sequence)

1. Check for existing designs first by normalized name & SKU (avoid duplicates for MS/SS versions of the same design).
2. Insert into `products`:
   - `sku`: unique, uppercase convention (`SANRA-CHAIR-XXX`, `SANRA-ST-XXX`, `SANRA-TABLE-XXX`, `SANRA-BENCH-XXX`, `SANRA-SET-XXX`).
   - `name`: clean short customer-facing title (e.g. `X-Frame Dining Table`) — no keyword stuffing or concatenated materials/sizes.
   - `category`: must match an active catalog category.
   - `product_type`: `CHAIR`, `STOOL`, `BENCH_DESK`, `TABLE`, `CHAIR_TABLE_SET`, or `CUSTOM`.
   - `available_frame_materials`: array subset of `['MS', 'SS']` matching actual variants.
   - `ms_main_image_url` / `ss_main_image_url`: `null` until owner uploads verified photo(s) via Admin.
   - `is_active`: `false` (Draft until owner approves & publishes).
3. Insert only explicitly requested configurations into `product_variants`:
   - `variant_code`: unique code incorporating SKU + frame + build + surface + size.
   - `frame_material`: `'MS'` or `'SS'`.
   - `build_category_id`: valid active UUID from `build_categories` matching `frame_material`.
   - `surface_option_id`: valid UUID from `surface_options` (or `null` only when truly surface-less).
   - `size_code` / `size_label`: e.g. `'STANDARD'` / `'Standard'`, `'2x2'` / `'2 × 2 ft'`, `'3x2'` / `'3 × 2 ft'`, `'4x3'` / `'4 × 3 ft'`.
   - `availability`: `'MADE_TO_ORDER'`, `'IN_STOCK'`, `'QUOTE_ONLY'`, or `'UNAVAILABLE'`.
   - `status`: `'DRAFT'` (publish only after photo & price review).
   - `is_active`: `true`.
4. Upsert pricing into `variant_pricing_private` (`onConflict: 'variant_id'`):
   - **Manual selling price (ex. GST):** set `price_override_ex_gst = <positive number>`, `cost_source = 'ADMIN_MANUAL'`. Do not invent `manufacturing_cost`.
   - **Auto from cost:** set `manufacturing_cost = <verified cost>` + `pricing_profile_id = <uuid>` and leave `price_override_ex_gst = null`.
   - **Never insert `price_override_ex_gst = 0`** as a selling price — use `availability = 'QUOTE_ONLY'` if price is TBD.
5. Record a snapshot row in `product_revisions` when updating existing products so the owner can restore from `/admin/products/[id]#revisions`.

## 4. Storage & Image Rules

- Verified product images live in the configured Supabase Storage bucket under SKU-scoped paths uploaded through the admin pipeline.
- Never put an MS photo into `ss_main_image_url` or vice versa.
- Never delete an existing image until a replacement upload succeeds and references are updated.

## 5. Cache & Synchronization Behavior

- Admin Server Pages use `await connection()` (`export const instant = false`), so external Supabase inserts/updates appear on the very next page load or refresh — **no rebuild or manual sync required**.
- Storefront catalog/PDP pages cache via `unstable_cache` / ISR; saving or publishing inside Admin triggers `revalidatePath()` and cache tag invalidation automatically.
- External updates never overwrite unsaved edits in an open Admin editor tab.
