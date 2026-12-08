# SANRA LIVING — Owner Confirmation Required

Please review and confirm the following items before final production deployment:

## 1. Business & Legal Confirmations
- [ ] **Privacy Policy (`app/(public)/privacy/page.tsx`):** Review the structured draft Privacy Policy with legal counsel before removing the draft notice.
- [ ] **Warranty Terms:** Confirm product-specific warranty wording across products and warranty certificates (no company-wide duration is claimed).
- [ ] **Company GSTIN & Google Maps URL:** Confirm `COMPANY_GSTIN` and `GOOGLE_MAPS_URL` production environment variables.
- [ ] **Years of Experience / Certifications / Capacity:** Confirm if any verified figures (experience years, ISO/MSME registration, machinery list) should be published via `/admin/cms`.
- [ ] **Powder Coating & Specialty Finishes:** Confirm whether powder coating remains coordinated via external partners or is performed in-house, and confirm available SS grades (e.g., SS 202 vs. SS 304).
- [ ] **OEM / White-Label MOQs:** Confirm minimum order quantities and commercial terms for OEM furniture runs.

## 2. Content & Document Approvals
- [ ] **Knowledge Centre Drafts (`/admin/knowledge`):** Review the 17 seeded `DRAFT` articles, assign a technical reviewer, and publish only verified articles.
- [ ] **Company Profile PDF:** Upload final PDF to `public/documents/sanra-company-profile.pdf` if you want the `Download Company Profile` button enabled on `/architects-interior-designers`.
- [ ] **Verified Completed Projects (`/admin/projects`):** Upload authentic site photographs and confirm whether client names are authorized for public display.
- [ ] **Sulur Single-Chair Record:** Confirmed preserved in DB and `/projects`, excluded from homepage featured presentation.
