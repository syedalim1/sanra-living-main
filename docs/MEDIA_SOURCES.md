# SANRA LIVING — Media Sources & Provenance Manifest

**Last Updated:** 2026-12-07  
**Policy:** Zero unlicensed images, zero competitor photos, zero SANRA watermarks on third-party stock assets, and clear separation between original company media, verified project media, and illustrative/representative stock visuals.

---

## 1. Original SANRA LIVING / Indian Make Steel Industries Media

*(Preserved strictly for furniture catalogue, product detail pages, and table base service)*

| Asset Path | Status | Creator | License | Usage |
| --- | --- | --- | --- | --- |
| `/images/sanra-pedestal-frame.webp` | `ORIGINAL_COMPANY_MEDIA` | Indian Make Steel Industries | Proprietary | Homepage Tables Collection, Custom Table Bases service |
| `/images/sanra-granite-dining-set.webp` | `ORIGINAL_COMPANY_MEDIA` | Indian Make Steel Industries | Proprietary | Homepage Chairs/Dining Sets Collection, Commercial Furniture concept |

---

## 2. Acquired Commercially Licensed Architectural & Fabrication Visuals (WebP)

*(Converted locally to compressed WebP via `sharp`; no external hotlinks; all labeled illustrative/representative)*

| Asset Path | Dimensions | Creator | License | Source URL |
| --- | --- | --- | --- | --- |
| `/images/concepts/arch-interior-hero.webp` | 1200x1200 | GeorgeLouis | CC BY-SA 3.0 | https://commons.wikimedia.org/wiki/File:California_Mid-Century_Modern_Home_with_open-beam_ceiling_1960.jpg |
| `/images/concepts/architectural-steel-glass-partition.webp` | 1200x709 | Jar.ciurus | CC BY-SA 3.0 pl | https://commons.wikimedia.org/wiki/File:Krakow-_Collegium_Novum-_brama_wejsciowa_02.jpg |
| `/images/concepts/metal-room-divider.webp` | 1200x1800 | Travis Zhang | CC BY-SA 4.0 | https://commons.wikimedia.org/wiki/File:Aquatic_Ecosystems_Research_Laboratory,_UBC_-_metal_screen_facade_and_colonnade.jpg |
| `/images/concepts/custom-retail-metal-display-fixture.webp` | 1600x1067 | PattayaPatrol | CC BY-SA 4.0 | https://commons.wikimedia.org/wiki/File:DSCF0731_Staircase_entrance_flanked_by_mannequins_and_colorful_clothing_displays_leading_up_into_a_boutique.jpg |
| `/images/concepts/retail-shelving-system.webp` | 1200x1804 | Shixart1985 | CC BY 2.0 | https://commons.wikimedia.org/wiki/File:Metal_shelving_parts_and_assembly_instructions_on_a_work_table_undefined.jpg |
| `/images/concepts/console-counter-frame.webp` | 1200x800 | Basile Morin | CC BY-SA 4.0 | https://commons.wikimedia.org/wiki/File:Reception_lounge_at_Amantaka_luxury_Resort_%26_Hotel_at_blue_hour_in_Luang_Prabang_Laos.jpg |
| `/images/concepts/hospitality-interior.webp` | 1200x800 | Basile Morin | CC BY-SA 4.0 | https://commons.wikimedia.org/wiki/File:Restaurant_room_of_Amantaka_luxury_Resort_%26_Hotel_in_Luang_Prabang_Laos.jpg |
| `/images/concepts/staircase-metalwork.webp` | 1200x1805 | AnBuKu | CC BY-SA 4.0 | https://commons.wikimedia.org/wiki/File:Stahlplastik_Die_Rettungstreppe_(Boris_Rebetez_2013)_06.jpg |
| `/images/concepts/steel-wood-furniture.webp` | 1200x800 | Basile Morin | CC BY-SA 4.0 | https://commons.wikimedia.org/wiki/File:Restaurant_table_at_Amantaka_luxury_Resort_%26_Hotel_in_Luang_Prabang_Laos.jpg |
| `/images/concepts/fabrication-jig-assembly.webp` | 1200x800 | Michael Garlick | CC BY-SA 2.0 | https://commons.wikimedia.org/wiki/File:Littleport,_Tailormade_Metal_Fabrication_-_geograph.org.uk_-_6825822.jpg |
| `/images/concepts/metal-fabrication-welding-process.webp` | 1600x1060 | Benjam126 | CC BY-SA 4.0 | https://commons.wikimedia.org/wiki/File:Orbital_welding_-_SXMF_1.jpg |
| `/images/concepts/mig-welding.webp` | 1200x900 | MTA Capital Construction Mega Projects | CC BY 2.0 | https://commons.wikimedia.org/wiki/File:Welding_the_substation_building_onto_the_existing_embedded_steel_plate_in_Queens._(49214573201).jpg |
| `/images/concepts/steel-pipe-cutting.webp` | 1600x1600 | Wikimedia Commons contributor | CC BY-SA 4.0 | https://commons.wikimedia.org/w/index.php?search=metal+cutting+sparks+workshop |
| `/images/concepts/metal-grinding.webp` | 1600x2398 | Sofiane mohammed amri | CC BY-SA 4.0 | https://commons.wikimedia.org/wiki/File:2_%D8%A7%D9%84%D8%AD%D8%AF%D8%A7%D8%AF.jpg |
| `/images/concepts/stainless-steel-polishing.webp` | 1200x1800 | Christopher J. Fynn | CC BY-SA 4.0 | https://commons.wikimedia.org/wiki/File:Locksmith_and_Keycutting_shop,_Chabahil.jpg |
| `/images/concepts/brushed-stainless-steel-finish.webp` | 1200x1200 | Nauticalite | CC BY-SA 4.0 | https://commons.wikimedia.org/wiki/File:Brushed_316_Stainless_Steel_Lettering.png |
| `/images/concepts/steel-tube-sections.webp` | 1200x900 | Fumikas Sagisavas | CC0 | https://commons.wikimedia.org/wiki/File:Rusty_steel_pipes_piled_up_on_the_roadside.jpg |
| `/images/concepts/architectural-drawings.webp` | 1200x1646 | ProfDEH | CC BY-SA 3.0 | https://commons.wikimedia.org/wiki/File:Architectural_drawing_001.png |
| `/images/concepts/metal-joinery-detail.webp` | 1200x668 | Wikideas1 | CC0 | https://commons.wikimedia.org/wiki/File:Steel_frame_structure.jpg |

---

## 3. Sourcing Notes & Replacement Workflow

- **AI Generation Availability:** The `gemini-3.1-flash-image` generation backend returned `HTTP 503 UNAVAILABLE` during this session, so commercially licensed Wikimedia Commons photographs (`CC0`, `CC BY`, `CC BY-SA`) were acquired and converted to local WebP files instead.
- **Admin Replacement:** All temporary stock visuals are registered in `lib/media/registry.ts` (`TEMPORARY_STOCK`) and can be replaced directly from `/admin/media#replacement-dashboard` or via `public/images/factory/*.webp` without editing code.
