# SANRA LIVING — Deployment & Post-Launch SEO Checklist

## 1. Pre-Deployment Checklist
- [ ] All items in `docs/FINAL_TESTING_CHECKLIST.md` passed.
- [ ] Owner completed manual visual verification on desktop and mobile.
- [ ] Owner confirmed pending business items in `docs/OWNER_CONTENT_CHECKLIST.md`.
- [ ] Database backup / snapshot verified in Supabase before applying migrations.

## 2. Database Migration & Seeding Order
1. Apply `supabase/migrations/20261207120000_portfolio_projects_upgrade.sql`
2. Apply `supabase/migrations/20261207130000_media_asset_registry.sql`
3. Apply `supabase/migrations/20261207140000_project_enquiries_and_leads.sql`
4. Apply `supabase/migrations/20261207150000_cms_and_knowledge_centre.sql`
5. Log into `/admin/media` → click **Sync Default Slots to DB**.
6. Log into `/admin/cms` → click **Sync Default CMS Sections**.
7. Log into `/admin/knowledge` → click **Sync 12 Draft Articles** (leave as `DRAFT` until reviewed).

## 3. Environment Variables Check
- [ ] `NEXT_PUBLIC_SITE_URL=https://www.sanraliving.com`
- [ ] `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`
- [ ] `COMPANY_GSTIN`, `GOOGLE_MAPS_URL` (if available)
- [ ] `NEXT_PUBLIC_GA_ID`, `NEXT_PUBLIC_GSC_VERIFICATION`, `NEXT_PUBLIC_BING_VERIFICATION`
- [ ] Optional email alerts: `RESEND_API_KEY`, `RESEND_FROM_EMAIL`, `ENQUIRY_NOTIFY_EMAIL`

## 4. Post-Launch SEO Checklist
- [ ] Verify `https://www.sanraliving.com/sitemap.xml` and `robots.txt` load with HTTP 200.
- [ ] Submit `sitemap.xml` in Google Search Console and Bing Webmaster Tools (`docs/SEARCH_CONSOLE_SETUP.md`).
- [ ] Request indexing for `/`, `/services`, `/architects-interior-designers`, `/manufacturing`, `/materials-and-finishes`, `/projects`, `/request-project-quote`.
- [ ] Update Google Business Profile using `docs/LOCAL_SEO_CHECKLIST.md` (with authorized owner access only).
- [ ] Monitor Search Console Index Coverage, Core Web Vitals, and GA4 enquiry events.
