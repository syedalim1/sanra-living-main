# SANRA LIVING — Production Deployment Checklist

## 1. Pre-Deploy Code & Verification Status (Verified Locally)

- [x] `npm run typecheck` (`tsc --noEmit`): 0 errors
- [x] `npm run lint` (`eslint`): **0 errors, 0 warnings**
- [x] `npm test` (`vitest run`): 29 unit test files passed (142 tests passed)
- [x] Live-HTTP security suites (`tests/admin-http.test.ts` + `tests/track-http.test.ts`) against local `next start`: **2 test files passed (5/5 tests passed)**
- [x] `npm run build` (`next build` Next.js 16.4.6 Turbopack): Passed cleanly, 65 static/PPR routes generated
- [x] Local `next start` verification on `127.0.0.1:3199`:
  - `/`, `/products`, `/products?material=SS`, `/products/sanra-chair-002`, `/collections/steel-chairs`, `/industries/restaurants`, `/b2b`, `/sets`, `/sitemap.xml`, `/robots.txt`, `/llms.txt`, `/api/catalog` all returned `200`
  - `POST /api/price` batch (`6` variants) returned `200` with `0` private field leaks
  - `/sitemap.xml` emitted `50` URLs using `https://www.sanraliving.com`

## 2. Database Migration (Before or During Deploy)

- [ ] Apply `supabase/migrations/20261206120000_catalog_pricing_indexes.sql` to production Supabase (additive `CREATE INDEX IF NOT EXISTS` only; zero destructive changes).

## 3. Environment Variables Check (Vercel)

- [ ] Confirm `NEXT_PUBLIC_SITE_URL=https://www.sanraliving.com`
- [ ] Confirm `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `ADMIN_EMAIL`
- [ ] Confirm optional analytics/SEO env vars (`NEXT_PUBLIC_GA_ID`, `NEXT_PUBLIC_GSC_VERIFICATION`, `NEXT_PUBLIC_BING_VERIFICATION`, `INDEXNOW_KEY`, `GOOGLE_MAPS_URL`)

## 4. Deployment & Post-Deploy Smoke Checks (Requires Owner Authorization)

- [ ] Merge `perf/full-stack-optimization` into `main` only after owner review & approval (do not force-push).
- [ ] Verify Vercel production build succeeds.
- [ ] Run post-deploy checks on `https://www.sanraliving.com`:
  - `GET https://www.sanraliving.com/` -> `200`, title includes `SANRA LIVING | Indian Make Steel Industries`, canonical `https://www.sanraliving.com`
  - `GET https://www.sanraliving.com/api/catalog` -> `200`, `Cache-Control: public, s-maxage=60, stale-while-revalidate=300`
  - `GET https://www.sanraliving.com/b2b` -> `200`, warm TTFB `< 300ms` (down from 5.28s)
  - `GET https://www.sanraliving.com/sitemap.xml` -> `200`, `https://www.sanraliving.com/...` URLs
  - Manual browser verification on mobile & desktop:
    - SS <-> MS switching on `/products` (0ms local filter, 0 network requests)
    - `/products/[sku]` configurator: immediate prices, batch `/api/price` on quantity change, no wrong-material/stale-price flash
    - Admin price/product edit triggers immediate customer-facing update
    - Run Google PageSpeed Insights & Rich Results Test on `/`, `/products`, and a product SKU page
