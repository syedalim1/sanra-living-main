# SANRA LIVING — Owner Action Checklist

## 1. Business Claim Verification (Required Before Copy Changes)

Do **not** alter these in production without owner confirmation:
1. **Years in manufacturing**: Current homepage copy states *"Over 11 years manufacturing steel furniture in Coimbatore"*, whereas earlier notes referenced ~6–7 years. Confirm exact founding year of Indian Make Steel Industries.
2. **Warranty duration**: Current website and configurator copy state a **3-year** structural/welding warranty (MS welding / SS replacement), whereas 10-year structural warranty was previously discussed for certain lines. Confirm exact warranty policy per product category / build level.
3. **Material & surface specs**: Confirm granite thickness, seasoned rubberwood/BWR plywood specs, and delivery lead times displayed on product pages.

## 2. Catalog & Case Study Content Publishing (Database / Admin)

Current live Supabase counts observed during audit:
- **33** active products (all `CHAIR` in `SS & MS Chairs`); **24** inactive/draft products (tables/sets/other).
- **0** active `product_sets` in `/admin/sets`.
- **1** published `supply_projects` record (`Chair`, `sulur`, qty `1`).

Recommended owner actions in `/admin`:
1. Review and publish genuine existing **table**, **granite dining table**, and **dining set** SKUs in `/admin/products` and `/admin/sets` (so `/collections/steel-tables`, `/collections/granite-dining-tables`, and `/collections/dining-sets` populate and become indexable).
2. Add 3–5 real completed-project case studies with authentic photos, quantities, and locations in `/admin/projects` (and archive/expand the minimal `Chair · sulur · Qty 1` placeholder if needed).
3. Complete missing `product_seo` titles/meta descriptions/alt text in `/admin/seo`.

## 3. Vercel, Supabase & Search Console / Analytics Configuration

1. **Apply DB Migration**: Run `supabase/migrations/20261206120000_catalog_pricing_indexes.sql` against production Supabase.
2. **Vercel Env Vars**:
   - Ensure `NEXT_PUBLIC_SITE_URL=https://www.sanraliving.com` in Vercel Production env.
   - Verify `NEXT_PUBLIC_GA_ID` (GA4 Measurement ID) is set in Vercel if GA4 tracking is desired (`AnalyticsTracker` is wired to `NEXT_PUBLIC_GA_ID`).
   - Verify `NEXT_PUBLIC_BING_VERIFICATION` and `INDEXNOW_KEY` (plus `public/<KEY>.txt` file) if Bing Webmaster Tools / IndexNow auto-submission is desired.
   - Verify `GOOGLE_MAPS_URL` is set in Vercel env so `SOCIAL.google_maps` populates `Organization`/`LocalBusiness` `sameAs` and footer links.
3. **Vercel Domain Redirect**: Verify apex `sanraliving.com` -> `https://www.sanraliving.com/` redirect status (currently `307`; configure `308 Permanent Redirect` in Vercel Domains if appropriate).
4. **Google Search Console & Bing Webmaster Tools**:
   - Verify `https://www.sanraliving.com` property (GSC meta tag `9X-EZn2twMUIDo4eh8IfxZRUuoNWBRmSPXvQWHP9MGI` is present in `app/layout.tsx`).
   - Submit `https://www.sanraliving.com/sitemap.xml`.
   - Request indexing for key updated pages after deployment.

## 4. Local SEO & External Directory NAP Consistency

Standardize all external profiles to:
- **Brand / Manufacturer**: `SANRA LIVING (Indian Make Steel Industries)`
- **Address**: `K-6, SIDCO Industrial Estate, Kurichi, Coimbatore, Tamil Nadu 641021, India`
- **Phone**: `+91 95857 45303` (secondary `+91 83009 04920`)
- **Website**: `https://www.sanraliving.com`

Platforms requiring manual owner check/update:
- Google Business Profile & Google Maps (verify `www.sanraliving.com` URL and SIDCO Kurichi pin)
- Bing Places
- Justdial (confirm existing listing link matches verified phone/address)
- IndiaMART & TradeIndia
- Instagram (`@indian_make__steel`), Facebook, and LinkedIn
