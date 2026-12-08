# SANRA LIVING — Final Testing Checklist (Separate Validation Phase)

Run these checks in order during the dedicated Final Testing Phase before any merge or deployment.

## 1. Static & Build Verification
- [ ] `npm run typecheck` passes with 0 TypeScript errors.
- [ ] `npm run lint` passes with 0 ESLint errors or warnings.
- [ ] `npm test` passes all Vitest unit/integration tests.
- [ ] `npm run build` completes cleanly with 0 Next.js build or prerender errors.

## 2. Public Visual, Route & SEO Verification
- [ ] `/` renders the 14-section architectural hierarchy, `Custom Metal Fabrication Coimbatore | SANRA LIVING` title, conditional furniture catalogue links, and zero Sulur single-chair card.
- [ ] `/services` and all 13 `/services/[slug]` pages render unique topic-matched WebP images with `Illustrative` labels where applicable.
- [ ] `/custom-metal-fabrication` and `/architects-and-designers` return permanent redirects (`308`).
- [ ] `/architects-interior-designers`, `/manufacturing`, `/materials-and-finishes`, `/about`, and `/knowledge` render cleanly with responsive images and `Request Project Quote` CTAs.
- [ ] `/projects` strictly separates Verified Completed Projects from Illustrative Design Concepts; `/projects/[slug]` renders project details.
- [ ] `/sets` and empty `/collections/[slug]` pages display custom manufacturing enquiry CTAs (`/request-project-quote`) and `noindex` on empty collections.
- [ ] `/request-project-quote` 4-step wizard validates all steps, accepts permitted file uploads, returns a `SLQ-YYYYMM-XXXX` reference, and prevents duplicate submission.
- [ ] `/privacy` displays the structured draft Privacy Policy; `/enquiry` and `/track` return `noindex, nofollow`.
- [ ] `public/og-default.png` (1200×630) renders cleanly in social preview metadata.
- [ ] `sitemap.xml`, `robots.txt`, and `llms.txt` return valid responses with `/admin` and `/api/` disallowed.

## 3. Admin & Security Verification
- [ ] Unauthenticated requests to `/admin/*` and `/api/admin/project-enquiries/[id]/file` are blocked.
- [ ] `/admin/media` (**Website Visuals**) displays all 21 slots, 4 dashboard counters, desktop/mobile/poster uploads, `Restore Previous Version`, and blocks `/api/media/catalog/` product URLs.
- [ ] `/admin/leads`, `/admin/pipeline`, `/admin/cms`, and `/admin/knowledge` operate cleanly after applying migrations `20261207120000` through `20261208120000`.

## 4. Mobile & Accessibility Visual Check (Owner Manual Verification)
- [ ] Mobile navigation drawer opens/closes cleanly below `1180px` with no horizontal overflow.
- [ ] `FloatingWhatsApp` hides over the footer and mobile configurators.
- [ ] Keyboard `Tab` navigation shows clear focus outlines on all links, forms, and buttons.
