# SANRA LIVING — Implementation Progress

**Target Branch:** Working on top of `perf/phase2-instant-pricing-speed` (no production merge without approval)  
**Last Updated:** 2026-12-18

---

## Stage 0: Static Repository Inspection & Documentation (Completed)
- **Status:** Done
- **Summary:**
  - Inspected Next.js `16.4.6` App Router architecture, `public.css` design system, Supabase schema (30+ migrations), public routes, B2B/enquiry/tracking workflows, and admin dashboard.
  - Checked git branches:
    - `redesign/sanra-commercial` (`origin/redesign/sanra-commercial` at `a9ae105`) contains PR #4 (`feat/production-readiness`) and PR #5 (`fix/optional-chair-dimensions`), already integrated/superseded in `main` and `perf/phase2-instant-pricing-speed`.
    - `feat/architectural-fabrication-positioning` does not exist in local or remote refs.
  - Updated `AGENTS.md` with business transformation positioning and mandatory rules.
  - Created `docs/WEBSITE_UPGRADE_PLAN.md` and `docs/IMPLEMENTATION_PROGRESS.md`.
- **Files Modified / Created:**
  - `AGENTS.md` (updated)
  - `docs/WEBSITE_UPGRADE_PLAN.md` (created)
  - `docs/IMPLEMENTATION_PROGRESS.md` (created)
- **Database Migrations Required:** None
- **Configuration Required:** None

---

## Research & Strategy Phase (Completed)
- **Status:** Done
- **Summary:**
  - Conducted web research on 7+ Coimbatore fabricators, 8+ Indian architectural metalwork & commercial fixture manufacturers, and 9 international architectural metalwork & B2B RFQ benchmark websites.
  - Synthesized competitor gaps, customer personas, positioning (*"Your Vision. Our Fabrication."*), service prioritization, navigation structure, conversion strategy, and keyword-to-page mapping.
- **Files Created / Modified:**
  - `docs/COMPETITOR_RESEARCH.md` (created)
  - `docs/BRAND_STRATEGY.md` (created)
  - `docs/SEO_KEYWORD_MAP.md` (created)
  - `docs/IMPLEMENTATION_PROGRESS.md` (updated)
- **Database Migrations Required:** None
- **Configuration Required:** None

---

## Stage 1A: Editorial Design System, Navigation & Reusable Components (Completed)
- **Status:** Done
- **Summary:**
  - Refined `components/public/public.css` with architectural palette tokens (charcoal `#1c1e1d`, warm ivory `#efeae0`, natural white `#faf8f4`, brushed steel grey `#686d6b`, muted bronze/copper `#9c5a3c`), spacing system, grid primitives, sharp architectural form controls, breadcrumbs, editorial masthead, service cards, project cards, and illustrative media tagging.
  - Updated `components/Navbar.tsx` with the 9-item navigation (`Home`, `Services`, `Projects`, `Architects & Designers`, `Manufacturing`, `Materials & Finishes`, `Furniture Catalogue`, `About`, `Contact`), `Discuss Your Project` primary CTA, responsive `1180px` mobile drawer breakpoint, and live Enquiry List badge when items exist.
  - Updated `components/Footer.tsx`, `components/FloatingWhatsApp.tsx`, and `lib/company.ts` to reflect architectural metalwork, custom steel fabrication, and commercial furniture positioning while preserving the original SANRA LIVING logo and existing links.
  - Created reusable editorial components: `Breadcrumbs.tsx`, `EditorialPageHeader.tsx`, `ServiceCard.tsx`, and `ProjectCard.tsx`.
- **Files Created / Modified:**
  - `components/public/public.css` (updated)
  - `components/Navbar.tsx` (updated)
  - `components/Footer.tsx` (updated)
  - `components/FloatingWhatsApp.tsx` (updated)
  - `lib/company.ts` (updated)
  - `components/public/Breadcrumbs.tsx` (created)
  - `components/public/EditorialPageHeader.tsx` (created)
  - `components/public/ServiceCard.tsx` (created)
  - `components/public/ProjectCard.tsx` (created)
  - `docs/IMPLEMENTATION_PROGRESS.md` (updated)
- **Database Migrations Required:** None
- **Configuration Required:** None

---

## Stage 1B: Homepage Transformation (Completed)
- **Status:** Done
- **Summary:**
  - Redesigned `app/(public)/page.tsx` into a 16-section B2B architectural metalwork, custom steel fabrication, and commercial furniture manufacturing homepage.
  - Updated Hero with eyebrow `ARCHITECTURAL METALWORK & CUSTOM FABRICATION`, headline `Your Vision. Our Fabrication.`, supporting copy referencing `Indian Make Steel Industries, SIDCO, Coimbatore`, primary CTA `Discuss Your Project`, and secondary CTA `Explore Our Work`.
  - Implemented all required sections: Credibility strip, Custom fabrication services, Architectural metalwork applications, Verified projects (`PublishedProjectsPreview` updated to editorial cards), Illustrative concept studies (explicitly separated and labeled), Dedicated Architects & Designers section, Manufacturing capabilities, Materials & finishes, 7-step design-to-production workflow, 8 target industries, Existing furniture collections & `FeaturedRange`, FAQs, and Project Enquiry CTA.
  - Removed unverified claims (such as unverified years-in-business text) and did not invent any testimonials, client logos, project counts, or team sizes.
- **Files Created / Modified:**
  - `app/(public)/page.tsx` (rewritten)
  - `components/public/PublishedProjectsPreview.tsx` (updated to editorial project cards)
  - `components/public/public.css` (added 7-step workflow, FAQ, and applications grid styles)
  - `docs/IMPLEMENTATION_PROGRESS.md` (updated)
- **Database Migrations Required:** None
- **Configuration Required:** None

---

## Stage 2A: Scalable Service Architecture (13 Service Pages) (Completed)
- **Status:** Done
- **Summary:**
  - Created modular, data-driven service catalog (`lib/services/types.ts`, `lib/services/coreServices.ts`, `lib/services/enquiryServices.ts`, `lib/services/index.ts`) covering all 7 core fabrication services and 6 drawing-based enquiry service categories.
  - Explicitly framed unverified/specialized capabilities as drawing-based enquiries subject to technical feasibility without claiming structural steel engineering, load-bearing certification, or specialist installation.
  - Built `/services` (`app/(public)/services/page.tsx`) and `/services/[slug]` (`app/(public)/services/[slug]/page.tsx`) with unique SEO metadata, `<h1>`, hero imagery, applications, materials, finishes, customisation, customer requirements, manufacturing approach, illustrative concept gallery, related verified projects (`PublishedProjectsPreview`), related services, FAQs, quotation CTA, breadcrumbs, and `Service` + `BreadcrumbList` JSON-LD.
  - Preserved `/custom-metal-fabrication` via `permanentRedirect("/services/custom-metal-fabrication")`.
  - Integrated `/services` and all 13 `/services/[slug]` routes into `app/sitemap.ts`, `app/llms.txt/route.ts`, and `app/(public)/page.tsx`.
- **Files Created / Modified:**
  - `lib/services/types.ts` (created)
  - `lib/services/coreServices.ts` (created)
  - `lib/services/enquiryServices.ts` (created)
  - `lib/services/index.ts` (created)
  - `app/(public)/services/page.tsx` (created)
  - `app/(public)/services/[slug]/page.tsx` (created)
  - `app/(public)/custom-metal-fabrication/page.tsx` (created)
  - `app/sitemap.ts` (updated)
  - `app/llms.txt/route.ts` (updated)
  - `app/(public)/page.tsx` (updated)
  - `docs/IMPLEMENTATION_PROGRESS.md` (updated)
- **Database Migrations Required:** None
- **Configuration Required:** None

---

## Stage 2B: Architects & Interior Designers Partnership Page (Completed)
- **Status:** Done
- **Summary:**
  - Built dedicated `/architects-interior-designers` route (`app/(public)/architects-interior-designers/page.tsx`) with positioning *"Your Manufacturing Partner Behind Every Design."*, covering all 16 required sections: architectural hero, partnership model, 7-step drawing-based workflow, applications, material/finish selection, prototype/sample enquiries, bulk/repeat orders, project quotations, drawing/BOQ submission, white-label enquiries (subject to agreement), confidentiality (subject to agreed terms), coordination/delivery requirements, illustrative concept gallery, verified projects (`PublishedProjectsPreview`), architect FAQs, and direct trade enquiry form.
  - Added conditional `Download Company Profile` button that remains hidden until `public/documents/sanra-company-profile.pdf` is uploaded.
  - Created `TradeEnquiryForm.tsx` and `/api/b2b/trade-enquiry/route.ts` backed by `TradeEnquirySchema` (`lib/b2b/leads.ts`) and `saveLead` (`lib/b2b/leadSave.ts`), storing structured trade enquiries in the existing `leads` table without breaking existing `CHECK` constraints.
  - Added `/architects-and-designers` permanent redirect and updated `Navbar.tsx`, `Footer.tsx`, `app/(public)/page.tsx`, `app/sitemap.ts`, and `app/llms.txt/route.ts`.
- **Files Created / Modified:**
  - `app/(public)/architects-interior-designers/page.tsx` (created)
  - `app/(public)/architects-and-designers/page.tsx` (created)
  - `components/b2b/TradeEnquiryForm.tsx` (created)
  - `app/api/b2b/trade-enquiry/route.ts` (created)
  - `lib/b2b/leads.ts` (updated)
  - `components/Navbar.tsx`, `components/Footer.tsx`, `app/(public)/page.tsx`, `app/sitemap.ts`, `app/llms.txt/route.ts` (updated)
  - `docs/IMPLEMENTATION_PROGRESS.md` (updated)
- **Database Migrations Required:** None (stored cleanly in existing `leads.details_json` as `BULK_QUOTE` until Stage 3 expands lead kinds if desired)
- **Configuration Required:** Optional: upload `public/documents/sanra-company-profile.pdf` to enable the Company Profile download button.

---

## Stage 2C: Portfolio & Projects Showcase Upgrade (Completed)
- **Status:** Done
- **Summary:**
  - Created non-destructive SQL migration `supabase/migrations/20261207120000_portfolio_projects_upgrade.sql` adding `slug`, `status` (`DRAFT`/`PUBLISHED`/`ARCHIVED`), `featured`, `project_category`, `client_name`, `client_authorized`, `client_requirements`, `scope_of_work`, `materials`, `fabrication_process`, `finish_specifications`, `cover_image_url`, `video_urls`, `media_provenance`, `verification_status`, `seo_title`, and `seo_description` to `supply_projects` with safe backfill of existing records.
  - Extended `lib/media/projects.ts` with backwards-compatible fallback so `/projects` and `/projects/[slug]` work seamlessly both before and after the migration is applied.
  - Created `lib/projects/concepts.ts` and `components/public/PortfolioShowcase.tsx` separating **A. Verified Completed Projects** from **B. Design Concepts & Application Inspiration**, with 8 category filters and clear illustrative labeling.
  - Rebuilt `app/(public)/projects/page.tsx` and created `app/(public)/projects/[slug]/page.tsx` with full technical specifications, authorized-only client name display, image/video galleries, related services/projects, breadcrumbs, and SEO metadata.
  - Integrated `/projects/[slug]` into `app/sitemap.ts`.
- **Files Created / Modified:**
  - `supabase/migrations/20261207120000_portfolio_projects_upgrade.sql` (created — not executed against production)
  - `lib/projects/concepts.ts` (created)
  - `lib/media/projects.ts` (updated)
  - `components/public/PortfolioShowcase.tsx` (created)
  - `app/(public)/projects/page.tsx` (rebuilt)
  - `app/(public)/projects/[slug]/page.tsx` (created)
  - `app/sitemap.ts` (updated)
  - `docs/IMPLEMENTATION_PROGRESS.md` (updated)
- **Database Migrations Required:** `supabase/migrations/20261207120000_portfolio_projects_upgrade.sql` (when ready to apply)
- **Configuration Required:** None

---

## Stage 2D: Corporate Credibility Pages (`/about`, `/manufacturing`, `/materials-and-finishes`) (Completed)
- **Status:** Done
- **Summary:**
  - Built `/about`, `/manufacturing` (including verified in-house processes, clearly separated coordinated/external processes, 7-step visual workflow, representative media with automatic replacement controls in `lib/media/factoryMedia.ts`, and `#factory-visit` section), and `/materials-and-finishes` (Mild Steel, Stainless Steel, Natural Granite, Rubberwood, Plywood, and project-specific materials + finish comparison).
  - Integrated `/about`, `/manufacturing`, and `/materials-and-finishes` into `app/sitemap.ts` and `app/llms.txt/route.ts` (already linked in `Navbar.tsx` and `Footer.tsx`).
  - Zero fabricated claims (no ISO certificates, CNC/laser machines, factory area, worker counts, monthly capacity, client counts, testing certificates, or unverified warranty durations).
- **Discrepancies Flagged for Owner Confirmation:**
  1. `app/(public)/b2b/page.tsx` (line 58) still displays `"3-Yr welding warranty on qualifying MS frames"`, whereas `lib/company.ts` (`WARRANTY_TERMS`) references `"the warranty period stated on this certificate"`. Confirm whether "3-Yr welding warranty" should be retained on `/b2b` or standardized to certificate-defined terms.
  2. `COMPANY_GSTIN` and `GOOGLE_MAPS_URL` in `lib/company.ts` depend on environment variables and are not hardcoded; confirm production env values.
- **Files Created / Modified:**
  - `lib/media/factoryMedia.ts` (created)
  - `app/(public)/about/page.tsx` (created)
  - `app/(public)/manufacturing/page.tsx` (created)
  - `app/(public)/materials-and-finishes/page.tsx` (created)
  - `app/sitemap.ts`, `app/llms.txt/route.ts` (updated)
  - `docs/IMPLEMENTATION_PROGRESS.md` (updated)
- **Database Migrations Required:** None
- **Configuration Required:** Optional: place authentic factory photos at `public/images/factory/{workshop-overview,welding-jigs,finishing-dispatch}.webp` to automatically replace temporary representative visuals.

---

## Stage 2E: Visual Media System & Centralised Media Registry (Completed)
- **Status:** Done
- **Summary:**
  - Created non-destructive migration `supabase/migrations/20261207130000_media_asset_registry.sql` (`public.media_assets` table) supporting `IMAGE` and `VIDEO` slots, focal points, alt text, captions, section/service/project assignments, provenance metadata, and replacement statuses (`TEMPORARY_STOCK`, `AI_CONCEPT`, `ORIGINAL_COMPANY_MEDIA`, `VERIFIED_PROJECT_MEDIA`, `REPLACEMENT_REQUIRED`).
  - Built `lib/media/registry.ts` with backwards-compatible local fallback (using verified existing local assets, zero broken URLs after the `image-generator` service returned HTTP 503 capacity unavailable).
  - Built `components/public/MediaVideoPlayer.tsx` (click-to-play, poster support, muted playback, no audio autoplay, `prefers-reduced-motion` friendly).
  - Integrated `MediaRegistryManager.tsx` and `registry-actions.ts` into `app/admin/(dashboard)/media/page.tsx` so administrators can replace media, edit alt/captions/focal points, assign sections, and update replacement statuses without code edits.
  - Created `docs/MEDIA_SOURCES.md` and `docs/MEDIA_REPLACEMENT_GUIDE.md`.
- **Files Created / Modified:**
  - `supabase/migrations/20261207130000_media_asset_registry.sql` (created — not executed against production)
  - `lib/media/registry.ts` (created)
  - `components/public/MediaVideoPlayer.tsx` (created)
  - `app/admin/(dashboard)/media/registry-actions.ts` (created)
  - `components/admin/MediaRegistryManager.tsx` (created)
  - `app/admin/(dashboard)/media/page.tsx` (updated)
  - `docs/MEDIA_SOURCES.md` (created)
  - `docs/MEDIA_REPLACEMENT_GUIDE.md` (created)
  - `docs/IMPLEMENTATION_PROGRESS.md` (updated)
- **Database Migrations Required:** `supabase/migrations/20261207130000_media_asset_registry.sql` (when ready to apply)
- **Configuration Required:** None

---

## Stage 3: B2B Project Enquiry & Lead Generation System (`/request-project-quote`) (Completed)
- **Status:** Done
- **Summary:**
  - Created non-destructive migration `supabase/migrations/20261207140000_project_enquiries_and_leads.sql` provisioning the private `project-enquiries` storage bucket and `public.project_enquiries` table with all 10 lead statuses (`New`, `Contacted`, `Requirement Review`, `Quotation Preparation`, `Quotation Sent`, `Negotiation`, `Confirmed`, `In Production`, `Completed`, `Lost`), staff assignment, follow-up date, notes, estimated value, quotation status, and UTM/source attribution.
  - Built 4-step mobile-friendly `ProjectQuoteWizard.tsx` at `/request-project-quote` (`app/(public)/request-project-quote/page.tsx`) with unique enquiry reference (`SLQ-YYYYMM-XXXX`), duplicate submission protection (`submissionToken`), honeypot spam check, IP rate limiting, file type/size validation, private storage upload, and graceful fallback into `leads` if the migration is not yet applied.
  - Added configurable email notification hook (`RESEND_API_KEY` + `ENQUIRY_NOTIFY_EMAIL` when configured) and WhatsApp Factory Desk handoff URL (`lib/b2b/notifications.ts`) without requiring paid WhatsApp APIs.
  - Built authorized admin file download route (`/api/admin/project-enquiries/[id]/file`) and extended `/admin/leads` with `ProjectEnquiriesPanel.tsx` and `project-actions.ts`.
  - Connected `/request-project-quote` CTAs across `Navbar.tsx`, homepage, `/services`, `/services/[slug]`, `sitemap.ts`, and `llms.txt/route.ts`.
- **Files Created / Modified:**
  - `supabase/migrations/20261207140000_project_enquiries_and_leads.sql` (created — not executed against production)
  - `lib/b2b/projectEnquiry.ts`, `lib/b2b/notifications.ts` (created)
  - `app/api/b2b/project-enquiry/route.ts`, `app/api/admin/project-enquiries/[id]/file/route.ts` (created)
  - `components/b2b/ProjectQuoteWizard.tsx`, `app/(public)/request-project-quote/page.tsx` (created)
  - `app/admin/(dashboard)/leads/project-actions.ts`, `components/admin/ProjectEnquiriesPanel.tsx`, `app/admin/(dashboard)/leads/page.tsx` (created/updated)
  - `components/Navbar.tsx`, `app/(public)/page.tsx`, `app/(public)/services/page.tsx`, `app/(public)/services/[slug]/page.tsx`, `app/sitemap.ts`, `app/llms.txt/route.ts` (updated)
  - `docs/IMPLEMENTATION_PROGRESS.md` (updated)
- **Database Migrations Required:** `supabase/migrations/20261207140000_project_enquiries_and_leads.sql` (when ready to apply)
- **Configuration Required:** Optional for email notifications: set `RESEND_API_KEY`, `RESEND_FROM_EMAIL`, and `ENQUIRY_NOTIFY_EMAIL` in environment variables.

---

## Stage 3B: Admin Manufacturing CMS & B2B Lead Management Upgrade (Completed)
- **Status:** Done
- **Summary:**
  - Created additive, reversible migration `supabase/migrations/20261207150000_cms_and_knowledge_centre.sql` adding `public.cms_sections` (Draft/Published CMS for Homepage, Services, Pages, Design Concepts, Materials & Finishes, FAQs, Company Profile, Website Settings) and `public.knowledge_articles` (Blog & Knowledge Centre).
  - Upgraded Admin Dashboard Overview (`app/admin/(dashboard)/page.tsx`) with live database metrics only: Total enquiries, New project enquiries, Qualified leads, Architect/Designer leads, Quotations sent, Confirmed projects, Calculable conversion rate, Enquiry sources, Upcoming follow-ups, Recent activity, and Media Replacement counts.
  - Built 10-stage Lead Pipeline (`app/admin/(dashboard)/pipeline/page.tsx`).
  - Built Website CMS Studio (`/admin/cms`) with Draft/Published workflow, SEO title/meta/OG editing, section ordering, and audit logging.
  - Built Blog & Knowledge Centre (`/admin/knowledge` + public `/knowledge` and `/knowledge/[slug]`).
  - Added Temporary Media Replacement Dashboard summary inside `MediaRegistryManager.tsx` (`/admin/media`).
  - Updated `AdminShell.tsx` navigation while preserving all existing admin routes, roles, products, quotes, orders, and records.
- **Files Created / Modified:**
  - `supabase/migrations/20261207150000_cms_and_knowledge_centre.sql` (created — not executed against production)
  - `lib/cms/contentService.ts` (created)
  - `app/admin/(dashboard)/page.tsx` (upgraded)
  - `app/admin/(dashboard)/pipeline/page.tsx` (created)
  - `app/admin/(dashboard)/cms/actions.ts`, `components/admin/CmsManager.tsx`, `app/admin/(dashboard)/cms/page.tsx` (created)
  - `app/admin/(dashboard)/knowledge/actions.ts`, `components/admin/KnowledgeManager.tsx`, `app/admin/(dashboard)/knowledge/page.tsx` (created)
  - `app/(public)/knowledge/page.tsx`, `app/(public)/knowledge/[slug]/page.tsx` (created)
  - `components/admin/MediaRegistryManager.tsx`, `components/admin/AdminShell.tsx` (updated)
  - `docs/IMPLEMENTATION_PROGRESS.md` (updated)
- **Database Migrations Required:** `supabase/migrations/20261207150000_cms_and_knowledge_centre.sql` (when ready to apply)
- **Configuration Required:** None

---

## Stage 4: Technical SEO, Structured Data & Local Search Alignment (Completed)
- **Status:** Done
- **Summary:**
  - Conducted static SEO audit across `app/layout.tsx`, `lib/seo/structuredData.ts`, `app/robots.ts`, `app/sitemap.ts`, `app/llms.txt/route.ts`, `lib/seo/industries.ts`, and `app/(public)/not-found.tsx`.
  - Updated `buildOrganizationJsonLd()` `knowsAbout` and `app/layout.tsx` keywords to reflect Coimbatore & India custom metal fabrication, architectural metalwork, commercial furniture, and OEM capabilities without any fabricated reviews, ratings, or certifications.
  - Added `buildArticleJsonLd()` and integrated `Article` + `BreadcrumbList` JSON-LD into `/knowledge/[slug]`.
  - Added `builders-and-contractors` and `retail-and-oem-brands` to `lib/seo/industries.ts`.
  - Added `/knowledge` and published `/knowledge/[slug]` articles to `app/sitemap.ts` and `app/llms.txt/route.ts`.
  - Refined `app/(public)/not-found.tsx` custom 404 page with architectural styling and internal links.
  - Created `docs/TECHNICAL_SEO_IMPLEMENTATION.md`, `docs/LOCAL_SEO_CHECKLIST.md`, and `docs/SEARCH_CONSOLE_SETUP.md`.
- **Files Created / Modified:**
  - `lib/seo/structuredData.ts` (updated)
  - `app/layout.tsx` (updated)
  - `lib/seo/industries.ts` (updated)
  - `app/(public)/knowledge/[slug]/page.tsx` (updated)
  - `app/sitemap.ts`, `app/llms.txt/route.ts` (updated)
  - `app/(public)/not-found.tsx` (updated)
  - `docs/TECHNICAL_SEO_IMPLEMENTATION.md` (created)
  - `docs/LOCAL_SEO_CHECKLIST.md` (created)
  - `docs/SEARCH_CONSOLE_SETUP.md` (created)
  - `docs/IMPLEMENTATION_PROGRESS.md` (updated)
- **Database Migrations Required:** None
- **Configuration Required:** Verify `NEXT_PUBLIC_GSC_VERIFICATION`, `NEXT_PUBLIC_BING_VERIFICATION`, and `GOOGLE_MAPS_URL` in production environment variables.

---

## Stage 4B: AI Search Visibility (AEO/GEO) & Knowledge Centre (Completed)
- **Status:** Done
- **Summary:**
  - Verified `app/robots.ts` allows `Googlebot`, `Bingbot`, `OAI-SearchBot`, and `PerplexityBot` while preserving the owner's `GPTBot` (`Disallow: /`) AI training crawler preference.
  - Kept `app/llms.txt/route.ts` strictly informational with verified company identity and canonical routes (no ranking/citation guarantees claimed).
  - Extended `knowledge_articles` schema, `lib/cms/contentService.ts`, and `KnowledgeManager.tsx` with Author, Technical Reviewer, Sources/Attribution, Publication Date, and the 7 Knowledge Centre categories (`Steel Materials`, `Architectural Metalwork`, `Custom Fabrication`, `Furniture Manufacturing`, `Architect Resources`, `Commercial Project Planning`, `Finishing and Maintenance`).
  - Created `lib/cms/knowledgeSeed.ts` with 12 original, practical, technically responsible articles kept in `DRAFT` status until owner/technical verification, plus a one-click `Sync 12 Draft Articles` action in `/admin/knowledge`.
  - Created downloadable Architect Project Brief Checklist (`/api/resources/project-brief-checklist`) and integrated Knowledge Centre links across `/knowledge`, `/architects-interior-designers`, and `/services/[slug]`.
- **Files Created / Modified:**
  - `lib/cms/knowledgeSeed.ts` (created)
  - `app/api/resources/project-brief-checklist/route.ts` (created)
  - `supabase/migrations/20261207150000_cms_and_knowledge_centre.sql` (updated)
  - `lib/cms/contentService.ts`, `app/admin/(dashboard)/knowledge/actions.ts`, `components/admin/KnowledgeManager.tsx` (updated)
  - `app/(public)/knowledge/page.tsx`, `app/(public)/knowledge/[slug]/page.tsx`, `app/(public)/architects-interior-designers/page.tsx`, `app/(public)/services/[slug]/page.tsx` (updated)
  - `docs/IMPLEMENTATION_PROGRESS.md` (updated)
- **Database Migrations Required:** `supabase/migrations/20261207150000_cms_and_knowledge_centre.sql` (already queued from Stage 3B)
- **Configuration Required:** None

---

## Stage 5: Performance, Mobile UX, Accessibility, Security & Analytics (Completed)
- **Status:** Done
- **Summary:**
  - **Performance & Caching:** Added `s-maxage=3600, stale-while-revalidate=86400` cache headers in `next.config.ts` for `/services`, `/services/:path*`, `/architects-interior-designers`, `/manufacturing`, `/materials-and-finishes`, `/about`, `/knowledge`, `/knowledge/:path*`, and `/request-project-quote`. Kept public pages as Server Components, using `MediaVideoPlayer.tsx` (click-to-play, poster support, no audio autoplay) and `next/image` with explicit aspect ratios.
  - **Performance Targets (Unmeasured — Reserved for Final Validation):** LCP < 2.5s, INP < 200ms, CLS < 0.1, zero unnecessary client hydration on static editorial pages.
  - **Mobile UX & Accessibility:** Enforced `min-h-[44px]` tap targets on `PortfolioShowcase.tsx` category filter buttons, semantic landmarks/headings, `focus-visible` outlines, `prefers-reduced-motion` compliance, and clear error/validation feedback.
  - **Security:** Verified RLS + `service_role`-only access across `supply_projects`, `media_assets`, `project_enquiries`, `cms_sections`, and `knowledge_articles`; private `project-enquiries` storage bucket; admin-only file download route (`/api/admin/project-enquiries/[id]/file`); IP rate limiting, honeypot, and duplicate submission protection on `/api/b2b/project-enquiry`.
  - **Privacy-Safe Analytics:** Extended `lib/analytics.ts` and `AnalyticsTracker.tsx` with `project_enquiry_started`, `project_enquiry_submitted`, `architect_partnership_enquiry`, `whatsapp_click`, `call_click`, `email_click`, `catalog_download`, `company_profile_download`, `service_viewed`, `project_viewed`, and `factory_visit_requested` (preserving UTM attribution without sending PII or drawing filenames), and updated `next.config.ts` CSP for GA4.
- **Files Created / Modified:**
  - `lib/analytics.ts` (updated)
  - `components/public/AnalyticsTracker.tsx` (updated)
  - `components/public/PageViewEvent.tsx` (created)
  - `components/b2b/ProjectQuoteWizard.tsx`, `components/b2b/TradeEnquiryForm.tsx` (updated)
  - `app/(public)/services/[slug]/page.tsx`, `app/(public)/projects/[slug]/page.tsx` (updated)
  - `components/public/PortfolioShowcase.tsx` (updated)
  - `next.config.ts` (updated)
  - `docs/IMPLEMENTATION_PROGRESS.md` (updated)
- **Database Migrations Required:** None
- **Configuration Required:** Set `NEXT_PUBLIC_GA_ID` in environment variables when ready to enable GA4 tracking.

---

## Final Implementation-Only Refinement & Handover (Completed)
- **Status:** Done (Ready for Separate Final Testing Phase)
- **Summary:**
  - Verified all 19 `/images/concepts/*.webp` paths referenced in code exist on disk in `public/images/concepts/`.
  - Created `docs/VISUAL_TRANSFORMATION_REPORT.md`, `docs/MEDIA_REPLACEMENT_CHECKLIST.md`, `docs/OWNER_CONFIRMATION_REQUIRED.md`, and updated `docs/FINAL_TESTING_CHECKLIST.md`.
- **Testing Status:** Not executed (per instruction: do not run `npm build`, `npm test`, `lint`, `typecheck`, dev server, browser automation, or deployment).

---

## Focused Static SEO & Image SEO Audit (Completed)
- **Status:** Done
- **Summary:**
  - Updated homepage & root layout SEO title (`Custom Metal Fabrication Coimbatore | SANRA LIVING`) and meta description (`Custom MS and stainless steel fabrication, architectural metalwork and commercial furniture manufacturing for architects and interior designers in Coimbatore.`), and removed meta `keywords` reliance in `app/layout.tsx`.
  - Composed a new `1200x630` architectural `public/og-default.png` preserving the original SANRA LIVING logo.
  - Renamed key concept WebP files to descriptive SEO filenames (`architectural-steel-glass-partition.webp`, `custom-retail-metal-display-fixture.webp`, `brushed-stainless-steel-finish.webp`, `metal-fabrication-welding-process.webp`) and updated all references and `docs/MEDIA_SOURCES.md`.
  - Added 5 focused architectural/Coimbatore draft articles to `lib/cms/knowledgeSeed.ts` (all kept in `DRAFT` status) and updated `docs/TECHNICAL_SEO_IMPLEMENTATION.md` and `docs/SEARCH_CONSOLE_SETUP.md` with the post-deployment indexing checklist.
- **Testing Status:** Not executed (per instruction: do not run tests, builds, linting, typechecking, or deployment).

---

## Content Accuracy & Conversion Pass (Completed)
- **Status:** Done
- **Summary:**
  1. **Company Experience:** Verified zero unconfirmed years-in-business claims remain across the codebase.
  2. **Manufacturing Claims:** Updated `lib/services/coreServices.ts` to clarify powder coating is coordinated finishing while SS brushing/polishing, pipe cutting, welding, jigging, assembly, and packing are in-house.
  3. **Structural Fabrication:** Clarified that architectural metalwork packages are drawing-based enquiries subject to technical feasibility and client-supplied engineering approvals where applicable.
  4. **Project Portfolio:** Sulur single-chair project preserved in DB and `/projects`, excluded from homepage featured presentation.
  5. **Furniture Catalogue:** Made homepage `dynamicCatalogueLinks` conditional on actual published DB products (`CHAIR`, `TABLE`, `granite`, `product_sets`), and upgraded empty states on `/sets` and `/collections/[slug]` with custom manufacturing enquiry CTAs (`/request-project-quote`).
  6. **Warranty:** Standardized `/b2b` to product-specific warranty terms stated per product and official certificate (removing conflicting `"3-Yr welding warranty"` summary claim).
  7. **Architect Resources:** Updated `/b2b` and homepage to display `"Request CAD References"` instead of `"Download"` when `cad_files` is empty.
  8. **Privacy Policy:** Rewrote `app/(public)/privacy/page.tsx` with a structured draft covering enquiry data, private Supabase Storage for client drawings/BOQs, privacy-safe analytics, retention, and owner/legal review notice.
  9. **Conversion:** Prioritized `/request-project-quote`, sample requests, factory visits, and page-relevant WhatsApp messages.
- **Testing Status:** Not executed (per instruction: do not run build, lint, typecheck, tests, or deployment).

---

## Website Visuals Module Upgrade (Completed)
- **Status:** Done
- **Summary:**
  - Created additive migration `supabase/migrations/20261208120000_website_visuals_upgrade.sql` provisioning `sanra-marketing-media` bucket (public read, service-role write) and extending `public.media_assets` with `mobile_asset_url`, `previous_*` version restore columns, `provenance_type` (all 6 provenance types), and `replaced_at`.
  - Extended `lib/media/registry.ts` with 21 mapped media slots across Homepage, Services, Applications, Concepts, Architects, Manufacturing, Materials, About, Industries, Knowledge Centre, Social OG, and Fabrication Video, plus `getCachedWebsiteVisualsMap()` and `resolveVisualSlot()`.
  - Upgraded `/admin/media` (`Website Visuals` in `AdminShell.tsx`) with live image/video previews, direct desktop/mobile/poster file uploads via `sharp` WebP optimization, catalogue product protection guard, `Restore Previous Version`, 4 dashboard filter cards (`Total Temporary Assets`, `Original Company Assets`, `Assets Requiring Replacement`, `Recently Replaced Assets`), and instant `revalidateTag("sanra-website-visuals")` cache invalidation.
  - Connected `app/(public)/page.tsx` and `app/(public)/manufacturing/page.tsx` (including click-to-play `MediaVideoPlayer`) to the Website Visuals cache.
- **Database Migrations Required:** `supabase/migrations/20261208120000_website_visuals_upgrade.sql` (not executed against production).
- **Testing Status:** Not executed (per instruction: do not run build, lint, typecheck, tests, or deployment).

---

## Public Pages Visual Presentation Upgrade (Completed)
- **Status:** Done
- **Summary:**
  - `/services` & `/services/*`: Upgraded `app/(public)/services/page.tsx` to render visually rich `ServiceCard`s with unique, topic-matched WebP imagery for every service (zero unrelated pedestal images on partitions, retail, or OEM pages).
  - `/architects-interior-designers`: Added a 4-card visual collaboration & technical reference strip (Architectural Drawings, Material Palettes, Metalwork Details, Batch Production).
  - `/manufacturing`: Expanded representative process gallery to 6 labeled stages covering Pipe Cutting, MIG & Arc Welding, TIG Welding, Drilling & Grinding, SS Polishing, and Jigs/Assembly/Packing (clearly marked as representative, never claiming third-party facilities as SANRA property).
  - `/materials-and-finishes`: Rebuilt as a Visual Material & Finish Library covering Mild Steel, Stainless Steel, Matte Black Powder Coating, Brushed SS, Satin Finish, Mirror Finish, Natural Granite, Rubberwood, Plywood, and Project-Specific Finishes.
  - `/about`, `/knowledge`, `/knowledge/[slug]`, `/industries/[slug]`, `/b2b`, and `/contact`: Added editorial imagery, Knowledge Centre cover image support, prominent `/request-project-quote` CTAs, and consistent architectural styling while keeping original product photography untouched.
- **Testing Status:** Not executed (per instruction: do not run build, lint, typecheck, tests, or deployment).

---

## Visual Identity Upgrade: Architectural & Fabrication WebP Acquisition + Homepage Redesign (Completed)
- **Status:** Done
- **Summary:**
  - Removed repeated `sanra-pedestal-frame.webp` and `sanra-granite-dining-set.webp` usage from unrelated architectural hero, concept galleries, service pages, and manufacturing visuals while preserving them inside the furniture catalogue and table base contexts.
  - Sourced 19 commercially licensed Wikimedia Commons (`CC0`, `CC BY`, `CC BY-SA`) architectural interior, partition, shelving, retail, hospitality, welding, polishing, brushed steel, drawing, and fabrication photographs, converted locally via `sharp` to compressed WebP under `public/images/concepts/`.
  - Upgraded `ServiceCard.tsx` with large editorial imagery (`aspect-[16/10]` + `Illustrative` tag), filtered the single-chair Sulur record from homepage `PublishedProjectsPreview.tsx` without deleting its DB record, and redesigned `app/(public)/page.tsx` into the 14-section architectural visual hierarchy (`Hero → Credibility → Visual Services → Architectural Applications → Verified Projects / Design Concepts → Architects Partnership → Manufacturing → Materials & Finishes → 7-Step Process → Industries → Compact Catalogue Preview → FAQs → Quotation CTA → Footer`).
- **Testing Status:** Not executed after visual asset integration and homepage redesign (per instruction: do not run build, lint, typecheck, tests, or deployment).
- **Status:** Done (Ready for Separate Final Testing Phase)
- **Summary:**
  - Performed static inspection across all modified/created files (`git status --short`, route links, `writeAudit` signatures).
  - Fixed `writeAudit` call signature in `app/admin/(dashboard)/media/registry-actions.ts` to match `lib/admin/audit.ts`.
  - Updated all remaining `/contact#project-enquiry` links across public pages and `PortfolioShowcase.tsx` to `/request-project-quote`.
  - Generated final handover documentation: `docs/FINAL_IMPLEMENTATION_REPORT.md`, `docs/FINAL_TESTING_CHECKLIST.md`, `docs/DEPLOYMENT_CHECKLIST.md`, and `docs/OWNER_CONTENT_CHECKLIST.md`.
- **Testing Status:** Not executed (all builds, lint, typecheck, automated tests, and browser tests strictly reserved for the separate final testing phase per instructions).
- **Status:** Pending

## Stage 2A: Scalable Service Architecture (13 Service Pages) (Completed)
- **Status:** Done
- **Summary:**
  - Created modular, data-driven service catalog (`lib/services/types.ts`, `lib/services/coreServices.ts`, `lib/services/enquiryServices.ts`, `lib/services/index.ts`) covering all 7 core fabrication services and 6 drawing-based enquiry service categories.
  - Explicitly framed unverified/specialized capabilities as drawing-based enquiries subject to technical feasibility without claiming structural steel engineering, load-bearing certification, or specialist installation.
  - Built `/services` (`app/(public)/services/page.tsx`) and `/services/[slug]` (`app/(public)/services/[slug]/page.tsx`) with unique SEO metadata, `<h1>`, hero imagery, applications, materials, finishes, customisation, customer requirements, manufacturing approach, illustrative concept gallery, related verified projects (`PublishedProjectsPreview`), related services, FAQs, quotation CTA, breadcrumbs, and `Service` + `BreadcrumbList` JSON-LD.
  - Preserved `/custom-metal-fabrication` via `permanentRedirect("/services/custom-metal-fabrication")`.
  - Integrated `/services` and all 13 `/services/[slug]` routes into `app/sitemap.ts`, `app/llms.txt/route.ts`, and `app/(public)/page.tsx`.
- **Files Created / Modified:**
  - `lib/services/types.ts` (created)
  - `lib/services/coreServices.ts` (created)
  - `lib/services/enquiryServices.ts` (created)
  - `lib/services/index.ts` (created)
  - `app/(public)/services/page.tsx` (created)
  - `app/(public)/services/[slug]/page.tsx` (created)
  - `app/(public)/custom-metal-fabrication/page.tsx` (created)
  - `app/sitemap.ts` (updated)
  - `app/llms.txt/route.ts` (updated)
  - `app/(public)/page.tsx` (updated)
  - `docs/IMPLEMENTATION_PROGRESS.md` (updated)
- **Database Migrations Required:** None
- **Configuration Required:** None

---

## Stage 2B: Architects & Interior Designers Partnership Page (Completed)
- **Status:** Done
- **Summary:**
  - Built dedicated `/architects-interior-designers` route (`app/(public)/architects-interior-designers/page.tsx`) with positioning *"Your Manufacturing Partner Behind Every Design."*, covering all 16 required sections: architectural hero, partnership model, 7-step drawing-based workflow, applications, material/finish selection, prototype/sample enquiries, bulk/repeat orders, project quotations, drawing/BOQ submission, white-label enquiries (subject to agreement), confidentiality (subject to agreed terms), coordination/delivery requirements, illustrative concept gallery, verified projects (`PublishedProjectsPreview`), architect FAQs, and direct trade enquiry form.
  - Added conditional `Download Company Profile` button that remains hidden until `public/documents/sanra-company-profile.pdf` is uploaded.
  - Created `TradeEnquiryForm.tsx` and `/api/b2b/trade-enquiry/route.ts` backed by `TradeEnquirySchema` (`lib/b2b/leads.ts`) and `saveLead` (`lib/b2b/leadSave.ts`), storing structured trade enquiries in the existing `leads` table without breaking existing `CHECK` constraints.
  - Added `/architects-and-designers` permanent redirect and updated `Navbar.tsx`, `Footer.tsx`, `app/(public)/page.tsx`, `app/sitemap.ts`, and `app/llms.txt/route.ts`.
- **Files Created / Modified:**
  - `app/(public)/architects-interior-designers/page.tsx` (created)
  - `app/(public)/architects-and-designers/page.tsx` (created)
  - `components/b2b/TradeEnquiryForm.tsx` (created)
  - `app/api/b2b/trade-enquiry/route.ts` (created)
  - `lib/b2b/leads.ts` (updated)
  - `components/Navbar.tsx`, `components/Footer.tsx`, `app/(public)/page.tsx`, `app/sitemap.ts`, `app/llms.txt/route.ts` (updated)
  - `docs/IMPLEMENTATION_PROGRESS.md` (updated)
- **Database Migrations Required:** None (stored cleanly in existing `leads.details_json` as `BULK_QUOTE` until Stage 3 expands lead kinds if desired)
- **Configuration Required:** Optional: upload `public/documents/sanra-company-profile.pdf` to enable the Company Profile download button.

---

## Stage 2C: Portfolio & Projects Showcase Upgrade (Completed)
- **Status:** Done
- **Summary:**
  - Created non-destructive SQL migration `supabase/migrations/20261207120000_portfolio_projects_upgrade.sql` adding `slug`, `status` (`DRAFT`/`PUBLISHED`/`ARCHIVED`), `featured`, `project_category`, `client_name`, `client_authorized`, `client_requirements`, `scope_of_work`, `materials`, `fabrication_process`, `finish_specifications`, `cover_image_url`, `video_urls`, `media_provenance`, `verification_status`, `seo_title`, and `seo_description` to `supply_projects` with safe backfill of existing records.
  - Extended `lib/media/projects.ts` with backwards-compatible fallback so `/projects` and `/projects/[slug]` work seamlessly both before and after the migration is applied.
  - Created `lib/projects/concepts.ts` and `components/public/PortfolioShowcase.tsx` separating **A. Verified Completed Projects** from **B. Design Concepts & Application Inspiration**, with 8 category filters and clear illustrative labeling.
  - Rebuilt `app/(public)/projects/page.tsx` and created `app/(public)/projects/[slug]/page.tsx` with full technical specifications, authorized-only client name display, image/video galleries, related services/projects, breadcrumbs, and SEO metadata.
  - Integrated `/projects/[slug]` into `app/sitemap.ts`.
- **Files Created / Modified:**
  - `supabase/migrations/20261207120000_portfolio_projects_upgrade.sql` (created — not executed against production)
  - `lib/projects/concepts.ts` (created)
  - `lib/media/projects.ts` (updated)
  - `components/public/PortfolioShowcase.tsx` (created)
  - `app/(public)/projects/page.tsx` (rebuilt)
  - `app/(public)/projects/[slug]/page.tsx` (created)
  - `app/sitemap.ts` (updated)
  - `docs/IMPLEMENTATION_PROGRESS.md` (updated)
- **Database Migrations Required:** `supabase/migrations/20261207120000_portfolio_projects_upgrade.sql` (when ready to apply)
- **Configuration Required:** None

---

## Stage 2D: Corporate Credibility Pages (`/about`, `/manufacturing`, `/materials-and-finishes`) (Completed)
- **Status:** Done
- **Summary:**
  - Built `/about`, `/manufacturing` (including verified in-house processes, clearly separated coordinated/external processes, 7-step visual workflow, representative media with automatic replacement controls in `lib/media/factoryMedia.ts`, and `#factory-visit` section), and `/materials-and-finishes` (Mild Steel, Stainless Steel, Natural Granite, Rubberwood, Plywood, and project-specific materials + finish comparison).
  - Integrated `/about`, `/manufacturing`, and `/materials-and-finishes` into `app/sitemap.ts` and `app/llms.txt/route.ts` (already linked in `Navbar.tsx` and `Footer.tsx`).
  - Zero fabricated claims (no ISO certificates, CNC/laser machines, factory area, worker counts, monthly capacity, client counts, testing certificates, or unverified warranty durations).
- **Discrepancies Flagged for Owner Confirmation:**
  1. `app/(public)/b2b/page.tsx` (line 58) still displays `"3-Yr welding warranty on qualifying MS frames"`, whereas `lib/company.ts` (`WARRANTY_TERMS`) references `"the warranty period stated on this certificate"`. Confirm whether "3-Yr welding warranty" should be retained on `/b2b` or standardized to certificate-defined terms.
  2. `COMPANY_GSTIN` and `GOOGLE_MAPS_URL` in `lib/company.ts` depend on environment variables and are not hardcoded; confirm production env values.
- **Files Created / Modified:**
  - `lib/media/factoryMedia.ts` (created)
  - `app/(public)/about/page.tsx` (created)
  - `app/(public)/manufacturing/page.tsx` (created)
  - `app/(public)/materials-and-finishes/page.tsx` (created)
  - `app/sitemap.ts`, `app/llms.txt/route.ts` (updated)
  - `docs/IMPLEMENTATION_PROGRESS.md` (updated)
- **Database Migrations Required:** None
- **Configuration Required:** Optional: place authentic factory photos at `public/images/factory/{workshop-overview,welding-jigs,finishing-dispatch}.webp` to automatically replace temporary representative visuals.

---

## Stage 2E: Visual Media System & Centralised Media Registry (Completed)
- **Status:** Done
- **Summary:**
  - Created non-destructive migration `supabase/migrations/20261207130000_media_asset_registry.sql` (`public.media_assets` table) supporting `IMAGE` and `VIDEO` slots, focal points, alt text, captions, section/service/project assignments, provenance metadata, and replacement statuses (`TEMPORARY_STOCK`, `AI_CONCEPT`, `ORIGINAL_COMPANY_MEDIA`, `VERIFIED_PROJECT_MEDIA`, `REPLACEMENT_REQUIRED`).
  - Built `lib/media/registry.ts` with backwards-compatible local fallback (using verified existing local assets, zero broken URLs after the `image-generator` service returned HTTP 503 capacity unavailable).
  - Built `components/public/MediaVideoPlayer.tsx` (click-to-play, poster support, muted playback, no audio autoplay, `prefers-reduced-motion` friendly).
  - Integrated `MediaRegistryManager.tsx` and `registry-actions.ts` into `app/admin/(dashboard)/media/page.tsx` so administrators can replace media, edit alt/captions/focal points, assign sections, and update replacement statuses without code edits.
  - Created `docs/MEDIA_SOURCES.md` and `docs/MEDIA_REPLACEMENT_GUIDE.md`.
- **Files Created / Modified:**
  - `supabase/migrations/20261207130000_media_asset_registry.sql` (created — not executed against production)
  - `lib/media/registry.ts` (created)
  - `components/public/MediaVideoPlayer.tsx` (created)
  - `app/admin/(dashboard)/media/registry-actions.ts` (created)
  - `components/admin/MediaRegistryManager.tsx` (created)
  - `app/admin/(dashboard)/media/page.tsx` (updated)
  - `docs/MEDIA_SOURCES.md` (created)
  - `docs/MEDIA_REPLACEMENT_GUIDE.md` (created)
  - `docs/IMPLEMENTATION_PROGRESS.md` (updated)
- **Database Migrations Required:** `supabase/migrations/20261207130000_media_asset_registry.sql` (when ready to apply)
- **Configuration Required:** None

---

## Stage 3: B2B Project Enquiry & Lead Generation System (`/request-project-quote`) (Completed)
- **Status:** Done
- **Summary:**
  - Created non-destructive migration `supabase/migrations/20261207140000_project_enquiries_and_leads.sql` provisioning the private `project-enquiries` storage bucket and `public.project_enquiries` table with all 10 lead statuses (`New`, `Contacted`, `Requirement Review`, `Quotation Preparation`, `Quotation Sent`, `Negotiation`, `Confirmed`, `In Production`, `Completed`, `Lost`), staff assignment, follow-up date, notes, estimated value, quotation status, and UTM/source attribution.
  - Built 4-step mobile-friendly `ProjectQuoteWizard.tsx` at `/request-project-quote` (`app/(public)/request-project-quote/page.tsx`) with unique enquiry reference (`SLQ-YYYYMM-XXXX`), duplicate submission protection (`submissionToken`), honeypot spam check, IP rate limiting, file type/size validation, private storage upload, and graceful fallback into `leads` if the migration is not yet applied.
  - Added configurable email notification hook (`RESEND_API_KEY` + `ENQUIRY_NOTIFY_EMAIL` when configured) and WhatsApp Factory Desk handoff URL (`lib/b2b/notifications.ts`) without requiring paid WhatsApp APIs.
  - Built authorized admin file download route (`/api/admin/project-enquiries/[id]/file`) and extended `/admin/leads` with `ProjectEnquiriesPanel.tsx` and `project-actions.ts`.
  - Connected `/request-project-quote` CTAs across `Navbar.tsx`, homepage, `/services`, `/services/[slug]`, `sitemap.ts`, and `llms.txt/route.ts`.
- **Files Created / Modified:**
  - `supabase/migrations/20261207140000_project_enquiries_and_leads.sql` (created — not executed against production)
  - `lib/b2b/projectEnquiry.ts`, `lib/b2b/notifications.ts` (created)
  - `app/api/b2b/project-enquiry/route.ts`, `app/api/admin/project-enquiries/[id]/file/route.ts` (created)
  - `components/b2b/ProjectQuoteWizard.tsx`, `app/(public)/request-project-quote/page.tsx` (created)
  - `app/admin/(dashboard)/leads/project-actions.ts`, `components/admin/ProjectEnquiriesPanel.tsx`, `app/admin/(dashboard)/leads/page.tsx` (created/updated)
  - `components/Navbar.tsx`, `app/(public)/page.tsx`, `app/(public)/services/page.tsx`, `app/(public)/services/[slug]/page.tsx`, `app/sitemap.ts`, `app/llms.txt/route.ts` (updated)
  - `docs/IMPLEMENTATION_PROGRESS.md` (updated)
- **Database Migrations Required:** `supabase/migrations/20261207140000_project_enquiries_and_leads.sql` (when ready to apply)
- **Configuration Required:** Optional for email notifications: set `RESEND_API_KEY`, `RESEND_FROM_EMAIL`, and `ENQUIRY_NOTIFY_EMAIL` in environment variables.

---

## Stage 3B: Admin Manufacturing CMS & B2B Lead Management Upgrade (Completed)
- **Status:** Done
- **Summary:**
  - Created additive, reversible migration `supabase/migrations/20261207150000_cms_and_knowledge_centre.sql` adding `public.cms_sections` (Draft/Published CMS for Homepage, Services, Pages, Design Concepts, Materials & Finishes, FAQs, Company Profile, Website Settings) and `public.knowledge_articles` (Blog & Knowledge Centre).
  - Upgraded Admin Dashboard Overview (`app/admin/(dashboard)/page.tsx`) with live database metrics only: Total enquiries, New project enquiries, Qualified leads, Architect/Designer leads, Quotations sent, Confirmed projects, Calculable conversion rate, Enquiry sources, Upcoming follow-ups, Recent activity, and Media Replacement counts.
  - Built 10-stage Lead Pipeline (`app/admin/(dashboard)/pipeline/page.tsx`).
  - Built Website CMS Studio (`/admin/cms`) with Draft/Published workflow, SEO title/meta/OG editing, section ordering, and audit logging.
  - Built Blog & Knowledge Centre (`/admin/knowledge` + public `/knowledge` and `/knowledge/[slug]`).
  - Added Temporary Media Replacement Dashboard summary inside `MediaRegistryManager.tsx` (`/admin/media`).
  - Updated `AdminShell.tsx` navigation while preserving all existing admin routes, roles, products, quotes, orders, and records.
- **Files Created / Modified:**
  - `supabase/migrations/20261207150000_cms_and_knowledge_centre.sql` (created — not executed against production)
  - `lib/cms/contentService.ts` (created)
  - `app/admin/(dashboard)/page.tsx` (upgraded)
  - `app/admin/(dashboard)/pipeline/page.tsx` (created)
  - `app/admin/(dashboard)/cms/actions.ts`, `components/admin/CmsManager.tsx`, `app/admin/(dashboard)/cms/page.tsx` (created)
  - `app/admin/(dashboard)/knowledge/actions.ts`, `components/admin/KnowledgeManager.tsx`, `app/admin/(dashboard)/knowledge/page.tsx` (created)
  - `app/(public)/knowledge/page.tsx`, `app/(public)/knowledge/[slug]/page.tsx` (created)
  - `components/admin/MediaRegistryManager.tsx`, `components/admin/AdminShell.tsx` (updated)
  - `docs/IMPLEMENTATION_PROGRESS.md` (updated)
- **Database Migrations Required:** `supabase/migrations/20261207150000_cms_and_knowledge_centre.sql` (when ready to apply)
- **Configuration Required:** None

---

## Stage 4: Technical SEO, Structured Data & Local Search Alignment (Completed)
- **Status:** Done
- **Summary:**
  - Conducted static SEO audit across `app/layout.tsx`, `lib/seo/structuredData.ts`, `app/robots.ts`, `app/sitemap.ts`, `app/llms.txt/route.ts`, `lib/seo/industries.ts`, and `app/(public)/not-found.tsx`.
  - Updated `buildOrganizationJsonLd()` `knowsAbout` and `app/layout.tsx` keywords to reflect Coimbatore & India custom metal fabrication, architectural metalwork, commercial furniture, and OEM capabilities without any fabricated reviews, ratings, or certifications.
  - Added `buildArticleJsonLd()` and integrated `Article` + `BreadcrumbList` JSON-LD into `/knowledge/[slug]`.
  - Added `builders-and-contractors` and `retail-and-oem-brands` to `lib/seo/industries.ts`.
  - Added `/knowledge` and published `/knowledge/[slug]` articles to `app/sitemap.ts` and `app/llms.txt/route.ts`.
  - Refined `app/(public)/not-found.tsx` custom 404 page with architectural styling and internal links.
  - Created `docs/TECHNICAL_SEO_IMPLEMENTATION.md`, `docs/LOCAL_SEO_CHECKLIST.md`, and `docs/SEARCH_CONSOLE_SETUP.md`.
- **Files Created / Modified:**
  - `lib/seo/structuredData.ts` (updated)
  - `app/layout.tsx` (updated)
  - `lib/seo/industries.ts` (updated)
  - `app/(public)/knowledge/[slug]/page.tsx` (updated)
  - `app/sitemap.ts`, `app/llms.txt/route.ts` (updated)
  - `app/(public)/not-found.tsx` (updated)
  - `docs/TECHNICAL_SEO_IMPLEMENTATION.md` (created)
  - `docs/LOCAL_SEO_CHECKLIST.md` (created)
  - `docs/SEARCH_CONSOLE_SETUP.md` (created)
  - `docs/IMPLEMENTATION_PROGRESS.md` (updated)
- **Database Migrations Required:** None
- **Configuration Required:** Verify `NEXT_PUBLIC_GSC_VERIFICATION`, `NEXT_PUBLIC_BING_VERIFICATION`, and `GOOGLE_MAPS_URL` in production environment variables.

---

## Stage 4B: AI Search Visibility (AEO/GEO) & Knowledge Centre (Completed)
- **Status:** Done
- **Summary:**
  - Verified `app/robots.ts` allows `Googlebot`, `Bingbot`, `OAI-SearchBot`, and `PerplexityBot` while preserving the owner's `GPTBot` (`Disallow: /`) AI training crawler preference.
  - Kept `app/llms.txt/route.ts` strictly informational with verified company identity and canonical routes (no ranking/citation guarantees claimed).
  - Extended `knowledge_articles` schema, `lib/cms/contentService.ts`, and `KnowledgeManager.tsx` with Author, Technical Reviewer, Sources/Attribution, Publication Date, and the 7 Knowledge Centre categories (`Steel Materials`, `Architectural Metalwork`, `Custom Fabrication`, `Furniture Manufacturing`, `Architect Resources`, `Commercial Project Planning`, `Finishing and Maintenance`).
  - Created `lib/cms/knowledgeSeed.ts` with 12 original, practical, technically responsible articles kept in `DRAFT` status until owner/technical verification, plus a one-click `Sync 12 Draft Articles` action in `/admin/knowledge`.
  - Created downloadable Architect Project Brief Checklist (`/api/resources/project-brief-checklist`) and integrated Knowledge Centre links across `/knowledge`, `/architects-interior-designers`, and `/services/[slug]`.
- **Files Created / Modified:**
  - `lib/cms/knowledgeSeed.ts` (created)
  - `app/api/resources/project-brief-checklist/route.ts` (created)
  - `supabase/migrations/20261207150000_cms_and_knowledge_centre.sql` (updated)
  - `lib/cms/contentService.ts`, `app/admin/(dashboard)/knowledge/actions.ts`, `components/admin/KnowledgeManager.tsx` (updated)
  - `app/(public)/knowledge/page.tsx`, `app/(public)/knowledge/[slug]/page.tsx`, `app/(public)/architects-interior-designers/page.tsx`, `app/(public)/services/[slug]/page.tsx` (updated)
  - `docs/IMPLEMENTATION_PROGRESS.md` (updated)
- **Database Migrations Required:** `supabase/migrations/20261207150000_cms_and_knowledge_centre.sql` (already queued from Stage 3B)
- **Configuration Required:** None

---

## Stage 5: Performance, Mobile UX, Accessibility, Security & Analytics (Completed)
- **Status:** Done
- **Summary:**
  - **Performance & Caching:** Added `s-maxage=3600, stale-while-revalidate=86400` cache headers in `next.config.ts` for `/services`, `/services/:path*`, `/architects-interior-designers`, `/manufacturing`, `/materials-and-finishes`, `/about`, `/knowledge`, `/knowledge/:path*`, and `/request-project-quote`. Kept public pages as Server Components, using `MediaVideoPlayer.tsx` (click-to-play, poster support, no audio autoplay) and `next/image` with explicit aspect ratios.
  - **Performance Targets (Unmeasured — Reserved for Final Validation):** LCP < 2.5s, INP < 200ms, CLS < 0.1, zero unnecessary client hydration on static editorial pages.
  - **Mobile UX & Accessibility:** Enforced `min-h-[44px]` tap targets on `PortfolioShowcase.tsx` category filter buttons, semantic landmarks/headings, `focus-visible` outlines, `prefers-reduced-motion` compliance, and clear error/validation feedback.
  - **Security:** Verified RLS + `service_role`-only access across `supply_projects`, `media_assets`, `project_enquiries`, `cms_sections`, and `knowledge_articles`; private `project-enquiries` storage bucket; admin-only file download route (`/api/admin/project-enquiries/[id]/file`); IP rate limiting, honeypot, and duplicate submission protection on `/api/b2b/project-enquiry`.
  - **Privacy-Safe Analytics:** Extended `lib/analytics.ts` and `AnalyticsTracker.tsx` with `project_enquiry_started`, `project_enquiry_submitted`, `architect_partnership_enquiry`, `whatsapp_click`, `call_click`, `email_click`, `catalog_download`, `company_profile_download`, `service_viewed`, `project_viewed`, and `factory_visit_requested` (preserving UTM attribution without sending PII or drawing filenames), and updated `next.config.ts` CSP for GA4.
- **Files Created / Modified:**
  - `lib/analytics.ts` (updated)
  - `components/public/AnalyticsTracker.tsx` (updated)
  - `components/public/PageViewEvent.tsx` (created)
  - `components/b2b/ProjectQuoteWizard.tsx`, `components/b2b/TradeEnquiryForm.tsx` (updated)
  - `app/(public)/services/[slug]/page.tsx`, `app/(public)/projects/[slug]/page.tsx` (updated)
  - `components/public/PortfolioShowcase.tsx` (updated)
  - `next.config.ts` (updated)
  - `docs/IMPLEMENTATION_PROGRESS.md` (updated)
- **Database Migrations Required:** None
- **Configuration Required:** Set `NEXT_PUBLIC_GA_ID` in environment variables when ready to enable GA4 tracking.

---

## Final Implementation-Only Refinement & Handover (Completed)
- **Status:** Done (Ready for Separate Final Testing Phase)
- **Summary:**
  - Verified all 19 `/images/concepts/*.webp` paths referenced in code exist on disk in `public/images/concepts/`.
  - Created `docs/VISUAL_TRANSFORMATION_REPORT.md`, `docs/MEDIA_REPLACEMENT_CHECKLIST.md`, `docs/OWNER_CONFIRMATION_REQUIRED.md`, and updated `docs/FINAL_TESTING_CHECKLIST.md`.
- **Testing Status:** Not executed (per instruction: do not run `npm build`, `npm test`, `lint`, `typecheck`, dev server, browser automation, or deployment).

---

## Focused Static SEO & Image SEO Audit (Completed)
- **Status:** Done
- **Summary:**
  - Updated homepage & root layout SEO title (`Custom Metal Fabrication Coimbatore | SANRA LIVING`) and meta description (`Custom MS and stainless steel fabrication, architectural metalwork and commercial furniture manufacturing for architects and interior designers in Coimbatore.`), and removed meta `keywords` reliance in `app/layout.tsx`.
  - Composed a new `1200x630` architectural `public/og-default.png` preserving the original SANRA LIVING logo.
  - Renamed key concept WebP files to descriptive SEO filenames (`architectural-steel-glass-partition.webp`, `custom-retail-metal-display-fixture.webp`, `brushed-stainless-steel-finish.webp`, `metal-fabrication-welding-process.webp`) and updated all references and `docs/MEDIA_SOURCES.md`.
  - Added 5 focused architectural/Coimbatore draft articles to `lib/cms/knowledgeSeed.ts` (all kept in `DRAFT` status) and updated `docs/TECHNICAL_SEO_IMPLEMENTATION.md` and `docs/SEARCH_CONSOLE_SETUP.md` with the post-deployment indexing checklist.
- **Testing Status:** Not executed (per instruction: do not run tests, builds, linting, typechecking, or deployment).

---

## Content Accuracy & Conversion Pass (Completed)
- **Status:** Done
- **Summary:**
  1. **Company Experience:** Verified zero unconfirmed years-in-business claims remain across the codebase.
  2. **Manufacturing Claims:** Updated `lib/services/coreServices.ts` to clarify powder coating is coordinated finishing while SS brushing/polishing, pipe cutting, welding, jigging, assembly, and packing are in-house.
  3. **Structural Fabrication:** Clarified that architectural metalwork packages are drawing-based enquiries subject to technical feasibility and client-supplied engineering approvals where applicable.
  4. **Project Portfolio:** Sulur single-chair project preserved in DB and `/projects`, excluded from homepage featured presentation.
  5. **Furniture Catalogue:** Made homepage `dynamicCatalogueLinks` conditional on actual published DB products (`CHAIR`, `TABLE`, `granite`, `product_sets`), and upgraded empty states on `/sets` and `/collections/[slug]` with custom manufacturing enquiry CTAs (`/request-project-quote`).
  6. **Warranty:** Standardized `/b2b` to product-specific warranty terms stated per product and official certificate (removing conflicting `"3-Yr welding warranty"` summary claim).
  7. **Architect Resources:** Updated `/b2b` and homepage to display `"Request CAD References"` instead of `"Download"` when `cad_files` is empty.
  8. **Privacy Policy:** Rewrote `app/(public)/privacy/page.tsx` with a structured draft covering enquiry data, private Supabase Storage for client drawings/BOQs, privacy-safe analytics, retention, and owner/legal review notice.
  9. **Conversion:** Prioritized `/request-project-quote`, sample requests, factory visits, and page-relevant WhatsApp messages.
- **Testing Status:** Not executed (per instruction: do not run build, lint, typecheck, tests, or deployment).

---

## Website Visuals Module Upgrade (Completed)
- **Status:** Done
- **Summary:**
  - Created additive migration `supabase/migrations/20261208120000_website_visuals_upgrade.sql` provisioning `sanra-marketing-media` bucket (public read, service-role write) and extending `public.media_assets` with `mobile_asset_url`, `previous_*` version restore columns, `provenance_type` (all 6 provenance types), and `replaced_at`.
  - Extended `lib/media/registry.ts` with 21 mapped media slots across Homepage, Services, Applications, Concepts, Architects, Manufacturing, Materials, About, Industries, Knowledge Centre, Social OG, and Fabrication Video, plus `getCachedWebsiteVisualsMap()` and `resolveVisualSlot()`.
  - Upgraded `/admin/media` (`Website Visuals` in `AdminShell.tsx`) with live image/video previews, direct desktop/mobile/poster file uploads via `sharp` WebP optimization, catalogue product protection guard, `Restore Previous Version`, 4 dashboard filter cards (`Total Temporary Assets`, `Original Company Assets`, `Assets Requiring Replacement`, `Recently Replaced Assets`), and instant `revalidateTag("sanra-website-visuals")` cache invalidation.
  - Connected `app/(public)/page.tsx` and `app/(public)/manufacturing/page.tsx` (including click-to-play `MediaVideoPlayer`) to the Website Visuals cache.
- **Database Migrations Required:** `supabase/migrations/20261208120000_website_visuals_upgrade.sql` (not executed against production).
- **Testing Status:** Not executed (per instruction: do not run build, lint, typecheck, tests, or deployment).

---

## Public Pages Visual Presentation Upgrade (Completed)
- **Status:** Done
- **Summary:**
  - `/services` & `/services/*`: Upgraded `app/(public)/services/page.tsx` to render visually rich `ServiceCard`s with unique, topic-matched WebP imagery for every service (zero unrelated pedestal images on partitions, retail, or OEM pages).
  - `/architects-interior-designers`: Added a 4-card visual collaboration & technical reference strip (Architectural Drawings, Material Palettes, Metalwork Details, Batch Production).
  - `/manufacturing`: Expanded representative process gallery to 6 labeled stages covering Pipe Cutting, MIG & Arc Welding, TIG Welding, Drilling & Grinding, SS Polishing, and Jigs/Assembly/Packing (clearly marked as representative, never claiming third-party facilities as SANRA property).
  - `/materials-and-finishes`: Rebuilt as a Visual Material & Finish Library covering Mild Steel, Stainless Steel, Matte Black Powder Coating, Brushed SS, Satin Finish, Mirror Finish, Natural Granite, Rubberwood, Plywood, and Project-Specific Finishes.
  - `/about`, `/knowledge`, `/knowledge/[slug]`, `/industries/[slug]`, `/b2b`, and `/contact`: Added editorial imagery, Knowledge Centre cover image support, prominent `/request-project-quote` CTAs, and consistent architectural styling while keeping original product photography untouched.
- **Testing Status:** Not executed (per instruction: do not run build, lint, typecheck, tests, or deployment).

---

## Visual Identity Upgrade: Architectural & Fabrication WebP Acquisition + Homepage Redesign (Completed)
- **Status:** Done
- **Summary:**
  - Removed repeated `sanra-pedestal-frame.webp` and `sanra-granite-dining-set.webp` usage from unrelated architectural hero, concept galleries, service pages, and manufacturing visuals while preserving them inside the furniture catalogue and table base contexts.
  - Sourced 19 commercially licensed Wikimedia Commons (`CC0`, `CC BY`, `CC BY-SA`) architectural interior, partition, shelving, retail, hospitality, welding, polishing, brushed steel, drawing, and fabrication photographs, converted locally via `sharp` to compressed WebP under `public/images/concepts/`.
  - Upgraded `ServiceCard.tsx` with large editorial imagery (`aspect-[16/10]` + `Illustrative` tag), filtered the single-chair Sulur record from homepage `PublishedProjectsPreview.tsx` without deleting its DB record, and redesigned `app/(public)/page.tsx` into the 14-section architectural visual hierarchy (`Hero → Credibility → Visual Services → Architectural Applications → Verified Projects / Design Concepts → Architects Partnership → Manufacturing → Materials & Finishes → 7-Step Process → Industries → Compact Catalogue Preview → FAQs → Quotation CTA → Footer`).
- **Testing Status:** Not executed after visual asset integration and homepage redesign (per instruction: do not run build, lint, typecheck, tests, or deployment).
- **Status:** Done (Ready for Separate Final Testing Phase)
- **Summary:**
  - Performed static inspection across all modified/created files (`git status --short`, route links, `writeAudit` signatures).
  - Fixed `writeAudit` call signature in `app/admin/(dashboard)/media/registry-actions.ts` to match `lib/admin/audit.ts`.
  - Updated all remaining `/contact#project-enquiry` links across public pages and `PortfolioShowcase.tsx` to `/request-project-quote`.
  - Generated final handover documentation: `docs/FINAL_IMPLEMENTATION_REPORT.md`, `docs/FINAL_TESTING_CHECKLIST.md`, `docs/DEPLOYMENT_CHECKLIST.md`, and `docs/OWNER_CONTENT_CHECKLIST.md`.
- **Testing Status:** Not executed (all builds, lint, typecheck, automated tests, and browser tests strictly reserved for the separate final testing phase per instructions).
- **Status:** Pending

## Stage 2E: Visual Media System & Centralised Media Registry (Completed)
- **Status:** Done
- **Summary:**
  - Created non-destructive migration `supabase/migrations/20261207130000_media_asset_registry.sql` (`public.media_assets` table) supporting `IMAGE` and `VIDEO` slots, focal points, alt text, captions, section/service/project assignments, provenance metadata, and replacement statuses (`TEMPORARY_STOCK`, `AI_CONCEPT`, `ORIGINAL_COMPANY_MEDIA`, `VERIFIED_PROJECT_MEDIA`, `REPLACEMENT_REQUIRED`).
  - Built `lib/media/registry.ts` with backwards-compatible local fallback (using verified existing local assets, zero broken URLs after the `image-generator` service returned HTTP 503 capacity unavailable).
  - Built `components/public/MediaVideoPlayer.tsx` (click-to-play, poster support, muted playback, no audio autoplay, `prefers-reduced-motion` friendly).
  - Integrated `MediaRegistryManager.tsx` and `registry-actions.ts` into `app/admin/(dashboard)/media/page.tsx` so administrators can replace media, edit alt/captions/focal points, assign sections, and update replacement statuses without code edits.
  - Created `docs/MEDIA_SOURCES.md` and `docs/MEDIA_REPLACEMENT_GUIDE.md`.
- **Files Created / Modified:**
  - `supabase/migrations/20261207130000_media_asset_registry.sql` (created — not executed against production)
  - `lib/media/registry.ts` (created)
  - `components/public/MediaVideoPlayer.tsx` (created)
  - `app/admin/(dashboard)/media/registry-actions.ts` (created)
  - `components/admin/MediaRegistryManager.tsx` (created)
  - `app/admin/(dashboard)/media/page.tsx` (updated)
  - `docs/MEDIA_SOURCES.md` (created)
  - `docs/MEDIA_REPLACEMENT_GUIDE.md` (created)
  - `docs/IMPLEMENTATION_PROGRESS.md` (updated)
- **Database Migrations Required:** `supabase/migrations/20261207130000_media_asset_registry.sql` (when ready to apply)
- **Configuration Required:** None

---

## Stage 3: B2B Project Enquiry & Lead Generation System (`/request-project-quote`) (Completed)
- **Status:** Done
- **Summary:**
  - Created non-destructive migration `supabase/migrations/20261207140000_project_enquiries_and_leads.sql` provisioning the private `project-enquiries` storage bucket and `public.project_enquiries` table with all 10 lead statuses (`New`, `Contacted`, `Requirement Review`, `Quotation Preparation`, `Quotation Sent`, `Negotiation`, `Confirmed`, `In Production`, `Completed`, `Lost`), staff assignment, follow-up date, notes, estimated value, quotation status, and UTM/source attribution.
  - Built 4-step mobile-friendly `ProjectQuoteWizard.tsx` at `/request-project-quote` (`app/(public)/request-project-quote/page.tsx`) with unique enquiry reference (`SLQ-YYYYMM-XXXX`), duplicate submission protection (`submissionToken`), honeypot spam check, IP rate limiting, file type/size validation, private storage upload, and graceful fallback into `leads` if the migration is not yet applied.
  - Added configurable email notification hook (`RESEND_API_KEY` + `ENQUIRY_NOTIFY_EMAIL` when configured) and WhatsApp Factory Desk handoff URL (`lib/b2b/notifications.ts`) without requiring paid WhatsApp APIs.
  - Built authorized admin file download route (`/api/admin/project-enquiries/[id]/file`) and extended `/admin/leads` with `ProjectEnquiriesPanel.tsx` and `project-actions.ts`.
  - Connected `/request-project-quote` CTAs across `Navbar.tsx`, homepage, `/services`, `/services/[slug]`, `sitemap.ts`, and `llms.txt/route.ts`.
- **Files Created / Modified:**
  - `supabase/migrations/20261207140000_project_enquiries_and_leads.sql` (created — not executed against production)
  - `lib/b2b/projectEnquiry.ts`, `lib/b2b/notifications.ts` (created)
  - `app/api/b2b/project-enquiry/route.ts`, `app/api/admin/project-enquiries/[id]/file/route.ts` (created)
  - `components/b2b/ProjectQuoteWizard.tsx`, `app/(public)/request-project-quote/page.tsx` (created)
  - `app/admin/(dashboard)/leads/project-actions.ts`, `components/admin/ProjectEnquiriesPanel.tsx`, `app/admin/(dashboard)/leads/page.tsx` (created/updated)
  - `components/Navbar.tsx`, `app/(public)/page.tsx`, `app/(public)/services/page.tsx`, `app/(public)/services/[slug]/page.tsx`, `app/sitemap.ts`, `app/llms.txt/route.ts` (updated)
  - `docs/IMPLEMENTATION_PROGRESS.md` (updated)
- **Database Migrations Required:** `supabase/migrations/20261207140000_project_enquiries_and_leads.sql` (when ready to apply)
- **Configuration Required:** Optional for email notifications: set `RESEND_API_KEY`, `RESEND_FROM_EMAIL`, and `ENQUIRY_NOTIFY_EMAIL` in environment variables.

---

## Stage 3B: Admin Manufacturing CMS & B2B Lead Management Upgrade (Completed)
- **Status:** Done
- **Summary:**
  - Created additive, reversible migration `supabase/migrations/20261207150000_cms_and_knowledge_centre.sql` adding `public.cms_sections` (Draft/Published CMS for Homepage, Services, Pages, Design Concepts, Materials & Finishes, FAQs, Company Profile, Website Settings) and `public.knowledge_articles` (Blog & Knowledge Centre).
  - Upgraded Admin Dashboard Overview (`app/admin/(dashboard)/page.tsx`) with live database metrics only: Total enquiries, New project enquiries, Qualified leads, Architect/Designer leads, Quotations sent, Confirmed projects, Calculable conversion rate, Enquiry sources, Upcoming follow-ups, Recent activity, and Media Replacement counts.
  - Built 10-stage Lead Pipeline (`app/admin/(dashboard)/pipeline/page.tsx`).
  - Built Website CMS Studio (`/admin/cms`) with Draft/Published workflow, SEO title/meta/OG editing, section ordering, and audit logging.
  - Built Blog & Knowledge Centre (`/admin/knowledge` + public `/knowledge` and `/knowledge/[slug]`).
  - Added Temporary Media Replacement Dashboard summary inside `MediaRegistryManager.tsx` (`/admin/media`).
  - Updated `AdminShell.tsx` navigation while preserving all existing admin routes, roles, products, quotes, orders, and records.
- **Files Created / Modified:**
  - `supabase/migrations/20261207150000_cms_and_knowledge_centre.sql` (created — not executed against production)
  - `lib/cms/contentService.ts` (created)
  - `app/admin/(dashboard)/page.tsx` (upgraded)
  - `app/admin/(dashboard)/pipeline/page.tsx` (created)
  - `app/admin/(dashboard)/cms/actions.ts`, `components/admin/CmsManager.tsx`, `app/admin/(dashboard)/cms/page.tsx` (created)
  - `app/admin/(dashboard)/knowledge/actions.ts`, `components/admin/KnowledgeManager.tsx`, `app/admin/(dashboard)/knowledge/page.tsx` (created)
  - `app/(public)/knowledge/page.tsx`, `app/(public)/knowledge/[slug]/page.tsx` (created)
  - `components/admin/MediaRegistryManager.tsx`, `components/admin/AdminShell.tsx` (updated)
  - `docs/IMPLEMENTATION_PROGRESS.md` (updated)
- **Database Migrations Required:** `supabase/migrations/20261207150000_cms_and_knowledge_centre.sql` (when ready to apply)
- **Configuration Required:** None

---

## Stage 4: Technical SEO, Structured Data & Local Search Alignment (Completed)
- **Status:** Done
- **Summary:**
  - Conducted static SEO audit across `app/layout.tsx`, `lib/seo/structuredData.ts`, `app/robots.ts`, `app/sitemap.ts`, `app/llms.txt/route.ts`, `lib/seo/industries.ts`, and `app/(public)/not-found.tsx`.
  - Updated `buildOrganizationJsonLd()` `knowsAbout` and `app/layout.tsx` keywords to reflect Coimbatore & India custom metal fabrication, architectural metalwork, commercial furniture, and OEM capabilities without any fabricated reviews, ratings, or certifications.
  - Added `buildArticleJsonLd()` and integrated `Article` + `BreadcrumbList` JSON-LD into `/knowledge/[slug]`.
  - Added `builders-and-contractors` and `retail-and-oem-brands` to `lib/seo/industries.ts`.
  - Added `/knowledge` and published `/knowledge/[slug]` articles to `app/sitemap.ts` and `app/llms.txt/route.ts`.
  - Refined `app/(public)/not-found.tsx` custom 404 page with architectural styling and internal links.
  - Created `docs/TECHNICAL_SEO_IMPLEMENTATION.md`, `docs/LOCAL_SEO_CHECKLIST.md`, and `docs/SEARCH_CONSOLE_SETUP.md`.
- **Files Created / Modified:**
  - `lib/seo/structuredData.ts` (updated)
  - `app/layout.tsx` (updated)
  - `lib/seo/industries.ts` (updated)
  - `app/(public)/knowledge/[slug]/page.tsx` (updated)
  - `app/sitemap.ts`, `app/llms.txt/route.ts` (updated)
  - `app/(public)/not-found.tsx` (updated)
  - `docs/TECHNICAL_SEO_IMPLEMENTATION.md` (created)
  - `docs/LOCAL_SEO_CHECKLIST.md` (created)
  - `docs/SEARCH_CONSOLE_SETUP.md` (created)
  - `docs/IMPLEMENTATION_PROGRESS.md` (updated)
- **Database Migrations Required:** None
- **Configuration Required:** Verify `NEXT_PUBLIC_GSC_VERIFICATION`, `NEXT_PUBLIC_BING_VERIFICATION`, and `GOOGLE_MAPS_URL` in production environment variables.

---

## Stage 4B: AI Search Visibility (AEO/GEO) & Knowledge Centre (Completed)
- **Status:** Done
- **Summary:**
  - Verified `app/robots.ts` allows `Googlebot`, `Bingbot`, `OAI-SearchBot`, and `PerplexityBot` while preserving the owner's `GPTBot` (`Disallow: /`) AI training crawler preference.
  - Kept `app/llms.txt/route.ts` strictly informational with verified company identity and canonical routes (no ranking/citation guarantees claimed).
  - Extended `knowledge_articles` schema, `lib/cms/contentService.ts`, and `KnowledgeManager.tsx` with Author, Technical Reviewer, Sources/Attribution, Publication Date, and the 7 Knowledge Centre categories (`Steel Materials`, `Architectural Metalwork`, `Custom Fabrication`, `Furniture Manufacturing`, `Architect Resources`, `Commercial Project Planning`, `Finishing and Maintenance`).
  - Created `lib/cms/knowledgeSeed.ts` with 12 original, practical, technically responsible articles kept in `DRAFT` status until owner/technical verification, plus a one-click `Sync 12 Draft Articles` action in `/admin/knowledge`.
  - Created downloadable Architect Project Brief Checklist (`/api/resources/project-brief-checklist`) and integrated Knowledge Centre links across `/knowledge`, `/architects-interior-designers`, and `/services/[slug]`.
- **Files Created / Modified:**
  - `lib/cms/knowledgeSeed.ts` (created)
  - `app/api/resources/project-brief-checklist/route.ts` (created)
  - `supabase/migrations/20261207150000_cms_and_knowledge_centre.sql` (updated)
  - `lib/cms/contentService.ts`, `app/admin/(dashboard)/knowledge/actions.ts`, `components/admin/KnowledgeManager.tsx` (updated)
  - `app/(public)/knowledge/page.tsx`, `app/(public)/knowledge/[slug]/page.tsx`, `app/(public)/architects-interior-designers/page.tsx`, `app/(public)/services/[slug]/page.tsx` (updated)
  - `docs/IMPLEMENTATION_PROGRESS.md` (updated)
- **Database Migrations Required:** `supabase/migrations/20261207150000_cms_and_knowledge_centre.sql` (already queued from Stage 3B)
- **Configuration Required:** None

---

## Stage 5: Performance, Mobile UX, Accessibility, Security & Analytics (Completed)
- **Status:** Done
- **Summary:**
  - **Performance & Caching:** Added `s-maxage=3600, stale-while-revalidate=86400` cache headers in `next.config.ts` for `/services`, `/services/:path*`, `/architects-interior-designers`, `/manufacturing`, `/materials-and-finishes`, `/about`, `/knowledge`, `/knowledge/:path*`, and `/request-project-quote`. Kept public pages as Server Components, using `MediaVideoPlayer.tsx` (click-to-play, poster support, no audio autoplay) and `next/image` with explicit aspect ratios.
  - **Performance Targets (Unmeasured — Reserved for Final Validation):** LCP < 2.5s, INP < 200ms, CLS < 0.1, zero unnecessary client hydration on static editorial pages.
  - **Mobile UX & Accessibility:** Enforced `min-h-[44px]` tap targets on `PortfolioShowcase.tsx` category filter buttons, semantic landmarks/headings, `focus-visible` outlines, `prefers-reduced-motion` compliance, and clear error/validation feedback.
  - **Security:** Verified RLS + `service_role`-only access across `supply_projects`, `media_assets`, `project_enquiries`, `cms_sections`, and `knowledge_articles`; private `project-enquiries` storage bucket; admin-only file download route (`/api/admin/project-enquiries/[id]/file`); IP rate limiting, honeypot, and duplicate submission protection on `/api/b2b/project-enquiry`.
  - **Privacy-Safe Analytics:** Extended `lib/analytics.ts` and `AnalyticsTracker.tsx` with `project_enquiry_started`, `project_enquiry_submitted`, `architect_partnership_enquiry`, `whatsapp_click`, `call_click`, `email_click`, `catalog_download`, `company_profile_download`, `service_viewed`, `project_viewed`, and `factory_visit_requested` (preserving UTM attribution without sending PII or drawing filenames), and updated `next.config.ts` CSP for GA4.
- **Files Created / Modified:**
  - `lib/analytics.ts` (updated)
  - `components/public/AnalyticsTracker.tsx` (updated)
  - `components/public/PageViewEvent.tsx` (created)
  - `components/b2b/ProjectQuoteWizard.tsx`, `components/b2b/TradeEnquiryForm.tsx` (updated)
  - `app/(public)/services/[slug]/page.tsx`, `app/(public)/projects/[slug]/page.tsx` (updated)
  - `components/public/PortfolioShowcase.tsx` (updated)
  - `next.config.ts` (updated)
  - `docs/IMPLEMENTATION_PROGRESS.md` (updated)
- **Database Migrations Required:** None
- **Configuration Required:** Set `NEXT_PUBLIC_GA_ID` in environment variables when ready to enable GA4 tracking.

---

## Final Implementation-Only Refinement & Handover (Completed)
- **Status:** Done (Ready for Separate Final Testing Phase)
- **Summary:**
  - Verified all 19 `/images/concepts/*.webp` paths referenced in code exist on disk in `public/images/concepts/`.
  - Created `docs/VISUAL_TRANSFORMATION_REPORT.md`, `docs/MEDIA_REPLACEMENT_CHECKLIST.md`, `docs/OWNER_CONFIRMATION_REQUIRED.md`, and updated `docs/FINAL_TESTING_CHECKLIST.md`.
- **Testing Status:** Not executed (per instruction: do not run `npm build`, `npm test`, `lint`, `typecheck`, dev server, browser automation, or deployment).

---

## Focused Static SEO & Image SEO Audit (Completed)
- **Status:** Done
- **Summary:**
  - Updated homepage & root layout SEO title (`Custom Metal Fabrication Coimbatore | SANRA LIVING`) and meta description (`Custom MS and stainless steel fabrication, architectural metalwork and commercial furniture manufacturing for architects and interior designers in Coimbatore.`), and removed meta `keywords` reliance in `app/layout.tsx`.
  - Composed a new `1200x630` architectural `public/og-default.png` preserving the original SANRA LIVING logo.
  - Renamed key concept WebP files to descriptive SEO filenames (`architectural-steel-glass-partition.webp`, `custom-retail-metal-display-fixture.webp`, `brushed-stainless-steel-finish.webp`, `metal-fabrication-welding-process.webp`) and updated all references and `docs/MEDIA_SOURCES.md`.
  - Added 5 focused architectural/Coimbatore draft articles to `lib/cms/knowledgeSeed.ts` (all kept in `DRAFT` status) and updated `docs/TECHNICAL_SEO_IMPLEMENTATION.md` and `docs/SEARCH_CONSOLE_SETUP.md` with the post-deployment indexing checklist.
- **Testing Status:** Not executed (per instruction: do not run tests, builds, linting, typechecking, or deployment).

---

## Content Accuracy & Conversion Pass (Completed)
- **Status:** Done
- **Summary:**
  1. **Company Experience:** Verified zero unconfirmed years-in-business claims remain across the codebase.
  2. **Manufacturing Claims:** Updated `lib/services/coreServices.ts` to clarify powder coating is coordinated finishing while SS brushing/polishing, pipe cutting, welding, jigging, assembly, and packing are in-house.
  3. **Structural Fabrication:** Clarified that architectural metalwork packages are drawing-based enquiries subject to technical feasibility and client-supplied engineering approvals where applicable.
  4. **Project Portfolio:** Sulur single-chair project preserved in DB and `/projects`, excluded from homepage featured presentation.
  5. **Furniture Catalogue:** Made homepage `dynamicCatalogueLinks` conditional on actual published DB products (`CHAIR`, `TABLE`, `granite`, `product_sets`), and upgraded empty states on `/sets` and `/collections/[slug]` with custom manufacturing enquiry CTAs (`/request-project-quote`).
  6. **Warranty:** Standardized `/b2b` to product-specific warranty terms stated per product and official certificate (removing conflicting `"3-Yr welding warranty"` summary claim).
  7. **Architect Resources:** Updated `/b2b` and homepage to display `"Request CAD References"` instead of `"Download"` when `cad_files` is empty.
  8. **Privacy Policy:** Rewrote `app/(public)/privacy/page.tsx` with a structured draft covering enquiry data, private Supabase Storage for client drawings/BOQs, privacy-safe analytics, retention, and owner/legal review notice.
  9. **Conversion:** Prioritized `/request-project-quote`, sample requests, factory visits, and page-relevant WhatsApp messages.
- **Testing Status:** Not executed (per instruction: do not run build, lint, typecheck, tests, or deployment).

---

## Website Visuals Module Upgrade (Completed)
- **Status:** Done
- **Summary:**
  - Created additive migration `supabase/migrations/20261208120000_website_visuals_upgrade.sql` provisioning `sanra-marketing-media` bucket (public read, service-role write) and extending `public.media_assets` with `mobile_asset_url`, `previous_*` version restore columns, `provenance_type` (all 6 provenance types), and `replaced_at`.
  - Extended `lib/media/registry.ts` with 21 mapped media slots across Homepage, Services, Applications, Concepts, Architects, Manufacturing, Materials, About, Industries, Knowledge Centre, Social OG, and Fabrication Video, plus `getCachedWebsiteVisualsMap()` and `resolveVisualSlot()`.
  - Upgraded `/admin/media` (`Website Visuals` in `AdminShell.tsx`) with live image/video previews, direct desktop/mobile/poster file uploads via `sharp` WebP optimization, catalogue product protection guard, `Restore Previous Version`, 4 dashboard filter cards (`Total Temporary Assets`, `Original Company Assets`, `Assets Requiring Replacement`, `Recently Replaced Assets`), and instant `revalidateTag("sanra-website-visuals")` cache invalidation.
  - Connected `app/(public)/page.tsx` and `app/(public)/manufacturing/page.tsx` (including click-to-play `MediaVideoPlayer`) to the Website Visuals cache.
- **Database Migrations Required:** `supabase/migrations/20261208120000_website_visuals_upgrade.sql` (not executed against production).
- **Testing Status:** Not executed (per instruction: do not run build, lint, typecheck, tests, or deployment).

---

## Public Pages Visual Presentation Upgrade (Completed)
- **Status:** Done
- **Summary:**
  - `/services` & `/services/*`: Upgraded `app/(public)/services/page.tsx` to render visually rich `ServiceCard`s with unique, topic-matched WebP imagery for every service (zero unrelated pedestal images on partitions, retail, or OEM pages).
  - `/architects-interior-designers`: Added a 4-card visual collaboration & technical reference strip (Architectural Drawings, Material Palettes, Metalwork Details, Batch Production).
  - `/manufacturing`: Expanded representative process gallery to 6 labeled stages covering Pipe Cutting, MIG & Arc Welding, TIG Welding, Drilling & Grinding, SS Polishing, and Jigs/Assembly/Packing (clearly marked as representative, never claiming third-party facilities as SANRA property).
  - `/materials-and-finishes`: Rebuilt as a Visual Material & Finish Library covering Mild Steel, Stainless Steel, Matte Black Powder Coating, Brushed SS, Satin Finish, Mirror Finish, Natural Granite, Rubberwood, Plywood, and Project-Specific Finishes.
  - `/about`, `/knowledge`, `/knowledge/[slug]`, `/industries/[slug]`, `/b2b`, and `/contact`: Added editorial imagery, Knowledge Centre cover image support, prominent `/request-project-quote` CTAs, and consistent architectural styling while keeping original product photography untouched.
- **Testing Status:** Not executed (per instruction: do not run build, lint, typecheck, tests, or deployment).

---

## Visual Identity Upgrade: Architectural & Fabrication WebP Acquisition + Homepage Redesign (Completed)
- **Status:** Done
- **Summary:**
  - Removed repeated `sanra-pedestal-frame.webp` and `sanra-granite-dining-set.webp` usage from unrelated architectural hero, concept galleries, service pages, and manufacturing visuals while preserving them inside the furniture catalogue and table base contexts.
  - Sourced 19 commercially licensed Wikimedia Commons (`CC0`, `CC BY`, `CC BY-SA`) architectural interior, partition, shelving, retail, hospitality, welding, polishing, brushed steel, drawing, and fabrication photographs, converted locally via `sharp` to compressed WebP under `public/images/concepts/`.
  - Upgraded `ServiceCard.tsx` with large editorial imagery (`aspect-[16/10]` + `Illustrative` tag), filtered the single-chair Sulur record from homepage `PublishedProjectsPreview.tsx` without deleting its DB record, and redesigned `app/(public)/page.tsx` into the 14-section architectural visual hierarchy (`Hero → Credibility → Visual Services → Architectural Applications → Verified Projects / Design Concepts → Architects Partnership → Manufacturing → Materials & Finishes → 7-Step Process → Industries → Compact Catalogue Preview → FAQs → Quotation CTA → Footer`).
- **Testing Status:** Not executed after visual asset integration and homepage redesign (per instruction: do not run build, lint, typecheck, tests, or deployment).
- **Status:** Done (Ready for Separate Final Testing Phase)
- **Summary:**
  - Performed static inspection across all modified/created files (`git status --short`, route links, `writeAudit` signatures).
  - Fixed `writeAudit` call signature in `app/admin/(dashboard)/media/registry-actions.ts` to match `lib/admin/audit.ts`.
  - Updated all remaining `/contact#project-enquiry` links across public pages and `PortfolioShowcase.tsx` to `/request-project-quote`.
  - Generated final handover documentation: `docs/FINAL_IMPLEMENTATION_REPORT.md`, `docs/FINAL_TESTING_CHECKLIST.md`, `docs/DEPLOYMENT_CHECKLIST.md`, and `docs/OWNER_CONTENT_CHECKLIST.md`.
- **Testing Status:** Not executed (all builds, lint, typecheck, automated tests, and browser tests strictly reserved for the separate final testing phase per instructions).
- **Status:** Pending

## Stage 4: SEO, Schema & Programmatic Industry/Category Alignment
- **Status:** Pending

## Stage 5: Visuals, Illustrative Labelling & Admin Readiness
- **Status:** Pending

## Stage 6: Final Validation & Release Readiness (Reserved)
- **Status:** Pending (Reserved for final separate phase)

---

## Final Refinement, Architectural Positioning Restoration & Launch Readiness
- **Date:** 2026-12-14
- **Status:** Implemented & Validated
- **Summary:**
  - **Architectural Positioning (`components/Navbar.tsx`, `app/(public)/page.tsx`)**: Restored `YOUR VISION. OUR FABRICATION.` brand positioning, 6-link navigation (`Home`, `Services`, `Projects`, `Furniture Catalogue`, `About Us`, `Contact`) with `Discuss Your Project` CTA, core fabrication services, audience sectors, verified projects preview, and compact furniture catalogue preview.
  - **Catalogue `from_price` Root Cause Fix (`lib/pricing/fromPrice.ts`, `lib/pricing/fromPriceHelper.ts`)**: Fixed `computeAllFromPricesInternal()` evaluating migrated `product_variants` at `quantity: 1` instead of the product's effective MOQ (`bulkRule.min_qty` / `product.moq_qty`), which previously caused MOQ-gated products to return `requires_quote: true` (`null`) and display `"Request Quote"` on catalogue cards.
  - **Valid Option Filtering & Instant Preloading (`components/VariantConfigurator.tsx`, `lib/pricing/variantPricingEngine.ts`)**: Filtered `VariantConfigurator` to expose only active, published, non-quote, priced variants (`validVariants`), increased `calculateBatchVariantSchedules` batch limit from 30 to 120 so all product variants preload on initial page load, and prefetched alternate material photos for instant MS/SS switching.
  - **Automatic Watermark Disabled for Catalog (`lib/media/watermark.ts`, `lib/media/storage.ts`)**: Added `{ watermark?: boolean }` option to `renderProtectedImage()` and disabled automatic watermark compositing for `profile === "catalog"` while preserving WebP optimization, resizing, EXIF stripping, and private original archival.
  - **Regression Tests (`tests/launch-refinements.test.ts`)**: Added targeted tests for MOQ starting price calculation, valid variant filtering, 120-variant schedule preloading, catalog watermark disablement, and architectural positioning.
- **Database Migrations Required:** None.
- **Date:** 2026-12-14
- **Status:** Implemented & Validated
- **Summary:**
  - **Navigation & Footer (`components/Navbar.tsx`, `components/Footer.tsx`)**: Reduced main navigation to 5 core links (`Home`, `Products`, `Custom Fabrication`, `About Us`, `Contact`), primary CTA `Get a Quote`, mobile WhatsApp enquiry button, and moved secondary links (`Manufacturing`, `Projects`, `Architects & Designers`, `Materials & Finishes`, `Knowledge Centre`) to the footer.
  - **Homepage (`app/(public)/page.tsx`)**: Streamlined to 6 conversion-focused sections: Hero (*"Factory-Direct Steel Furniture. Built for Your Business."*), 4 Product Categories (`Chairs`, `Stools`, `Tables`, `Dining Sets`), Featured Products, Why SANRA LIVING, Custom Fabrication CTA, and Factory Contact Strip.
  - **Product Catalogue (`components/ProductCard.tsx`, `components/ProductFilters.tsx`, `components/CatalogExplorer.tsx`)**: Simplified showroom product cards (photo, name, `From ₹X + GST`, `View Product` button) and replaced the heavy sidebar with a compact filter bar (`Search`, `Category`, `Frame Material`, `Sort By`, plus collapsible `More Filters` and mobile filter drawer).
  - **Customer Product Page (`components/VariantConfigurator.tsx`, `lib/materialDisplay.ts`)**: Simplified to photo, material-consistent title, per-piece price + GST status, conditional Frame Material / Surface / Size controls (hidden when single-option), quantity selector with live total, primary `Get WhatsApp Quote` button with structured enquiry message, optional collapsed `Customize This Product` (build grade), and 3 compact collapsible info sections (`Product Details`, `Dimensions & Specifications`, `Delivery & Warranty`).
  - **Admin Console (`components/admin/AdminShell.tsx`, `app/admin/(dashboard)/products/ProductsTable.tsx`, `app/admin/(dashboard)/products/actions.ts`, `app/admin/(dashboard)/products/[id]/VariantCostingPanel.tsx`, `app/admin/(dashboard)/products/[id]/variant-actions.ts`, `app/admin/(dashboard)/products/quick-add/*`)**: Simplified primary admin sidebar to 5 core items (`Dashboard`, `Products`, `Enquiries`, `Orders`, `Settings`) with secondary modules under a collapsible `Business Tools` section; added `Quick Add Product` (`/admin/products/quick-add`), bulk publish/unpublish + duplicate product actions in `ProductsTable`, and `Save All Prices` batch saving in `VariantCostingPanel`.
- **Database Migrations Required:** None (reused existing Supabase schema and RPCs without destructive changes).


---

## Admin Product Management Simplification & Direct Selling Price Entry
- **Date:** 2026-12-14
- **Status:** Implemented (Awaiting Owner Manual Review; no automated tests/build run per instruction)
- **Summary:**
  - **Direct Manual Selling Price Default (`lib/pricing/variantPricingEngine.ts`)**: Updated `evaluateVariantPricing` so manual price overrides skip cost-based margin floors (`!hasManualOverride`) and preserve exact manual base prices without rounding when no quantity tier or below-MOQ surcharge applies (`roundingRule: "NONE"`).
  - **Unified Edit Product Interface (`app/admin/(dashboard)/products/[id]/page.tsx`, `ProductForm.tsx`, `VariantCostingPanel.tsx`, `variant-actions.ts`)**: Reorganized editing into 4 streamlined sections (`1. Product Information`, `2. Product Photos` with galleries collapsed and outdated watermark text removed, `3. Available Configurations and Prices` with inline single-configuration creation, per-row `Manual Price` / `Auto from Cost` switch, live auto-price preview, Duplicate, Disable, and `Save All Changes`, and `4. Save & Publish`), while collapsing SEO, dimensions, warranty details, swatch/visual managers, legacy `STD` toggles, and bulk generators into `Advanced Settings`. Auto-synced product material metadata (`available_frame_materials`, `frame_material`, `material_tags`, `allowed_top_categories`) from active configurations.
  - **Quick Add Product Upgrade (`app/admin/(dashboard)/products/quick-add/page.tsx`, `QuickAddForm.tsx`, `actions.ts`)**: Switched Section D to default to `Manual Price` (direct final selling price with optional private manufacturing cost and optional pricing rule), kept `Auto from Cost` available globally or per row with exact live margin/rounding preview, added per-row Build Grade (`Economy` / `Standard` / `Heavy Duty`) and row exclusion (`Hide`), and aligned variant codes and RPC calls cleanly without database schema changes.
- **Database Migrations Required:** None (reuses `price_override_ex_gst`, `admin_save_catalog_variant_costs`, `admin_save_catalog_product`, and `admin_generate_catalog_variants`).


---

## Product Information & Flexible Category Management Simplification
- **Date:** 2026-12-14
- **Status:** Implemented (Awaiting Owner Manual Review; no automated tests/build run per instruction)
- **Summary:**
  - **Clean Categories & Auto Type Mapping (`lib/catalogCategories.ts`, `lib/catalogCategoriesServer.ts`)**: Replaced `SS & MS` category labels with `Chairs`, `Stools`, `Tables`, `Benches`, and `Dining Sets`, preserving backward-compatible alias mapping (`SS & MS Chairs` -> `Chairs`, `SS & MS Tables` -> `Tables`, `SS & MS Chair & Table Sets` -> `Dining Sets`) and automatic internal `product_type` mapping (`CHAIR`, `TABLE`, `BENCH_DESK`, `CHAIR_TABLE_SET`, `STAND`, `RACK`, `SS_UNIT`, `CUSTOM`).
  - **Admin Category Management (`app/admin/(dashboard)/options/CategoryManager.tsx`, `category-actions.ts`, `page.tsx`)**: Added Category Manager under `/admin/options#categories` storing custom category configurations cleanly in `cms_sections` (`section_key: "catalog-categories"`), supporting Add, Rename (alias-preserving), Activate/Deactivate, Up/Down Reorder, and safe Delete (blocked when any products reference the category).
  - **Public Catalogue & Product Option Sync (`lib/catalog/publicCatalogService.ts`, `filterCatalog.ts`, `CatalogExplorer.tsx`, `ProductFilters.tsx`, `ActiveChips.tsx`, `VariantConfigurator.tsx`)**: Dynamically populated public catalogue filters and category chips from active configured categories with legacy alias compatibility, and intersected public frame material options with `available_frame_materials` without deleting inactive variants.
  - **Admin Product Information & Name Synchronization (`app/admin/(dashboard)/products/actions.ts`, `[id]/page.tsx`, `ProductForm.tsx`, `VariantCostingPanel.tsx`, `variant-actions.ts`, `quick-add/*`, `products/page.tsx`)**: Streamlined Section 1 to Name, SKU, Category, Available Frame Materials (with active-configuration warning before unchecking MS/SS), and editable auto-generated Product Description; fixed stale admin header on save (`router.refresh()`), auto-synced non-customized `product_seo` fields on rename/category change while preserving custom overrides, and ensured `VariantCostingPanel` stays live-synced without overwriting explicit MS/SS frame selections.
- **Database Migrations Required:** None (reused `cms_sections` and unconstrained `products.category` without modifying or deleting existing product/variant records).


---

## Mobile-First Wholesale Catalogue & Product Detail Redesign
- **Date:** 2026-12-18
- **Status:** Implemented & Validated
- **Summary:**
  - **Catalogue Page (`app/(public)/products/page.tsx`, `components/CatalogExplorer.tsx`, `components/ProductFilters.tsx`, `components/ProductCard.tsx`, `components/ActiveChips.tsx`)**: Implemented 2-column mobile / 3-column tablet / 4-column desktop responsive grid (`grid-cols-2 md:grid-cols-3 lg:grid-cols-4`), full-card clickable links wrapping uniform square non-cropped images (`aspectRatio="square"` + `objectFit="contain"`), max 2-line titles, `From ₹X` pricing, `GST extra · Min X pcs`, `View Options` CTA, unified search bar + compact horizontal category filter pills without redundant dropdowns, and tightened spacing.
  - **Product Detail Page (`components/VariantConfigurator.tsx`, `app/(public)/products/[sku]/page.tsx`, `lib/materialDisplay.ts`, `lib/catalog/publicCatalogService.ts`, `lib/variants/publicCatalog.ts`, `lib/variants/types.ts`)**: Ordered cleanly (`1. Product Image Gallery`, `2. Product Title`, `3. Size Selection`, `4. Quality / Frame Material Selection`, `5. Selected Price Per Piece`, `6. MOQ & Quantity Selector`, `7. Total Estimated Price`, `8. Get WhatsApp Quote`, `9. Expandable Product Specifications`, `10. Delivery & Warranty Information`, `11. Related Products`), mapped customer-facing quality labels (`Standard — Particle Board`, `Premium — Rubberwood`) while showing actual surface material specs in details, enforced MOQ lower bounds (`clampWholesaleQuantity`), added sticky mobile WhatsApp bar (`md:hidden`) with non-overlapping floating button rule in `components/public/public.css`, and structured WhatsApp messages via `buildProductQuoteWhatsAppMessage`.
  - **Tests (`tests/wholesale-redesign.test.ts`)**: Added unit coverage for quality label formatting, MOQ quantity clamping, tiered schedule calculations, structured WhatsApp quotation messages, and layout invariants.
- **Database Migrations Required:** None (all existing SKUs, URLs, product images, descriptions, pricing rules, variants, and database records preserved untouched).

---

## Scalable Wholesale Platform Upgrade (1,000–10,000 Products)
- **Date:** 2026-12-18
- **Status:** Completed & Verified (`tsc --noEmit`, `eslint`, `vitest` 32/34 files [160 tests], `next build` 100/100 routes)
- **Pre-Change Backup:** Live Supabase backup exported cleanly prior to edits (`supabase_backup_20261218.json`: 98 products, 816 variants, 795 pricing rows, 5 pricing profiles, 3 bulk rules, 7 surface options, 3 quotes, 1 order).
- **Summary:**
  - **Database Scalability & Reversible Migration (`supabase/migrations/20261218100000_scalable_wholesale_upgrade.sql`)**: Added non-destructive additive columns (`products.model_group`, `quotes.pin_code`, `quotes.transport_note`, `quotes.utm_source`, `quotes.utm_medium`, `quotes.utm_campaign`), `product_revisions` snapshot table (RLS `service_role`-only), `pg_trgm` GIN & B-tree indexes, updated `submit_catalog_quotation`, and full rollback SQL. App code handles both pre- and post-migration schemas safely.
  - **1,000–10,000 Catalog Engine & Storefront (`lib/catalog/filterCatalog.ts`, `lib/catalog/publicCatalogService.ts`, `lib/pricing/fromPrice.ts`, `app/api/catalog/route.ts`, `app/(public)/products/page.tsx`, `components/CatalogExplorer.tsx`, `components/ProductFilters.tsx`, `components/ActiveChips.tsx`, `lib/client/catalogCache.ts`, `app/sitemap.ts`)**: Removed PostgREST 1,000-row limits via `.range()` pagination loops, eliminated massive `.in(ids)` URL issues, added `model_group` model consolidation while preserving `/products/[sku]` URLs, added `size` filtering, `size`/SKU/category search, `newest` sorting, `/api/catalog` paged/filtered endpoint, bounded session caching (≤250 items), and paginated `sitemap.xml`.
  - **Product Detail Page & Analytics (`components/VariantConfigurator.tsx`, `lib/materialDisplay.ts`, `lib/analytics.ts`, `components/public/AnalyticsTracker.tsx`, `app/layout.tsx`, `next.config.ts`)**: Allowed direct quantity input with clear Below-MOQ Custom Quotation UI (`Custom Quotation Required (Below MOQ)` + single primary WhatsApp CTA visibility per viewport), added variant SKU/lead-time clarity, optional Meta Pixel (`NEXT_PUBLIC_META_PIXEL_ID`) + UTM/`fbclid` attribution + event hooks (`view_item`, `select_variant`, `add_to_enquiry_list`, `whatsapp_click`, `quote_submit`, `pdf_quote_download`), and updated CSP headers.
  - **Smart Enquiry & PDF Quotations (`app/api/enquiry/quote/route.ts`, `app/api/enquiry/pdf/route.ts`, `lib/pdf/bulkQuotePdf.ts`, `components/EnquiryBasketClient.tsx`)**: Added sibling variant Size/Edition swap controls per basket row, customer PIN code & transport fields, itemized GST/validity breakdown, formal `SUBMIT` persistence (`SLQ-...`), and enhanced quotation PDFs.
  - **Factory Console Upgrade (`app/admin/(dashboard)/page.tsx`, `products/quick-prices/*`, `api/admin/products/export-csv/route.ts`, `products/[id]/*`, `lib/admin/productRevisions.ts`, `options/TemplateManager.tsx`, `lib/productTemplates*.ts`, `products/quick-add/*`, `components/admin/AdminShell.tsx`)**: Fixed `"QUOTED"` -> `"QUOTATION_SENT"` status filter, separated WhatsApp Enquiries vs Submitted Enquiries vs Pending Quotes vs Confirmed Orders, added Global Quick Price Editor (`/admin/products/quick-prices`), paginated CSV Catalogue Export, Change History & Snapshot Restore, coordinated `Save All Changes` toolbar, and reusable Product Configuration Templates.
- **Database Migrations Applied Yet:** Migration file staged (`supabase/migrations/20261218100000_scalable_wholesale_upgrade.sql`); awaiting owner approval before pushing to live database.

---

## Scalable Wholesale Audit & Hardening Pass
- **Date:** 2026-12-19
- **Status:** Completed & Validated (`vitest` 4 files / 16 tests passed, `tsc --noEmit` 0 errors, `eslint` 0 errors/warnings on 22 modified files)
- **Summary:**
  - **10k-Scale Caching & Model Grouping (`lib/catalog/publicCatalogService.ts`, `lib/catalog/filterCatalog.ts`, `app/sitemap.ts`, `app/(public)/products/[sku]/page.tsx`)**: Aggregated per-product variant sets inside `unstable_cache` (avoids Next.js 2 MB cache limit at 1k–10k scale), paginated `fetchOptionalModelGroups()` and `getCachedB2BCatalogData()`, aggregated sitemap category eligibility inside cache, preserved `member_skus`/`member_names` during `model_group` consolidation so searching any member SKU matches, and added `More Models in This Series` links on `/products/[sku]`.
  - **Storefront UX & Scroll Restoration (`components/CatalogExplorer.tsx`, `components/ProductFilters.tsx`, `components/ProductCard.tsx`)**: Persisted loaded `limit` via `history.replaceState` after server-side `Load more` so scroll restoration works on >250 catalogs, added 280ms debounced live search, and displayed grouped design counts on catalog cards.
  - **Analytics Deduplication & Attribution (`components/public/AnalyticsTracker.tsx`, `lib/analytics.ts`, `components/VariantConfigurator.tsx`)**: Eliminated duplicate `whatsapp_click` / Meta Pixel `Lead` events via `data-analytics-handled="true"` and updated `captureAttribution()` to refresh campaign parameters on new incoming UTM/`fbclid` visits.
  - **Enquiry Basket & Mixed-GST PDF (`lib/enquiryBasket.ts`, `components/EnquiryBasketClient.tsx`, `app/api/enquiry/quote/route.ts`, `app/api/enquiry/pdf/route.ts`, `lib/pdf/bulkQuotePdf.ts`)**: Replaced SSR hydration-mismatch check with `useSyncExternalStore`, added `surface_code` + `build_category` + synced `image_url` to basket sibling swaps, preserved `"Standard"`-only siblings, parallelized variant pricing via `Promise.all`, showed actual `valid_until` dates, and added explicit `gstToAdd` so `MIXED` GST baskets include ex-GST tax in PDF Grand Total.
  - **Factory Console Safety & Accuracy (`app/admin/(dashboard)/page.tsx`, `products/quick-prices/*`, `products/[id]/SaveAllChangesBar.tsx`, `ProductForm.tsx`, `VariantCostingPanel.tsx`)**: Replaced sequential Quick Price Editor saves with bounded parallel chunks, pre-edit `product_revisions` snapshots, change-aware `cost_source` updates, and chunked `.in()` reads; sequenced `Save All Changes` (Product Info -> Variants) with real error/success feedback; replaced `.limit(200)` dashboard quote counters with exact `head: true` counts and balanced the 4-card grid.
- **Database Migrations Applied Yet:** None pushed (migration `20261218100000_scalable_wholesale_upgrade.sql` remains staged; pre-migration backup file not present in workspace root — verify backup before applying migration).

---

## Product Details, Catalogue Material Rules & Universal Variant & Pricing Manager (Preview Branch `feat/pdp-wholesale-upgrade`)
- **Date:** 2026-12-19
- **Status:** Completed & Validated (`vitest` 5/5 files [23 tests], `tsc --noEmit` 0 errors, `eslint` 0 errors/warnings on 15 files, `next build` 102/102 routes; Preview Only — NOT deployed to production)
- **Backup & Audit:** `supabase_backup_20261219.json` (1.09 MB, outside git repo) and `docs/PRICING_AUDIT_2026-12-19.md`. Both `20261208120000` and `20261218100000` migrations verified live on Supabase; zero selling prices altered.
- **Summary:**
  - **Catalogue Cards (`components/ProductCard.tsx`)**: Fixed MS+SS default image rule to show MS when an MS photo exists (otherwise avoids placeholder when only verified SS exists, with accurate material alt label), ordered `Mild Steel · Stainless Steel`, removed extra `"N designs"` clutter, and guarded `₹0` starting prices.
  - **Product Details Page (`components/VariantConfigurator.tsx`, `app/(public)/products/[sku]/page.tsx`, `lib/materialDisplay.ts`, `lib/catalog/publicCatalogService.ts`)**: Added touch-swipeable gallery with arrows, fixed title override so `product.name` (cleaned via `simplifyProductName`) drives H1/JSON-LD instead of outdated `seo_h1`, moved current selected price beneath title with active Build badge, added visual `MILD STEEL` / `STAINLESS STEEL` cards, beginner-friendly seat/tabletop buttons with live per-option price comparison, friendly `Feet`/`Custom Size` labels, `combo_config` included quantities for Dining Sets, MOQ hidden when `<= 1`, green WhatsApp buttons (`#15803d`), and updated sticky mobile bar with Price + `Add to Quote` + `WhatsApp`.
  - **Quote Cart (`lib/enquiryBasket.ts`, `components/EnquiryBasketClient.tsx`)**: Saved unit price/basis/GST snapshot metadata alongside server re-pricing, displayed exact `variant_code`, and updated combined WhatsApp button to green.
  - **Universal Variant & Pricing Manager (`lib/admin/pricingManager.ts`, `app/admin/(dashboard)/products/pricing-manager/*`, `app/api/admin/pricing-manager/export-csv/route.ts`, `components/admin/AdminShell.tsx`, `app/admin/(dashboard)/products/page.tsx`)**: Built Excel-style admin manager with SKU/name search, category/material/surface/size/build/issue filters, clickable anomaly chips (`Missing Price`, `₹0 Price`, `Identical Mat. Price`, `Incomplete`, `Missing MS/SS Photo`, `Duplicate Designs`), side-by-side Std vs Prem price comparison, bulk activate/deactivate/publish/draft, Change Preview + >10-row overwrite safeguard, filtered CSV export, preview-validated CSV import, and pricing revision history.
- **Production Deployment:** Held on preview branch pending owner manual review and approval.

---

## SANRA Business Console V2 — Admin Panel Redesign (Preview Branch `feat/admin-console-v2`)
- **Date:** 2026-12-19
- **Status:** In validation (`feat/admin-console-v2` branched from `feat/pdp-wholesale-upgrade` at `10b056b`; Preview Only — NOT deployed to production)
- **Summary:**
  - **Design System & Mobile-First Navigation (`components/admin/ui/AdminPrimitives.tsx`, `components/admin/AdminShell.tsx`)**: Added shared white/neutral/charcoal admin primitives, collapsible compact desktop sidebar, and persistent 5-tab mobile bottom nav (`Home | Products | Add | Prices | Business`) with safe-area support.
  - **Smart Dashboard V2 (`app/admin/(dashboard)/page.tsx`, `lib/admin/pricingManager.ts`)**: Live 4-metric overview, 5 Quick Actions, fleet-wide actionable Needs Attention links (missing MS/SS photos, zero published variants, missing/₹0/negative prices, below-cost, configurable ₹500 review floor, identical material prices, incomplete configs, inconsistent availability, drafts), and collapsible secondary reports.
  - **Responsive Products Manager (`app/admin/(dashboard)/products/page.tsx`, `ProductsTable.tsx`)**: Server-paginated `.range()` query (>1,000 products safe), mobile card list + desktop table, debounced search, filter chips, scroll restoration, compact action menu, and multi-select bulk actions with affected-count confirmation.
  - **Unified Product Editor & Pricing Matrices (`app/admin/(dashboard)/products/[id]/{PricingMatrixEditor.tsx,SaveAllChangesBar.tsx,page.tsx}`)**: Chair/Stool/Bench `Seat Material × MS/SS` and Table/Dining Set `Frame Tab → Tabletop × Size` editable matrices with build selector, `+ Add` Draft inline action, sticky mobile save bar tracking both form and matrix dirty states (`beforeunload` warning), and Advanced Settings housing full `VariantCostingPanel`, revisions, SEO, swatches, and availability rules.
  - **Photo-First Quick Add & Intake Helper (`app/admin/(dashboard)/products/quick-add/{page.tsx,QuickAddForm.tsx,QuickAddAiIntakeHelper.tsx}`, `lib/admin/productIntake.ts`)**: Photo-first step ordering (Android Gallery + camera + drag/drop, no forced `capture` attribute), deterministic zero-cost intake parser, and non-destructive duplicate candidate checker.
  - **Business Hub, Settings & Pricing Health Centre (`app/admin/(dashboard)/business/page.tsx`, `settings/page.tsx`, `products/health/page.tsx`)**: Read-only derived customer contacts from existing enquiries/quotes, verified company/GST/MOQ defaults hub, configurable low-price warning threshold, below-cost/missing/identical/material-mismatch/duplicate-build health checks.
  - **Universal Bulk Price Manager Enhancements (`app/admin/(dashboard)/products/pricing-manager/{PricingManagerClient.tsx,page.tsx}`)**: Added bulk fixed/percentage/exact price adjustments routed through Change Preview (old → new, diff, Auto→Manual notice, below-cost warning, >10-row confirm), plus Undo/View revision links.
  - **Docs & Tests (`docs/SUPABASE_AI_PRODUCT_CONTRACT.md`, `tests/admin-console-v2.test.ts`)**: Documented external ChatGPT/Supabase product creation/update contract and added focused regression tests.
- **Database Migrations Applied Yet:** None required (existing live schema reused; zero selling prices altered).
- **Production Deployment:** Held on preview branch pending owner manual review and approval.

---

## Consolidated Production Branch (`Architectural-+-industrial-premium`)
- **Date:** 2026-12-19
- **Status:** Consolidated & Validated (full `vitest`: 34 active files / 173 passed tests, `eslint` 0 errors, `tsc --noEmit` 0 errors, `next build` 105/105 routes) — **NOT auto-deployed** (awaiting owner manual deploy).
- **Backup Refs (local):** `backup/arch-pre-consolidation-20261219` (`33e6cb7`), `backup/pdp-wholesale-20261219` (`10b056b`), `backup/admin-console-v2-20261219` (`18fedd7`), `backup/ga4-fix-20261219` (`cc80f87`).
- **Integrated Branches:** `feat/pdp-wholesale-upgrade` (`10b056b`), `feat/admin-console-v2` (`18fedd7`), `fix/ga4-tracking-audit` (`cc80f87`) — zero merge conflicts; aligned stale H1/label assertions in `tests/catalog-performance.test.ts` with the upgraded PDP layout.
