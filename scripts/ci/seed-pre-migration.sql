-- Representative pre-migration records inserted under the previous repository schema
-- BEFORE applying 20261130120000_production_readiness.sql.
\set ON_ERROR_STOP on

INSERT INTO public.products (
  sku, name, category, product_type, base_length_ft, base_width_ft, base_height_ft,
  frame_material, short_description, warranty_text, main_image_url, is_active
) VALUES
(
  'PRE-PROD-ACTIVE',
  'Pre-Migration Active Table',
  'SS & MS Tables',
  'TABLE',
  4.0,
  2.0,
  2.5,
  'SS',
  'Existing live catalog table before migration.',
  '10-Yr Structural Warranty',
  '/images/product-placeholder.svg',
  true
),
(
  'PRE-PROD-DRAFT',
  'Pre-Migration Draft Chair',
  'SS & MS Chairs',
  'CHAIR',
  1.5,
  1.5,
  2.75,
  'MS',
  'Existing draft chair before migration.',
  '5-Yr Frame Warranty',
  '/images/product-placeholder.svg',
  false
);

-- Pre-existing order with advance paid (must be preserved & backfilled into order_payments)
INSERT INTO public.orders (
  tracking_code,
  customer_name_full,
  customer_name_masked,
  customer_phone_full,
  phone_last_4,
  configured_items_json,
  total_amount,
  advance_paid,
  balance_due,
  current_stage,
  warranty_years,
  delivered_on,
  warranty_expiry_date,
  notes_internal
) VALUES
(
  'PRE-ORDER-ADV',
  'Existing Advance Buyer',
  'E***er',
  '9876500001',
  '0001',
  '[{"name":"Pre-Migration Active Table","size":"4x2 ft","quantity":2}]'::jsonb,
  24000.00,
  9000.00,
  15000.00,
  'READY',
  10,
  '2026-10-15',
  '2036-10-15',
  'Seeded before 20261130120000_production_readiness migration'
),
(
  'PRE-ORDER-ZERO',
  'Existing Zero Advance Buyer',
  'Z***er',
  '9876500002',
  '0002',
  '[{"name":"Pre-Migration Draft Chair","size":"Standard","quantity":4}]'::jsonb,
  12000.00,
  0.00,
  12000.00,
  'WELDED',
  5,
  NULL,
  NULL,
  'Zero advance seeded before migration'
);

-- Pre-existing submitted quotation
SELECT public.submit_catalog_quotation(
  '{"reference":"PRE-QUOTE-01","lead_source":"WEB_ENQUIRY","valid_until":"2030-08-01"}',
  '[
    {"sku":"PRE-PROD-ACTIVE","product_name":"Pre-Migration Active Table","quantity":2,"unit_price":12000,"price_basis":"GST_EXCLUSIVE","gst_rate":18,"requires_quote":false}
  ]'
);
