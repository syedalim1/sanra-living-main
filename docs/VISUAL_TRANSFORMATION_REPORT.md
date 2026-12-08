# SANRA LIVING — Visual Transformation Report

**Brand:** SANRA LIVING (Manufactured by Indian Make Steel Industries, SIDCO Industrial Estate, Kurichi, Coimbatore)  
**Canonical Domain:** `https://www.sanraliving.com`  
**Status:** Static implementation complete; prepared for separate Final Testing Phase (no runtime tests, builds, lint, or deployments executed after recent visual/SEO edits).

---

## 1. Visual & Brand Positioning Shift

- **From:** Conventional steel chair and dining-set retail aesthetic with repeated `sanra-pedestal-frame.webp` and `sanra-granite-dining-set.webp` imagery across unrelated sections.
- **To:** Architectural editorial design system (`charcoal #1C1E1D`, `warm ivory #EFEAE0`, `natural white #FAF8F4`, `brushed steel grey #686D6B`, `muted bronze #9C5A3C`) communicating:
  - Architectural metalwork & interior metal fabrication
  - Custom steel fabrication (MS & SS)
  - Factory-direct manufacturing at SIDCO Coimbatore
  - Architect & interior designer trade partnerships
  - Commercial, hospitality, retail, and OEM project capability
- **Original Identity Preserved:** Original `SANRA LIVING` geometric logo (`Brand.tsx`), existing furniture catalogue (`/products`, `/products/[sku]`, `/sets`), and original product photography remain intact inside dedicated catalogue/product sections.

---

## 2. Public Pages Updated or Created

- **13 Core Public Pages Updated/Created:**
  1. `/` (`app/(public)/page.tsx`) — 14-section architectural hierarchy, conditional catalogue links, Sulur single-chair project excluded from featured preview.
  2. `/services` (`app/(public)/services/page.tsx`) — 13 visually rich service cards.
  3. `/services/[slug]` (`app/(public)/services/[slug]/page.tsx`) — 13 distinct SEO service pages (7 core + 6 drawing-based enquiry categories) + `/custom-metal-fabrication` permanent redirect.
  4. `/architects-interior-designers` (`app/(public)/architects-interior-designers/page.tsx`) — 16-section trade partnership page + 4-card visual collaboration strip + `TradeEnquiryForm` + `/architects-and-designers` permanent redirect.
  5. `/projects` (`app/(public)/projects/page.tsx`) — Strictly separated Verified Completed Projects vs. Design Concepts & Application Inspiration.
  6. `/projects/[slug]` (`app/(public)/projects/[slug]/page.tsx`) — Full project detail pages with authorized-only client display, image & video galleries.
  7. `/manufacturing` (`app/(public)/manufacturing/page.tsx`) — Verified in-house vs. coordinated processes, 6-stage representative process gallery, click-to-play video slot, `#factory-visit`.
  8. `/materials-and-finishes` (`app/(public)/materials-and-finishes/page.tsx`) — Visual Material & Finish Library (6 materials + 5 finish swatches).
  9. `/about` (`app/(public)/about/page.tsx`) — Company identity, manufacturer relationship, editorial hero visual.
  10. `/knowledge` & `/knowledge/[slug]` (`app/(public)/knowledge/*`) — Knowledge Centre with cover image support, provenance badges, author/reviewer/sources metadata, and 17 `DRAFT` articles.
  11. `/request-project-quote` (`app/(public)/request-project-quote/page.tsx`) — 4-step B2B Project Quote Wizard with private file uploads.
  12. `/b2b`, `/sets`, `/collections/[slug]`, `/industries/[slug]` — Conditional empty-state custom quote CTAs, CAD request wording, product-specific warranty alignment.
  13. `/contact`, `/privacy`, `/not-found` — Prominent project quote callout, structured draft Privacy Policy, editorial 404.

---

## 3. Media Acquisition, Replacement & Registry

- **New Images Acquired & Optimized:** 19 commercially licensed (`CC0`, `CC BY`, `CC BY-SA`) architectural & fabrication WebP images in `public/images/concepts/` (`docs/MEDIA_SOURCES.md`), plus a new `1200×630` architectural `public/og-default.png` preserving the original SANRA logo.
- **Old Imagery Replaced:** Removed `sanra-pedestal-frame.webp` and `sanra-granite-dining-set.webp` from homepage hero, homepage concept gallery, `/architects-interior-designers` concept gallery, `/projects` concepts, `/manufacturing` representative visuals, and 12 of 13 service pages.
- **CMS Media Slots (`Website Visuals` at `/admin/media`):** 21 centralized slots (`lib/media/registry.ts`) supporting desktop & mobile images, video + poster, focal point, alt text, caption, 6 provenance types, publication toggle, and `Restore Previous Version` without code edits or redeployment.
