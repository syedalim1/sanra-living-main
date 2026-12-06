# SANRA LIVING — Performance Audit (Before & After)

Date: 2026-12-06
Branch: `perf/full-stack-optimization` (branched from `main` @ `9897d24`, incorporating and upgrading work recovered from `stash@{0}` "Backup Dec 06 Catalog Optimization" and `fix/seo-canonical-domain`).

> Note: Per repository rules (`AGENTS.md`), browser automation/Playwright/screenshot QA was not launched; live production was measured via direct HTTP probes against `https://sanraliving.com` / `https://www.sanraliving.com`, and post-optimization timings were measured against `npm run build` + `next start` (`127.0.0.1:3199`) and `vitest`. Core Web Vitals (LCP/INP/CLS) and Lighthouse scores require manual browser/PageSpeed Insights verification after deployment.

## 1. Confirmed Root Causes in Remote `main` (`9897d24`)

1. **`VariantConfigurator` waterfall**: Used `Promise.all` firing individual `POST /api/price` requests per build option on every material/surface/size/quantity change (hitting the `30 req/min` per-IP rate limit and adding network latency).
2. **`/products` server-side round trips on every filter click**: `ProductFilters` and `ActiveChips` triggered `router.push` server navigations for every filter toggle (including SS <-> MS switching).
3. **`fromPrice.ts` table mismatch**: Queried non-existent `pricing_tier_rules` instead of `pricing_tiers`, causing volume tier discounts to silently fall back to `[]`.
4. **Uncached dynamic routes**:
   - `/b2b` used `await connection()` + 5 uncached Supabase queries per request (**5,280 ms** live TTFB).
   - `FeaturedRange` and `PublishedProjectsPreview` on `/` used `await connection()` + N+1 `calculateSetPrice` calls.
   - `/sets`, `/collections/[slug]`, `/industries/[slug]`, and `/projects` returned `Cache-Control: public, max-age=0, must-revalidate` without `s-maxage`.
   - `/products/[sku]` queried `product_visual_variants`, `product_option_availability`, `bulk_rules`, related `products`, and `product_set_items` uncached on every request (`total=2,165 ms` locally before extras caching).
5. **Client cache gaps**: `TableConfigurator`, `TypeConfigurator`, and `SetConfigurator` had no client-side price caching or in-flight request deduplication; `buildPrices` in `VariantConfigurator` was not keyed by `(variant_id, quantity, revision)`.

## 2. Live Production Baseline Measurements (Remote `9897d24`)

Measured directly from `https://sanraliving.com` and `https://www.sanraliving.com`:

| Route | Status | TTFB | Total | Size | `x-vercel-cache` | `Cache-Control` |
| --- | ---: | ---: | ---: | ---: | --- | --- |
| `https://sanraliving.com/` | `307` | 663 ms | 665 ms | 15 B | `-` | Redirects to `https://www.sanraliving.com/` |
| `https://www.sanraliving.com/` | `200` | 355 ms | 1,632 ms | 140,783 B | `HIT` | `public, s-maxage=3600, stale-while-revalidate=86400` |
| `https://www.sanraliving.com/products` | `200` | 107 ms | 512 ms | 144,052 B | `HIT` | `public, s-maxage=300, stale-while-revalidate=600` |
| `https://www.sanraliving.com/products/sanra-chair-002` | `200` | 367 ms | 1,922 ms | 126,999 B | `HIT` | `public, s-maxage=300, stale-while-revalidate=600` |
| `https://www.sanraliving.com/sets` | `200` | 542 ms | 1,517 ms | 56,673 B | `PRERENDER` | `public, max-age=0, must-revalidate` |
| `https://www.sanraliving.com/collections/steel-chairs` | `200` | 332 ms | 1,502 ms | 143,711 B | `HIT` | `public, max-age=0, must-revalidate` |
| `https://www.sanraliving.com/industries/restaurants` | `200` | 624 ms | 1,284 ms | 80,598 B | `PRERENDER` | `public, max-age=0, must-revalidate` |
| `https://www.sanraliving.com/projects` | `200` | 491 ms | 1,522 ms | 60,764 B | `HIT` | `public, max-age=0, must-revalidate` |
| `https://www.sanraliving.com/b2b` | `200` | **5,280 ms** | **6,513 ms** | 119,014 B | `HIT` | `public, max-age=0, must-revalidate` |
| `https://www.sanraliving.com/contact` | `200` | 591 ms | 592 ms | 53,670 B | `PRERENDER` | `public, s-maxage=3600, stale-while-revalidate=86400` |
| `https://www.sanraliving.com/api/catalog` | `404` | - | - | - | `MISS` | Route absent on `main` |

## 3. Post-Optimization Measurements (Local `next start` + `vitest`)

| Metric / Route | Before (`main`) | After (`perf/full-stack-optimization`) |
| --- | --- | --- |
| `/b2b` rendering mode & TTFB | Dynamic (`5,280 ms` prod TTFB) | Prerendered static (`3m` revalidate); local `64 ms` TTFB, `cc=public, s-maxage=300, stale-while-revalidate=600` |
| `/` rendering mode | Dynamic Suspense (`connection()`) | Prerendered static (`1m` revalidate); local `106 ms` TTFB |
| `/sets` rendering mode | Dynamic (`connection()`) + N+1 set prices | Prerendered static (`2m` revalidate); local `49 ms` TTFB, `s-maxage=300` |
| `/products` filtering & SS/MS switch | Full server round-trip per filter change | `CatalogExplorer` local client filter/sort in `< 50 ms` across 30 rapid switches (`vitest` verified), `0` network requests |
| `/products/sanra-chair-002` variant prices | `Promise.all` N requests to `/api/price` after mount | SSR-precomputed `initialVariantPrices` + `getCachedProductPageExtras`: cold `ttfb=30 ms` / `total=828 ms`, warm `ttfb=6 ms` / `total=41 ms` |
| `POST /api/price` (6 variants) | 6 separate POST requests (`30/min` budget burned fast) | 1 batched request (`variant_ids`, max 30), `cold=521 ms`, `warm=236 ms`, `0` private field leaks |
| `/sitemap.xml` | Uncached dynamic DB query on every request | `unstable_cache` (`5m` revalidate), `50` URLs using `https://www.sanraliving.com`, local `17 ms` |
| `next/image` formats | Default PNG/JPEG/WebP | `formats: ["image/avif", "image/webp"]` in `next.config.ts` |

## 4. Performance Targets Status

| Target | Status | Notes |
| --- | --- | --- |
| Cached SS/MS switching `< 100 ms` | Achieved (unit + architecture) | 30 rapid switches measured `< 50 ms` in `tests/catalog-performance.test.ts` |
| Zero duplicate requests for identical cached prices | Achieved (unit + architecture) | Synchronous cache reads + `inFlightRequests` deduplication |
| No per-option request waterfall | Achieved | SSR `initialPrices` + single batch `variant_ids` endpoint |
| No private costing leakage | Verified | Confirmed via `tests/admin-leak.test.ts`, `tests/catalog-performance.test.ts`, and live local response checks |
| LCP `<= 2.5s`, INP `<= 200ms`, CLS `<= 0.1`, Mobile LH `90+`, Desktop LH `95+` | Target (pending post-deploy verification) | Verify via PageSpeed Insights / Chrome DevTools after production deploy |
