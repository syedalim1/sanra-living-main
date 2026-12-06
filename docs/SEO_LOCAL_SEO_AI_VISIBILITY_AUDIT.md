# SANRA LIVING — Technical SEO, Local SEO & AI Visibility Audit

Date: 2026-12-06

## 1. Canonical Host Consolidation (`www` vs apex)

- **Live Production Finding**: `https://sanraliving.com/` returns `307 Temporary Redirect` -> `https://www.sanraliving.com/`.
- **Previous Bug**: `lib/site.ts` normalized `SITE_URL` to `https://sanraliving.com` (non-www), causing canonical tags, OpenGraph URLs, `sitemap.xml`, `robots.txt`, and JSON-LD `@id`/`url` fields to conflict with Vercel's redirect target.
- **Fix Applied**: Updated `lib/site.ts` so `SITE_URL` resolves to `https://www.sanraliving.com` in production (while preserving `http://localhost` / `127.0.0.1` for local dev). Verified in local `next start` across `/`, `/products`, `/sitemap.xml`, `robots.txt`, `llms.txt`, and `tests/production-readiness.test.ts` + `tests/catalog-performance.test.ts`.
- **Recommendation**: In Vercel Domain Settings, verify apex `sanraliving.com` redirects permanently (`308`/`301`) to `https://www.sanraliving.com` rather than `307 Temporary Redirect` once ready.

## 2. Brand Entity & Metadata

- Updated homepage `<title>` in `app/layout.tsx` and `app/(public)/page.tsx` to:
  `SANRA LIVING | Indian Make Steel Industries | Steel Furniture Manufacturer, Coimbatore`
- Preserved `google-site-verification` (`9X-EZn2twMUIDo4eh8IfxZRUuoNWBRmSPXvQWHP9MGI`) and optional `msvalidate.01` support in `app/layout.tsx`.
- Filter parameter indexing control: `/products` uses `generateMetadata({ searchParams })` so `/products` is `index, follow`, while filtered query URLs (`/products?material=SS`, `?sort=...`, etc.) emit `robots: noindex, follow` with `canonical: /products`.
- Empty category protection: `/collections/[slug]` sets `noindex, follow` when 0 matching products exist, and `app/sitemap.ts` omits empty collection URLs.

## 3. Structured Data (`lib/seo/structuredData.ts`)

- **`Organization`** (`app/layout.tsx`): Connects `SANRA LIVING` (`brand`) and `Indian Make Steel Industries` (`legalName`, `alternateName`), K-6 SIDCO Industrial Estate Kurichi address, phone, email, `areaServed`, and `knowsAbout`.
- **`WebSite`** (`app/layout.tsx`): Added `buildWebSiteJsonLd()` with `alternateName` and `SearchAction` (`https://www.sanraliving.com/products?q={search_term_string}`).
- **`FurnitureStore` / `LocalBusiness`** (`app/(public)/page.tsx`): Address, opening hours (`Mo-Sa 09:00-19:00`), Coimbatore & Tamil Nadu `areaServed`, and social links.
- **`ProductGroup` / `Product` / `Offer` / `AggregateOffer`** (`app/(public)/products/[sku]/page.tsx`): Fixed variant `Offer.price` to use actual precomputed `initialVariantPrices[v.id]?.unit_price` instead of repeating `fromPrice` on every variant.
- **`ItemList`** (`app/(public)/products/page.tsx`, `app/(public)/collections/[slug]/page.tsx`, `app/(public)/industries/[slug]/page.tsx`): Added `buildItemListJsonLd()` for catalog/collection/industry product lists.
- **`BreadcrumbList`**: Emitted across product, collection, and industry pages.

## 4. Sitemap & Indexing (`app/sitemap.ts`)

- **Live DB Snapshot**: Currently 33 active products (`CHAIR`), 0 active `product_sets`, 1 published `supply_projects` entry (`sulur`), 8 published industry pages, and 3 non-empty collection pages (`/collections/steel-chairs`, `/collections/stainless-steel-chairs`, `/collections/mild-steel-chairs`) -> **50 URLs** in `/sitemap.xml`.
- **Fixes**:
  - Wrapped sitemap queries in `unstable_cache` (`revalidate: 300`, tags `sanra-sitemap`, `sanra-public-catalog`, `sanra-public-sets`).
  - Removed `new Date()` per-request timestamps on unchanged static/collection pages; uses real `created_at` for products/sets and max product timestamp for catalog/collections.
  - Added structured `console.error` logging when Supabase fails rather than silently concealing errors.

## 5. AI Search Visibility & Crawlers

- **`app/robots.ts`**: Explicitly allows `Googlebot`, `Bingbot`, `OAI-SearchBot`, `PerplexityBot`, and `*` on `/` and `/api/media/`, while disallowing `/admin`, `/api/`, `/track`, and `/enquiry`. Keeps model-training `GPTBot` disallowed (`Disallow: /`) separately from `OAI-SearchBot`.
- **`app/llms.txt/route.ts`**: Serves verified business identity, factory address, phone/email, canonical sections, all commercial categories, and all 8 industry application URLs using `https://www.sanraliving.com`, cached with `public, s-maxage=3600, stale-while-revalidate=86400`.
- All product specifications, dimensions, materials, and starting prices on public pages are server-rendered in initial HTML for reliable crawler extraction.

## 6. Local SEO & External Listings

External platforms (Google Business Profile, Google Maps, Bing Places, Justdial, IndiaMART, TradeIndia, Instagram, Facebook, LinkedIn) require owner login and were **not** modified programmatically. See `docs/OWNER_ACTION_CHECKLIST.md` for the exact NAP consistency checklist.
