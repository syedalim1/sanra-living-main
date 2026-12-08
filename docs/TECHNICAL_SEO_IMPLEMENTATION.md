# SANRA LIVING — Technical SEO Implementation

**Canonical Origin:** `https://www.sanraliving.com`  
**Framework:** Next.js 16.4.6 (App Router)  
**Last Updated:** 2026-12-07

---

## 1. Canonicalization, Redirects & Crawl Control

- **Canonical Origin:** Enforced via `SITE_URL` (`https://www.sanraliving.com`) in `lib/site.ts` and `metadataBase` in `app/layout.tsx`, plus HTTP-to-HTTPS and `www` canonical handling in `proxy.ts`.
- **Permanent Redirects:**
  - `/custom-metal-fabrication` → `/services/custom-metal-fabrication` (`permanentRedirect`)
  - `/architects-and-designers` → `/architects-interior-designers` (`permanentRedirect`)
- **Robots & Indexing (`app/robots.ts`):**
  - Disallows `/admin`, `/api/`, `/track`, `/enquiry` from public search indexing.
  - Allows `/` and `/api/media/` for Googlebot, Bingbot, OAI-SearchBot, and PerplexityBot.
  - Blocks `GPTBot` model-training crawler; blocks all crawlers on Vercel preview deployments (`VERCEL_ENV === "preview"`).
- **Thin / Empty Page Protection:**
  - Empty collection pages in `app/(public)/collections/[slug]/page.tsx` and `app/sitemap.ts` are excluded from the sitemap and marked `noindex` until matching products exist.
  - Draft/archived `supply_projects`, `cms_sections`, and `knowledge_articles` are never exposed on public routes or in the sitemap.
- **Custom 404 Page (`app/(public)/not-found.tsx`):**
  - Editorial 404 page with internal navigation links to `/`, `/services`, `/products`, `/request-project-quote`, and WhatsApp Factory Desk.

---

## 2. On-Page & Metadata Architecture

- **Unique Titles, Meta Descriptions, Open Graph & Twitter Cards:** Configured per route via `metadata` / `generateMetadata` on `/`, `/services`, `/services/[slug]`, `/architects-interior-designers`, `/manufacturing`, `/materials-and-finishes`, `/about`, `/projects`, `/projects/[slug]`, `/request-project-quote`, `/knowledge`, `/knowledge/[slug]`, `/products`, `/products/[sku]`, `/sets`, `/sets/[sku]`, `/collections/[slug]`, `/industries/[slug]`, `/b2b`, and `/contact`.
- **Heading Hierarchy:** One primary `<h1>` per page followed by semantic `<section>`, `<header>`, `<article>`, and `<h2>`/`<h3>` hierarchy.
- **Breadcrumbs:** Implemented via `components/public/Breadcrumbs.tsx` paired with `BreadcrumbList` JSON-LD.

---

- **Open Graph & Social Sharing:** Generated `public/og-default.png` (1200×630) preserving the original SANRA LIVING logo on an architectural charcoal/ivory composition. Updated `app/layout.tsx` and `app/(public)/page.tsx` titles (`Custom Metal Fabrication Coimbatore | SANRA LIVING`) and meta descriptions, and removed meta `keywords` tag reliance.
- **Descriptive Image Filenames & Alt Text:** Assigned descriptive SEO filenames (`architectural-steel-glass-partition.webp`, `custom-retail-metal-display-fixture.webp`, `brushed-stainless-steel-finish.webp`, `metal-fabrication-welding-process.webp`) with accurate alt text distinguishing illustrative concepts from completed work.
- **Knowledge Centre Drafts:** Prepared 17 practical drafts (kept in `DRAFT` status until owner/technical review).

---

## 3. Structured Data (`lib/seo/structuredData.ts`)

| Schema Type | Where Implemented | Notes |
| --- | --- | --- |
| `Organization` | `app/layout.tsx` | Verified brand, manufacturer (`Indian Make Steel Industries`), SIDCO address, `knowsAbout` fabrication & furniture capabilities, `sameAs` social profiles |
| `WebSite` | `app/layout.tsx` | Publisher link + `SearchAction` targeting `/products?q=` |
| `LocalBusiness` / `FurnitureStore` | `app/(public)/page.tsx` | Verified address, phone, opening hours (`Mo-Sa 09:00-19:00`), `areaServed` (Coimbatore, Tiruppur, Pollachi, Erode, Salem, Tamil Nadu, India) |
| `Service` | `app/(public)/services/[slug]/page.tsx` | Matches visible service name, description, SIDCO Coimbatore provider, and `areaServed` |
| `Product` / `ItemList` | `/products/[sku]`, `/collections/[slug]` | Matches visible SKU, build variants, and pricing |
| `Article` | `app/(public)/knowledge/[slug]/page.tsx` | Matches published article title, excerpt, dates, and publisher |
| `BreadcrumbList` | Service, Architect, About, Manufacturing, Materials, Project, Knowledge, Collection, and Product pages | Matches visible breadcrumb trails |

*Strict Policy:* Zero fake reviews, aggregate ratings, unsupported certifications, or fabricated pricing in JSON-LD.

---

## 4. Sitemap & AI Discovery

- **Dynamic XML Sitemap (`app/sitemap.ts`):**
  - Includes core pages (`/`, `/services`, `/architects-interior-designers`, `/manufacturing`, `/materials-and-finishes`, `/about`, `/projects`, `/request-project-quote`, `/knowledge`, `/b2b`, `/contact`), all 13 `/services/[slug]`, non-empty `/collections/[slug]`, published `/industries/[slug]`, active `/products/[sku]`, active `/sets/[sku]`, published `/projects/[slug]`, and published `/knowledge/[slug]`.
  - Uses actual database `created_at` / `updated_at` / `delivery_date` timestamps where available.
- **LLMs Discovery (`app/llms.txt/route.ts`):**
  - Documents verified business identity, SIDCO address, canonical fabrication/furniture sections, and industry pages.
