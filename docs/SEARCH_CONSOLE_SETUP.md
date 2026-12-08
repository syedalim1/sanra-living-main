# SANRA LIVING — Google Search Console & Bing Webmaster Setup

**Canonical Property:** `https://www.sanraliving.com`

---

## 1. Site Verification Configurations (Already Integrated in `app/layout.tsx`)

- **Google Search Console:** Configured via `NEXT_PUBLIC_GSC_VERIFICATION` (with existing fallback token in `app/layout.tsx`).
- **Bing Webmaster Tools:** Configured via `NEXT_PUBLIC_BING_VERIFICATION` (`msvalidate.01` meta tag).

---

## 2. Sitemap Submission

1. Open Google Search Console → select `https://www.sanraliving.com` (Domain property or URL-prefix property).
2. Navigate to **Indexing → Sitemaps**.
3. Submit: `sitemap.xml` (`https://www.sanraliving.com/sitemap.xml`).
4. Repeat in Bing Webmaster Tools (**Sitemaps → Submit sitemap**).

---

## 3. Priority URL Indexing Requests (After Production Deployment)

Use the **URL Inspection** tool in Google Search Console to request indexing for key updated & new canonical pages:
- `https://www.sanraliving.com/`
- `https://www.sanraliving.com/services`
- `https://www.sanraliving.com/services/custom-metal-fabrication`
- `https://www.sanraliving.com/services/architectural-interior-metalwork`
- `https://www.sanraliving.com/architects-interior-designers`
- `https://www.sanraliving.com/manufacturing`
- `https://www.sanraliving.com/materials-and-finishes`
- `https://www.sanraliving.com/projects`
- `https://www.sanraliving.com/request-project-quote`

---

## 4. Post-Deployment Indexing Checklist

- [ ] Confirm `https://www.sanraliving.com/` returns HTTP 200 and non-`www` / `http://` redirect permanently to `https://www.sanraliving.com/`.
- [ ] Confirm `/custom-metal-fabrication` and `/architects-and-designers` return permanent redirects (`308`).
- [ ] Confirm `/admin`, `/enquiry`, `/track`, and `/api/` return `noindex` or `robots.txt` disallow.
- [ ] Confirm `https://www.sanraliving.com/sitemap.xml` includes only published, non-empty routes.
- [ ] Submit `sitemap.xml` in Google Search Console and Bing Webmaster Tools.
- [ ] Run URL Inspection + **Request Indexing** on `/`, `/services`, `/architects-interior-designers`, `/manufacturing`, `/materials-and-finishes`, `/projects`, `/request-project-quote`.
- [ ] Verify Open Graph preview (`public/og-default.png`) in social sharing debuggers.
- [ ] Update Google Business Profile (`docs/LOCAL_SEO_CHECKLIST.md`) using authorized owner access only.

---

## 5. Ongoing Monitoring & Maintenance

- **Index Coverage (`Pages` report):** Verify `/admin`, `/api/`, `/track`, and `/enquiry` remain excluded and zero unintended 404/5xx errors appear on public routes.
- **Search Performance:** Monitor impressions and clicks for Coimbatore / Tamil Nadu fabrication queries (`custom metal fabrication Coimbatore`, `architectural metalwork Coimbatore`, `commercial furniture manufacturer`) and refine page copy via `/admin/cms` where needed.
- **Core Web Vitals:** Monitor LCP, INP, and CLS across mobile and desktop reports in Search Console after real traffic accumulates.
