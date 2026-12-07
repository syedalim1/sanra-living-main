# SANRA LIVING — Final Testing Checklist (Separate Validation Phase)

Run these checks in order during the dedicated Final Testing Phase before any merge or deployment.

## 1. Static & Build Verification
- [ ] `npm run typecheck` passes with 0 TypeScript errors.
- [ ] `npm run lint` passes with 0 ESLint errors.
- [ ] `npm test` passes all Vitest unit/integration tests.
- [ ] `npm run build` completes cleanly with 0 Next.js build or prerender errors.

## 2. Public Route & Functional Verification (Staging / Local Production Server)
- [ ] `/` renders all 16 sections, hero CTAs, and existing furniture collections + `FeaturedRange`.
- [ ] `/services` and all 13 `/services/[slug]` pages render with unique `<h1>`, breadcrumbs, and `Request a Project Quote` links.
- [ ] `/custom-metal-fabrication` redirects permanently (`308`) to `/services/custom-metal-fabrication`.
- [ ] `/architects-interior-designers` renders all 16 sections, `TradeEnquiryForm`, and `/architects-and-designers` redirects cleanly.
- [ ] `/projects` cleanly separates Verified Completed Projects from Illustrative Design Concepts; `/projects/[slug]` renders project details.
- [ ] `/about`, `/manufacturing` (including `#factory-visit` and representative media labels), and `/materials-and-finishes` render cleanly.
- [ ] `/request-project-quote` 4-step wizard validates all steps, accepts permitted file uploads, returns a `SLQ-YYYYMM-XXXX` reference, and prevents duplicate submission on double-click.
- [ ] `/knowledge` and `/api/resources/project-brief-checklist` download work cleanly.
- [ ] Existing `/products`, `/products/[sku]`, `/sets`, `/collections/[slug]`, `/industries/[slug]`, `/b2b`, `/enquiry`, and `/track` work identically to before.

## 3. Admin & Security Verification
- [ ] Unauthenticated requests to `/admin/*` and `/api/admin/project-enquiries/[id]/file` are blocked.
- [ ] Authenticated admin can view `/admin` metrics, `/admin/leads` (both legacy leads and `project_enquiries`), `/admin/pipeline`, `/admin/cms`, `/admin/knowledge`, and `/admin/media`.
- [ ] `sitemap.xml`, `robots.txt`, and `llms.txt` return valid responses with `/admin` and `/api/` disallowed.

## 4. Mobile & Accessibility Visual Check (Owner Manual Verification)
- [ ] Mobile navigation drawer opens/closes cleanly below `1180px` with no horizontal overflow.
- [ ] `FloatingWhatsApp` hides over the footer and mobile configurators.
- [ ] Keyboard `Tab` navigation shows clear focus outlines on all links, forms, and buttons.
