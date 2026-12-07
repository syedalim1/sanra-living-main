# SANRA LIVING — Owner Content, Media & Confirmation Checklist

## 1. Business Information Requiring Owner Confirmation
- [ ] **Warranty Wording Discrepancy:** `app/(public)/b2b/page.tsx` displays `"3-Yr welding warranty on qualifying MS frames"`, while `lib/company.ts` (`WARRANTY_TERMS`) states `"the warranty period stated on this certificate"`. Confirm which wording should be standardized.
- [ ] **Company GSTIN & Google Maps URL:** Confirm production values for `COMPANY_GSTIN` and `GOOGLE_MAPS_URL`.
- [ ] **Certifications / Machinery / Capacity:** Confirm if ISO, MSME/Udyam, CNC/laser machinery, or factory capacity figures exist and should be published via `/admin/cms`.
- [ ] **SS Grades & Specialty Finishes:** Confirm standard SS grades (e.g., SS 202 vs. SS 304) and whether PVD/electroplating finishes are offered or remain enquiry-only.
- [ ] **OEM MOQ Terms:** Confirm minimum order quantities for OEM / white-label runs.

## 2. Original Photo & Video Replacement Checklist
- [ ] **Factory Photographs (`/manufacturing`):** Place authentic WebP photos at:
  - `public/images/factory/workshop-overview.webp`
  - `public/images/factory/welding-jigs.webp`
  - `public/images/factory/finishing-dispatch.webp`
- [ ] **Media Registry Slots (`/admin/media#replacement-dashboard`):** Replace all `REPLACEMENT_REQUIRED` / `AI_CONCEPT` / `TEMPORARY_STOCK` slots with authentic factory or licensed photography and update status to `Original company media` or `Verified project media`.
- [ ] **Factory Video (`manufacturing-process-video`):** Upload a compressed MP4/WebM clip + poster image in `/admin/media` and toggle `Published`.
- [ ] **Company Profile PDF:** Upload final PDF to `public/documents/sanra-company-profile.pdf` to automatically reveal the `Download Company Profile` button on `/architects-interior-designers`.

## 3. Owner-Editable Content List (via Admin)
- **Website Content CMS (`/admin/cms`):** Homepage hero headlines/images/CTAs, 13 Service descriptions/images/SEO, Design Concepts, Website Pages, Materials & Finishes, FAQs, Company Profile, and Website Settings.
- **Knowledge Centre (`/admin/knowledge`):** Review the 12 seeded `DRAFT` articles, assign technical reviewer names, and publish verified guides.
- **Projects (`/admin/projects`):** Upload verified completed projects with client-approved photos, category, and authorized client names.
- **Products, Sets, Pricing & SEO (`/admin/products`, `/admin/sets`, `/admin/seo`):** Existing catalog and SEO management preserved.
