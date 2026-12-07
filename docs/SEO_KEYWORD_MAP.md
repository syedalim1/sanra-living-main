# SANRA LIVING — SEO Keyword Map & Technical SEO Plan

**Prepared:** 2026-12-07  
**Primary Market:** Coimbatore -> Tamil Nadu -> South India -> Pan-India  
**Canonical Domain:** `https://www.sanraliving.com`  
**Note:** No search volumes or competitor rankings are invented. Existing live URLs from `docs/KEYWORD_PAGE_MAPPING.md` are preserved to protect existing rankings and indexation.

---

## 1. Keyword-to-Page Mapping

### A. Core Brand & Location Pages
| Intent Cluster | Target Keywords | Mapped Canonical URL | Status |
| --- | --- | --- | --- |
| Brand & Manufacturer Identity | `SANRA LIVING`, `Indian Make Steel Industries`, `Indian Make Steel Industries SIDCO Coimbatore` | `/` & `/contact` | Live (update copy + JSON-LD to reflect architectural metalwork & custom fabrication) |
| Local Factory & Directions | `Steel fabrication factory SIDCO Kurichi Coimbatore`, `Custom metalwork manufacturer Coimbatore` | `/contact` | Live |

### B. Architectural Metalwork, Custom Fabrication & OEM (New / Expanded)
| Intent Cluster | Target Keywords | Mapped Canonical URL | Planned Stage |
| --- | --- | --- | --- |
| Architectural Metalwork (Coimbatore & India) | `architectural metalwork Coimbatore`, `architectural metal fabrication India`, `custom architectural steel fabrication Tamil Nadu`, `metal partitions and screens manufacturer Coimbatore`, `staircase railings steel fabricator Coimbatore` | `/custom-fabrication` | Stage 2 |
| Custom Steel Fabrication & OEM | `custom steel fabrication Coimbatore`, `bespoke steel furniture manufacturer for architects`, `OEM steel furniture manufacturer India`, `custom metal frames and retail fixtures manufacturer`, `drawing to fabrication steel partner` | `/custom-fabrication` & `/b2b` | Stage 2 & 3 |
| Architect & Trade Portal | `architect metal fabrication partner Coimbatore`, `custom furniture fabrication for interior designers`, `steel furniture CAD models`, `commercial furniture bulk quote Coimbatore` | `/b2b` | Stage 1 & 2 (preserve existing `/b2b` URL) |

### C. Existing Furniture Collections (Preserved)
| Intent Cluster | Target Keywords | Mapped Canonical URL | Status |
| --- | --- | --- | --- |
| Steel Chairs | `steel chair manufacturer Coimbatore`, `stainless steel chair manufacturer Coimbatore`, `mild steel chair manufacturer Coimbatore`, `commercial steel cushion chairs` | `/collections/steel-chairs`, `/collections/stainless-steel-chairs`, `/collections/mild-steel-chairs`, `/collections/cushion-chairs` | Live (`lib/seo/categories.ts`) |
| Steel & Granite Tables | `steel table manufacturer Coimbatore`, `stainless steel tables Coimbatore`, `mild steel tables Coimbatore`, `granite dining table manufacturer Coimbatore`, `commercial steel table bases` | `/collections/steel-tables`, `/collections/stainless-steel-tables`, `/collections/mild-steel-tables`, `/collections/granite-dining-tables`, `/collections/table-bases` | Live (`lib/seo/categories.ts`) |
| Dining Sets & Catalog | `steel dining set manufacturer`, `steel furniture wholesale Coimbatore`, `configurable dining sets` | `/collections/dining-sets`, `/sets`, `/products` | Live |

### D. Industry Application Pages (Preserved + Expanded)
| Intent Cluster | Target Keywords | Mapped Canonical URL | Status |
| --- | --- | --- | --- |
| Hospitality & Food Service | `restaurant furniture manufacturer Coimbatore`, `hotel dining furniture supplier`, `cafe and bakery steel furniture` | `/industries/restaurants`, `/industries/hotels`, `/industries/cafes-and-bakeries` | Live (`lib/seo/industries.ts`) |
| Institutional & Commercial | `industrial canteen tables manufacturer`, `school and college steel furniture Coimbatore`, `hostel dining furniture`, `marriage hall furniture manufacturer`, `commercial office steel furniture` | `/industries/industrial-canteens`, `/industries/schools-and-colleges`, `/industries/hostels`, `/industries/marriage-and-banquet-halls`, `/industries/offices` | Live (`lib/seo/industries.ts`) |
| Trade, Builders & OEM (New) | `metal fabrication for architects and interior designers Coimbatore`, `architectural metalwork for builders and contractors Tamil Nadu`, `OEM steel furniture and retail fixtures India` | `/industries/architects-and-designers`, `/industries/builders-and-contractors`, `/industries/retail-and-oem-brands` | Stage 4 (add to `lib/seo/industries.ts`) |

---

## 2. Technical & Local SEO Action Items

1. **Structured Data (`app/(public)/page.tsx` & `lib/seo/structuredData.ts`):**
   - Maintain `Organization`, `LocalBusiness` / `FurnitureStore`, and add `makesOffer` / service scope covering architectural metalwork, custom steel fabrication, and commercial furniture manufacturing at `K-6, SIDCO Industrial Estate, Kurichi, Coimbatore 641021`.
   - Ensure `areaServed` covers Coimbatore, Tiruppur, Pollachi, Erode, Salem, Tamil Nadu, South India, and India.
2. **Sitemap & AI Discovery (`app/sitemap.ts`, `app/llms.txt/route.ts`):**
   - Add `/custom-fabrication` and new published `/industries/*` pages to `sitemap.ts` and `llms.txt/route.ts`.
   - Keep `noindex` logic for empty collection pages intact so thin pages are never indexed.
3. **Internal Linking:**
   - Cross-link `/` -> `/custom-fabrication` -> `/b2b` -> `/products` -> `/industries/*` -> `/contact` with descriptive anchor text.
4. **No Doorway Pages:**
   - Do not create thin city-spam pages; weave Coimbatore, Tamil Nadu, South India, and Pan-India context naturally into capability, industry, and project pages.
