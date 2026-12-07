# SANRA LIVING — Media Replacement Guide (No Code Edits Required)

**Audience:** SANRA LIVING / Indian Make Steel Industries Administrators  
**Purpose:** Replace any temporary, representative, or AI concept image/video with authentic company, factory, or verified client project media without modifying code.

---

## 1. Replacing Registry Media via Admin Dashboard (`/admin/media`)

1. Apply the non-destructive migration `supabase/migrations/20261207130000_media_asset_registry.sql` (if not yet applied).
2. Log in to `/admin/media` (`Media Registry & Photo Protection`).
3. Click **Sync Default Slots to DB** once to populate the `media_assets` table with all default slots.
4. Expand any media slot (e.g., `hero-primary-frame`, `concept-metal-partition`, `manufacturing-workshop-overview`, `manufacturing-process-video`):
   - **Asset URL:** Enter the uploaded Supabase media URL or `/images/...` path.
   - **Poster URL (for Video):** Provide a compressed WebP/JPEG poster image.
   - **Alt Text & Caption:** Update descriptive alt text and provenance note.
   - **Focal Point:** Adjust CSS `object-position` (e.g., `center center`, `center 35%`, `left top`).
   - **Section / Service Assignment:** Assign to `HOMEPAGE_HERO`, `CONCEPT_GALLERY`, `MANUFACTURING_PROCESS`, `SERVICES`, etc.
   - **Replacement Status:** Update from `Temporary stock` / `AI concept` / `Replacement required` to `Original company media` or `Verified project media`.
   - **Published on site:** Toggle visibility cleanly.
5. Click **Save Media Slot**. Public pages automatically revalidate.

---

## 2. Replacing Factory Page Photographs via File Drop

On `/manufacturing`, `lib/media/factoryMedia.ts` checks for authentic factory photographs at:
- `public/images/factory/workshop-overview.webp`
- `public/images/factory/welding-jigs.webp`
- `public/images/factory/finishing-dispatch.webp`

Placing compressed WebP photographs at those paths automatically replaces the temporary representative visuals and removes the `Representative Visual` label—no code edits required.

---

## 3. Uploading Verified Completed Projects (`/admin/projects`)

1. Navigate to `/admin/projects`.
2. Upload **authentic, client-approved** project photographs (maximum 8 per project; SANRA watermarks are applied automatically by the existing media pipeline).
3. Never upload third-party stock images or AI concepts into `/admin/projects`—watermarks are reserved strictly for authentic SANRA / Indian Make Steel Industries photography.

---

## 4. Image & Video Optimization Checklist for Uploads

- **Images:** Prefer WebP or AVIF, max width `1600px–1920px` for hero/gallery, under `350 KB` where possible.
- **Videos:** Short compressed MP4 (H.264) or WebM clips (under `5–10 MB`), always paired with a static poster image; playback is click-to-play and muted by default.
