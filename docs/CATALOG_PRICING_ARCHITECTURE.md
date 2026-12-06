# SANRA LIVING — Catalog & Pricing Architecture

## 1. Public Catalog Service (`lib/catalog/publicCatalogService.ts`)

All public storefront surfaces (`/products`, `/collections/[slug]`, `/industries/[slug]`, homepage `FeaturedRange`, `/api/catalog`, and `/products/[sku]` metadata/extras) share one server-cached service:

- **`getPublicCatalogSnapshot()` / `getPublicCatalogProducts()`**:
  - Backed by `unstable_cache` (`revalidate: 60`, tag `sanra-public-catalog`) and `React.cache` per-request deduplication.
  - Combines active core-category products with `getCachedFromPrices()`, active published `product_variants` summary (available materials, builds, surfaces), and `bulk_rules` MOQ.
  - Emits a deterministic `revision` token (`rev-<timestamp>-<count>`) stored in the cache entry so clients automatically invalidate stale `sessionStorage` entries whenever admin updates invalidate the server cache.
- **`getCachedPublicVariantsForProduct(productId)`**: Cached public-safe variants (`product_variants` + `build_categories` + `surface_options`, never querying private tables).
- **`getCachedDefaultVariantPrices(productId, variantIds, quantity, productType)`**: Precomputes selling prices for all published variants of a SKU at its default quantity (MOQ or 1) during SSR/ISR.
- **`getCachedBatchVariantPrices(variantIds, quantity)`**: Server-cached batch evaluator backing `POST /api/price`.
- **`getCachedProductRecordBySku(upperSku)` & `getCachedProductPageExtras(...)`**: Deduplicated metadata + page render queries for `/products/[sku]`.
- **`getCachedB2BCatalogData()` & `getCachedPublicSets()` & `getCachedPublishedProjectsPreview()`**: Eliminates dynamic DB waterfalls on `/b2b`, `/sets`, `/`, and `/industries/[slug]`.

## 2. Instant Client Filtering (`components/CatalogExplorer.tsx` + `lib/catalog/filterCatalog.ts`)

- `ProductsPage` SSR-renders the initial filtered view and passes the lightweight public `CatalogProduct[]` list + `revision` to `CatalogExplorer`.
- `filterAndSortCatalog` runs identically on SSR and client:
  - Filters `q`, `category`, `use`, `material` (`SS`/`MS`), `top`, `surface`, `budget`, and sorts `recommended`, `price-asc`, `price-desc`.
  - Updates URL query string via `window.history.pushState` and listens to `popstate` so deep links and browser back/forward work with zero server reloads.
- `ProductCard` (`React.memo`) accepts `preferredMaterial` so toggling the SS/MS filter updates card photos and `/products/[sku]?material=...` links immediately without remounting `WatermarkedImage`.

## 3. Instant Public Selling Prices (`lib/client/catalogCache.ts` + Configurators)

- **Normalized Cache Keys**:
  - Variant prices: `${revision}:${variantId}:${quantity}:INR` (where `variantId` encodes material, build category, surface, and size).
  - Configurator / Set payloads: `${revision}:${namespace}:${stableStringify(payload)}:INR` with sorted object keys and sorted `addons` arrays.
- **Zero-Waterfall Flow in `VariantConfigurator.tsx`**:
  - Seeded at mount from SSR `initialPrices` at `defaultQty`.
  - Reads `buildPrices[\`${variantId}:${quantity}\`]` and `getCachedVariantPrices(...)` synchronously during render (preventing stale cross-quantity or cross-material price flashes).
  - When a new quantity is uncached, sends a single batched `POST /api/price` (`{ variant_ids, quantity }`) including up to 6 sibling-material variants for bounded prefetching.
- **Synchronous Cache Reads in `TableConfigurator.tsx`, `TypeConfigurator.tsx`, `SetConfigurator.tsx`**:
  - Read `getCachedConfigPrice` during render and skip network calls on cache hits; debounce and deduplicate in-flight requests (`inFlightRequests` map) with `AbortController`.

## 4. Security & Private Pricing Boundary

- Public endpoints (`/api/catalog`, `/api/price`, `/api/set-price`) and public pages never query or return `manufacturing_cost`, `cost_per_unit`, `base_pipe_weight_18g_kg`, `labor_cost`, `retail_margin_pct`, `b2b_margin_pct`, `min_selling_price`, or `internal_notes`.
- All quotation PDFs, WhatsApp links, and lead/order conversions remain server-verified via `calculateVariantPrice`, `calculateConfigPrice`, and `calculateSetPrice`.
- Shared rate limiting (`30 req/min` per IP on `/api/price` and `/api/set-price`) is preserved.

## 5. Automatic Cache Invalidation

`invalidatePricingCaches()` (`lib/pricing/costImport.ts`) expires:
- `sanra-from-prices`
- `sanra-public-catalog`
- `sanra-variant-prices`
- `sanra-public-sets`
- `sanra-public-projects`
- `sanra-sitemap`

Triggered across all admin mutation paths:
- `app/admin/(dashboard)/products/actions.ts`
- `app/admin/(dashboard)/products/[id]/variant-actions.ts` (`refreshCatalogProduct`)
- `app/admin/(dashboard)/products/bulk/actions.ts`
- `app/admin/(dashboard)/options/actions.ts`
- `app/admin/(dashboard)/sets/actions.ts`
- `app/admin/(dashboard)/rates/actions.ts`
- `app/admin/(dashboard)/pricing-rules/actions.ts`
- `app/admin/(dashboard)/cost-import/actions.ts`
- `app/admin/(dashboard)/projects/actions.ts`
- `lib/admin/productWorkflow.ts`

## 6. Database Optimization & Indexes

- Fixed `lib/pricing/fromPrice.ts` `.from("pricing_tier_rules")` -> `.from("pricing_tiers")`.
- Added additive, non-redundant partial index migration `supabase/migrations/20261206120000_catalog_pricing_indexes.sql`:
  - `idx_pricing_tiers_active_scope ON public.pricing_tiers (is_active, scope, priority) WHERE is_active = true`
  - Verified existing indexes (`product_set_items_product_idx`, `product_option_availability_product_idx`, `product_visual_variants_material_photo_idx`) already cover `product_id` lookups and avoided creating duplicates.
- **Migration & Rollback SQL**:
  - Apply (safe, additive): `CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_pricing_tiers_active_scope ON public.pricing_tiers (is_active, scope, priority) WHERE is_active = true;` (or run the migration file via `supabase db push` during low traffic; `pricing_tiers` currently has 0 rows so lock duration is negligible).
  - Rollback: `DROP INDEX IF EXISTS public.idx_pricing_tiers_active_scope;`
- Batched variant price evaluation in `calculateBatchVariantPrices` (`2` parallel DB rounds instead of `4 * N` N+1 queries).
