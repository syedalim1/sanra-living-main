# SANRA LIVING — Pricing & Variant Audit Report

**Audit Date:** 2026-12-19  
**Source Backup:** `supabase_backup_20261219.json` (1,086,807 bytes, stored outside git repo)  
**Policy:** Zero selling prices were altered or overwritten automatically. All findings below require owner review in **Admin → Pricing Manager** (`/admin/products/pricing-manager`).

---

## 1. Snapshot Summary

| Metric | Count |
| --- | --- |
| Total products / Active products | 68 / 55 |
| Total variants / Active / Published | 618 / 618 / 548 |
| `variant_pricing_private` rows | 597 |
| Pricing profiles | 5 (`MS_CHAIR`, `SS_CHAIR`, `MS_TABLE`, `SS_TABLE`, `DINING_SET` — all `MARKUP` 25%, `UP_10`, GST `EXCLUSIVE` 18%) |
| Active bulk MOQ rules | `TABLE` (min 10, special quote 50), `SET` (min 10), `CHAIR` (min 20, special quote 50) — all `SURCHARGE_PCT` |
| Surface options | 7 (`PLYWOOD`, `PARTICLE_BOARD`, `GRANITE`, `FRAME_ONLY`, `CUSHION_UPHOLSTERY`, `METAL_SEAT`, `RUBBERWOOD`) |
| `₹0` selling prices | **0** |
| Incomplete variants | **0** |
| Duplicate normalized product design names | **0** |

---

## 2. Identical Prices Across Different Surface Materials (2 Groups — Review Required)

Identical prices are **not** automatically assumed wrong; verify against approved factory pricing:

1. **`SANRA-BENCH-001` | MS | Standard | Standard — ₹3,250 (ex-GST override)**
   - `SANRA-BENCH-001-MS-ST-PLYWOOD-STANDARD` (Plywood)
   - `SANRA-BENCH-001-MS-ST-RUBBERWOOD-4FT` (Rubberwood)
2. **`SANRA-CHAIR-036` | MS | Standard | Standard — ₹1,400 (ex-GST override)**
   - `SANRA-CHAIR-036-MS-ST-PARTICLE_BOARD-STANDARD` (Particle Board)
   - `SANRA-CHAIR-036-MS-ST-RUBBERWOOD-STANDARD` (Rubberwood)

---

## 3. Active Draft Variants Missing Pricing Rows (3 Rows)

All 3 are currently `DRAFT` (not exposed on the storefront):

- `SANRA-CHAIR-004-MS-HD-STD-STANDARD` (`NO_VP_ROW`)
- `SANRA-ST-002-MS-HD-METAL_SEAT-STANDARD` (`NO_VP_ROW`, product inactive)
- `SANRA-CHAIR-021-MS-HD-STD-STANDARD` (`NO_VP_ROW`)

---

## 4. Duplicate `build_categories` Row Flagged

`build_categories` contains **two** active rows for `MS | ECONOMY | Economy` (7 total rows instead of 6). No rows were deleted automatically; review in Supabase before retiring the duplicate.

---

## 5. Active Products Missing Material-Specific Photos (28 SKUs)

Products listed below offer `MS` and/or `SS` in published variants without a dedicated `ms_main_image_url` / `ss_main_image_url`. On the storefront, the catalogue card shows the available verified photo (e.g. SS) with an accurate alt label, while selecting the unphotographed material on the product page shows `"Photo soon"` / placeholder — never the wrong material's photo:

- **Missing both MS & SS:** `SANRA-CHAIR-004`
- **Missing MS (27 SKUs):** `SANRA-CHAIR-005`, `006`, `007`, `008`, `009`, `010`, `011`, `012`, `013`, `014`, `015`, `016`, `017`, `018`, `020`, `021`, `022`, `023`, `026`, `027`, `028`, `029`, `030`, `031`, `032`, `033`, `SANRA-ST-003`

---

## 6. Database Migration, Backup & Rollback

- **Database migrations required for this upgrade:** **None.** Both `20261208120000_website_visuals_upgrade.sql` and `20261218100000_scalable_wholesale_upgrade.sql` are already applied on live Supabase.
- **Backup file:** `supabase_backup_20261219.json` (exported outside the git repository before edits; zero rows mutated).
- **Code rollback:** Switch/redeploy commit `33e6cb7` (or revert branch `feat/pdp-wholesale-upgrade`).
- **Admin bulk-edit rollback:** Every save from **Universal Variant & Pricing Manager** captures a `product_revisions` snapshot automatically, restorable from any product editor under **Advanced Settings → Change History & Restore**.
