# SANRA LIVING — Media Sources & Provenance Registry

**Last Updated:** 2026-12-07  
**Policy:** Zero unlicensed images, zero competitor photos, zero SANRA watermarks on third-party/illustrative assets, and clear separation between original company media, verified project media, and illustrative visuals.

---

## 1. Active Local Media Assets

| Asset Path | Type | Status | Creator / Source | License / Provenance | Usage |
| --- | --- | --- | --- | --- | --- |
| `/images/sanra-pedestal-frame.webp` | Image (WebP) | `ORIGINAL_COMPANY_MEDIA` | Indian Make Steel Industries | Proprietary company photograph | Hero, Table Bases, Representative Workshop Visual |
| `/images/sanra-granite-dining-set.webp` | Image (WebP) | `ORIGINAL_COMPANY_MEDIA` | Indian Make Steel Industries | Proprietary company photograph | Dining Sets, Collections, Representative Finishing Visual |
| `/images/placeholder-ss.svg` | Image (SVG) | `REPLACEMENT_REQUIRED` | Internal repo asset | Internal placeholder | Illustrative placeholder for Stainless Steel / Partition concepts |
| `/images/cat-boutique-racks.svg` | Image (SVG) | `REPLACEMENT_REQUIRED` | Internal repo asset | Internal placeholder | Illustrative placeholder for Retail Display Fixtures |
| `/images/cat-chairs-stools.svg`, `/images/cat-dining-tables.svg`, `/images/cat-hospital-lab.svg`, `/images/cat-utility-stands.svg`, `/images/cat-workstations.svg` | Image (SVG) | `ORIGINAL_COMPANY_MEDIA` | Internal repo assets | Internal category illustrations | Product category cards |

## 2. Asset Sourcing Status Note

- During Stage 5 media generation (`2026-12-07`), the external `gemini-3.1-flash-image` generation service returned `HTTP 503 UNAVAILABLE` (server capacity unavailable).
- Per Media Rule #10 (*"If asset sourcing is unavailable, use honest local placeholders rather than broken or unlicensed URLs"*), no broken URLs or unverified third-party downloads were added.
- All temporary/representative slots are tracked in the **Centralised Media Asset Registry** (`public.media_assets` + `/admin/media`) with `REPLACEMENT_REQUIRED` status for easy one-step replacement by the owner.

## 3. Video Assets

- No third-party stock videos were embedded without verified commercial licensing.
- A dedicated video slot (`manufacturing-process-video`) is pre-configured in the Media Registry (`published: false`) and paired with `components/public/MediaVideoPlayer.tsx` (click-to-play, poster support, muted playback, no audio autoplay, `prefers-reduced-motion` compliant).
