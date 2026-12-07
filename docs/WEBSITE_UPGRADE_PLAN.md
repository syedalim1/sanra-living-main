# SANRA LIVING — Website Upgrade Plan

**Brand:** SANRA LIVING (Manufactured by Indian Make Steel Industries)  
**Factory:** K-6, SIDCO Industrial Estate, Kurichi, Coimbatore, Tamil Nadu 641021, India  
**Domain:** `https://www.sanraliving.com`  
**Positioning:** Architectural Metalwork, Custom Steel Fabrication & Commercial Furniture Manufacturing — *"Your Vision. Our Fabrication."*  
**Boundary:** Manufacturing and fabrication partner for architects, interior designers, contractors, builders, hospitality, institutions, OEM/furniture brands, and retail/wholesale buyers — **not** a full-service interior design company.

---

## 1. Repository & Branch Audit Summary

### Active Architecture (Current Workspace: `perf/phase2-instant-pricing-speed`)
- **Framework:** Next.js `16.4.6` (App Router, `cacheComponents: true`, `partialPrefetching: true`), React `19.3.0`, Tailwind CSS `4.3.3`, TypeScript `^5`.
- **Database & Auth:** Supabase (`@supabase/supabase-js`, `@supabase/ssr`) with 30+ migrations in `supabase/migrations/`.
  - Catalog/Variants: `products`, `product_variants`, `build_categories`, `surface_options`, `pricing_profiles`, `variant_pricing_private`, `pricing_tiers`, `bulk_rules`, `product_sets`, `product_set_items`, `set_pricing`, `product_seo`, `configurator_options`, `material_rates`.
  - Orders/Tracking: `orders`, `order_stage_events`, `order_photos`, `order_payments`, `tracking_attempts`.
  - B2B/Leads/Quotes: `leads`, `cad_files`, `quotes`, `quote_items`, `quote_item_costs`.
  - Projects/Media: `supply_projects`, watermarked/signed media proxy (`/api/media/[...key]`, `/api/admin/media/[...key]`).
- **Public Routes (`app/(public)`):** `/`, `/products`, `/products/[sku]`, `/sets`, `/sets/[sku]`, `/collections/[slug]`, `/industries/[slug]`, `/projects`, `/b2b`, `/enquiry`, `/track`, `/contact`, `/privacy`, `/terms`, plus `/sitemap.xml`, `/robots.txt`, `/llms.txt`.
- **Admin Dashboard (`app/admin/(dashboard)`):** Products (single + bulk), Dining Sets, Cost Import, Pricing Rules, Enquiries (`leads` + `quotes`), Orders, Projects (`supply_projects`), Media, SEO, Settings (`options`, `rates`, `cad`), Audit History.

### Branch Inspection Findings
- `redesign/sanra-commercial`: Local branch sits at `f2c85e6`; `origin/redesign/sanra-commercial` (`a9ae105`) holds PR #4 (`feat/production-readiness`) and PR #5 (`fix/optional-chair-dimensions`), both already integrated into `main` and superseded by `perf/phase2-instant-pricing-speed` (which adds `CatalogExplorer`, `publicSchedule`, `20261201*` and `20261206*` migrations).
- `feat/architectural-fabrication-positioning`: Does not exist in local branches, `origin`, or worktrees. Architectural metalwork & custom fabrication features will be built cleanly on top of the current codebase without regressing existing catalog, pricing, or order workflows.

### Reusable Components & Services (Must Preserve & Reuse)
- **Design System:** `components/public/public.css` (`--paper`, `--chalk`, `--ink`, `--rust`, `--line`), `Navbar.tsx`, `Footer.tsx`, `Brand.tsx`, `SectionHeading.tsx`, `WatermarkedImage.tsx`, `ProjectGallery.tsx`.
- **Catalog & Configurator:** `CatalogExplorer.tsx`, `ProductCard.tsx`, `VariantConfigurator.tsx`, `TableConfigurator.tsx`, `TypeConfigurator.tsx`, `SetConfigurator.tsx`.
- **B2B & Lead Capture:** `SampleRequestForm.tsx`, `B2BOrderToolsLoader.tsx`, `CadDownloads.tsx`, `EnquiryBasketClient.tsx`, `lib/b2b/leads.ts`, `lib/b2b/leadSave.ts`, `lib/whatsapp.ts`.
- **SEO:** `lib/seo/categories.ts`, `lib/seo/industries.ts`, `lib/seo/structuredData.ts`, `app/sitemap.ts`, `app/llms.txt/route.ts`.

---

## 2. Structured Implementation Roadmap

### Stage 1: Core Positioning, Navigation & Homepage Transformation
- Update homepage (`app/(public)/page.tsx`) hero, value propositions, audience pathways, fabrication capabilities overview, material/finish options, and CTAs to reflect:
  - Architectural Metalwork, Custom Steel Fabrication & Commercial Furniture Manufacturing
  - *"Your Vision. Our Fabrication."*
  - Clear boundary: manufacturing & fabrication partner (not interior design).
- Preserve all existing collections (SS/MS Chairs, Tables, Dining Sets, Configurable Sets) and retail/wholesale paths.
- Update `Navbar.tsx`, `Footer.tsx`, `lib/company.ts` default WhatsApp copy, and `app/llms.txt/route.ts` to reflect expanded capabilities while keeping all existing routes intact.

### Stage 2: Dedicated Fabrication & Trade Capability Pages
- Add dedicated public routes reusing existing `sanra-site` design tokens and components:
  - `/architectural-metalwork` (or `/capabilities` / `/custom-fabrication` — final route structure kept clean and SEO-focused): Architectural metalwork (staircase railings, partitions/screens, pergolas/canopies, facade/structural metal accents, bespoke frames), custom steel fabrication (BOQ/drawing-to-fabrication, MS/SS grades, powder coating/PVD/brushed finishes), and OEM/white-label furniture manufacturing.
  - `/for-architects-and-designers` (or integrated into `/b2b` + dedicated trade landing): Dedicated workflow for architects, interior designers, and contractors (submit drawings/BOQ, material samples, CAD library, finish swatches, factory-direct coordination).
- Ensure every new route is linked in `Navbar` / `Footer`, `app/sitemap.ts`, and `app/llms.txt/route.ts`.

### Stage 3: Custom Fabrication & Drawing/BOQ Enquiry Workflow
- Extend existing `leads` / B2B lead pipeline (`lib/b2b/leads.ts`, `app/api/b2b/lead/route.ts`, `app/admin/(dashboard)/leads`) to support **Custom Fabrication / Architectural Metalwork / OEM Enquiries** (project type, audience role: Architect / Interior Designer / Contractor / Builder / Brand-OEM / Commercial, drawing/BOQ notes, material/finish preference, quantity/timeline, optional file/drawing reference if storage is configured).
- Preserve existing `SAMPLE_REQUEST`, `CAD_DOWNLOAD`, and `BULK_QUOTE` lead types and admin lead management without breaking existing data.
- Add a clean, reusable `CustomFabricationEnquiryForm` component styled with `public.css` tokens.

### Stage 4: SEO, Schema & Programmatic Industry/Category Alignment
- Update `lib/seo/structuredData.ts`, `app/(public)/page.tsx` JSON-LD (`Organization` / `LocalBusiness` / `Manufacturer`), `lib/seo/industries.ts`, and `lib/seo/categories.ts` to include architectural metalwork, custom steel fabrication, and OEM manufacturing keywords for Coimbatore, Tamil Nadu, and Pan-India.
- Add or update industry pages (e.g., Architects & Interior Designers, Builders & Contractors, OEM & Furniture Brands) while preserving all existing published industry and collection slugs.
- Verify `app/sitemap.ts` and `app/llms.txt/route.ts` include all new canonical URLs.

### Stage 5: Visuals, Illustrative Labelling & Admin Readiness
- Audit all imagery on new and updated sections:
  - Reuse real factory/product photos where available.
  - Clearly label any temporary stock or illustrative visuals as illustrative.
- Ensure admin dashboard (`leads`, `projects`, `products`, `seo`) cleanly surfaces any new lead kinds or fields.

### Stage 6: Final Validation & Release Readiness (Reserved)
- Run `npm run typecheck`, `npm run lint`, `npm test`, and `npm run build` in the dedicated final testing phase.
- Owner performs manual visual verification before any merge or deployment.

---

## 3. Assumptions & Unresolved Business Information

The following business details are **not** present in the repository and must **never** be fabricated. Placeholders or conservative, factual copy will be used until confirmed by the owner:

1. **Certifications & Standards:** ISO certifications, quality/load-test certificates, or MSME/Udyam registration numbers to display publicly.
2. **Factory Capacity & Machinery:** Exact monthly unit capacity, CNC/laser/bending/TIG/MIG machinery list, powder-coating booth dimensions, and factory floor area (sq. ft.).
3. **Material Grades & Finishes Offered:** Confirmed stainless steel grades (e.g., SS 304 vs SS 202 vs SS 316) and finish capabilities (e.g., PVD coating, electroplating, textured powder coat, PU/wood finishes) for architectural metalwork.
4. **Architectural Metalwork Scope Confirmation:** Which specific architectural items to highlight prominently (e.g., railings, staircases, metal partitions/screens, facade/pergola frames, retail display fixtures, hotel custom millwork frames).
5. **OEM / White-Label Terms:** Minimum Order Quantities (MOQs) for OEM furniture brands, NDA/exclusivity terms, and packaging/branding support.
6. **Drawing/File Upload Preference:** Whether architects/contractors should upload PDF/DWG/DXF files directly via Supabase Storage on the custom enquiry form, or share via WhatsApp/email.
7. **Company GSTIN & Google Maps URL:** `COMPANY_GSTIN` and `GOOGLE_MAPS_URL` are currently read from environment variables (`lib/company.ts`) and not hardcoded.
8. **Portfolio / Case Studies:** Real architectural metalwork or commercial fabrication project photos and client-approved descriptions (must be uploaded via Admin > Projects; no dummy records will be added).
