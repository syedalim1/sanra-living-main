-- Isolated PostgreSQL integration tests for production-readiness migration.
-- Run after applying all migrations (including re-running 20261130120000_production_readiness.sql).
-- All fixture writes are rolled back cleanly.
\set ON_ERROR_STOP on
BEGIN;

DO $test$
DECLARE
  v_actor constant text := 'pg-integration@example.test';
  v_ms_prod_id uuid;
  v_ss_prod_id uuid;
  v_mixed_quote_id uuid;
  v_single_quote_id uuid;
  v_unconfigured_quote_id uuid;
  v_order_id uuid;
  v_order public.orders;
  v_pay_1 uuid;
  v_pay_2 uuid;
  v_created record;
  v_ms_years text;
  v_ss_years text;
BEGIN
  -- 1. Verify RLS & RPC privileges
  IF NOT EXISTS (
    SELECT 1 FROM pg_class c
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public' AND c.relname = 'order_payments' AND c.relrowsecurity
  ) THEN
    RAISE EXCEPTION 'order_payments RLS is not enabled';
  END IF;

  IF has_table_privilege('anon', 'public.order_payments', 'SELECT')
    OR has_table_privilege('authenticated', 'public.order_payments', 'SELECT')
    OR has_function_privilege('anon', 'public.admin_create_order(jsonb,jsonb,text)', 'EXECUTE')
    OR has_function_privilege('authenticated', 'public.admin_update_order(uuid,jsonb,text)', 'EXECUTE')
    OR has_function_privilege('anon', 'public.admin_record_order_payment(uuid,date,numeric,text,text,text,text)', 'EXECUTE')
    OR has_function_privilege('authenticated', 'public.admin_delete_order_payment(uuid,text)', 'EXECUTE')
    OR has_function_privilege('anon', 'public.admin_convert_quotation_to_order(uuid,text,text,text)', 'EXECUTE')
    OR has_function_privilege('anon', 'public.admin_convert_quotation_to_order(uuid,text,text,text,integer,text)', 'EXECUTE')
  THEN
    RAISE EXCEPTION 'Security privileges on order_payments or admin RPCs are too broad';
  END IF;

  -- 2. Verify NO unapproved warranty defaults were seeded on build_categories
  IF EXISTS (
    SELECT 1 FROM public.build_categories WHERE warranty_years IS NOT NULL OR warranty_terms IS NOT NULL
  ) THEN
    RAISE EXCEPTION 'build_categories should not have unapproved seeded warranty defaults';
  END IF;

  -- 3. Verify unconfigured quote conversion leaves orders.warranty_years NULL (no unapproved fallback)
  v_unconfigured_quote_id := public.submit_catalog_quotation(
    '{"reference":"PG-TEST-UNCONFIGURED","lead_source":"WEB_ENQUIRY","valid_until":"2030-06-01"}',
    '[{"sku":"PG-UNCONF","product_name":"Unconfigured Item","quantity":1,"unit_price":1000,"price_basis":"GST_EXCLUSIVE","gst_rate":18,"requires_quote":false}]'
  );
  v_order_id := public.admin_convert_quotation_to_order(v_unconfigured_quote_id, 'Test Customer', '9876543210', v_actor);
  SELECT * INTO v_order FROM public.orders WHERE id = v_order_id;
  IF v_order.warranty_years IS NOT NULL THEN
    RAISE EXCEPTION 'Unconfigured quote conversion fabricated warranty_years=%', v_order.warranty_years;
  END IF;

  -- 4. Verify mixed-product warranty handling preserves per-item durations without inflating shorter item
  INSERT INTO public.products (
    sku, name, category, product_type, base_length_ft, base_width_ft, base_height_ft,
    warranty_text, warranty_years, warranty_terms, main_image_url, is_active
  ) VALUES
  (
    'PG-MIX-MS', 'Mixed MS Chair', 'SS & MS Chairs', 'CHAIR', 1.5, 1.5, 2.5,
    '3-Yr MS Weld', 3, 'MS 3-year weld terms', '/images/product-placeholder.svg', false
  ),
  (
    'PG-MIX-SS', 'Mixed SS Table', 'SS & MS Tables', 'TABLE', 4.0, 2.0, 2.5,
    '10-Yr SS Rust-Free', 10, 'SS 10-year rust-free terms', '/images/product-placeholder.svg', false
  );
  SELECT id INTO v_ms_prod_id FROM public.products WHERE sku = 'PG-MIX-MS';
  SELECT id INTO v_ss_prod_id FROM public.products WHERE sku = 'PG-MIX-SS';

  INSERT INTO public.quotes (reference, lead_source, valid_until)
  VALUES ('PG-TEST-MIXED', 'WEB_ENQUIRY', '2030-06-01')
  RETURNING id INTO v_mixed_quote_id;

  INSERT INTO public.quote_items (
    quote_id, product_id, sku, product_name, quantity, unit_price, line_total, price_basis, gst_rate, requires_quote
  ) VALUES
  (v_mixed_quote_id, v_ms_prod_id, 'PG-MIX-MS', 'Mixed MS Chair', 4, 2000, 8000, 'GST_EXCLUSIVE', 18, false),
  (v_mixed_quote_id, v_ss_prod_id, 'PG-MIX-SS', 'Mixed SS Table', 1, 10000, 10000, 'GST_EXCLUSIVE', 18, false);

  v_order_id := public.admin_convert_quotation_to_order(v_mixed_quote_id, 'Mixed Buyer', '9876543211', v_actor);
  SELECT * INTO v_order FROM public.orders WHERE id = v_order_id;

  IF v_order.warranty_years IS NOT NULL THEN
    RAISE EXCEPTION 'Mixed warranty order should leave order-level warranty_years NULL, got %', v_order.warranty_years;
  END IF;

  SELECT el->>'warranty_years' INTO v_ms_years
  FROM jsonb_array_elements(v_order.configured_items_json) AS el
  WHERE el->>'sku' = 'PG-MIX-MS';

  SELECT el->>'warranty_years' INTO v_ss_years
  FROM jsonb_array_elements(v_order.configured_items_json) AS el
  WHERE el->>'sku' = 'PG-MIX-SS';

  IF v_ms_years <> '3' OR v_ss_years <> '10' THEN
    RAISE EXCEPTION 'Mixed warranty items lost per-item warranty years: MS=%, SS=%', v_ms_years, v_ss_years;
  END IF;

  -- Single-product quote resolves uniform warranty_years automatically
  INSERT INTO public.quotes (reference, lead_source, valid_until)
  VALUES ('PG-TEST-SINGLE', 'WEB_ENQUIRY', '2030-06-01')
  RETURNING id INTO v_single_quote_id;
  INSERT INTO public.quote_items (
    quote_id, product_id, sku, product_name, quantity, unit_price, line_total, price_basis, gst_rate, requires_quote
  ) VALUES
  (v_single_quote_id, v_ss_prod_id, 'PG-MIX-SS', 'Mixed SS Table', 2, 10000, 20000, 'GST_EXCLUSIVE', 18, false);

  v_order_id := public.admin_convert_quotation_to_order(v_single_quote_id, 'Single Buyer', '9876543212', v_actor);
  SELECT * INTO v_order FROM public.orders WHERE id = v_order_id;
  IF v_order.warranty_years <> 10 THEN
    RAISE EXCEPTION 'Single-product quote expected 10 years, got %', v_order.warranty_years;
  END IF;

  -- 5. Verify separated READY and DELIVERED stages
  UPDATE public.orders SET current_stage = 'READY' WHERE id = v_order_id;
  INSERT INTO public.order_stage_events (order_id, stage, note) VALUES (v_order_id, 'READY', 'QC complete');
  UPDATE public.orders SET current_stage = 'DELIVERED', delivered_on = '2026-11-30', warranty_expiry_date = '2036-11-30' WHERE id = v_order_id;
  INSERT INTO public.order_stage_events (order_id, stage, note) VALUES (v_order_id, 'DELIVERED', 'Handed over');

  -- 6. Verify atomic order creation & payment ledger trigger consistency
  SELECT * INTO v_created FROM public.admin_create_order(
    '{
      "customer_name_full":"Ledger Tester",
      "customer_phone_full":"9876543219",
      "customer_name_masked":"L***er",
      "phone_last_4":"3219",
      "total_amount":5000,
      "warranty_years":7,
      "configured_items_json":[{"name":"Test Bench","size":"Standard","quantity":1}]
    }'::jsonb,
    '{
      "amount":1500,
      "payment_date":"2026-11-28",
      "method":"UPI",
      "reference":"UTR-INIT-01"
    }'::jsonb,
    v_actor
  );

  SELECT * INTO v_order FROM public.orders WHERE id = v_created.id;
  IF v_order.advance_paid <> 1500 OR v_order.balance_due <> 3500 THEN
    RAISE EXCEPTION 'Initial payment trigger failed: paid=%, bal=%', v_order.advance_paid, v_order.balance_due;
  END IF;

  v_pay_2 := public.admin_record_order_payment(v_created.id, '2026-11-30', 1000, 'BANK_TRANSFER', 'NEFT-99', 'Second installment', v_actor);
  SELECT * INTO v_order FROM public.orders WHERE id = v_created.id;
  IF v_order.advance_paid <> 2500 OR v_order.balance_due <> 2500 THEN
    RAISE EXCEPTION 'Second payment trigger failed: paid=%, bal=%', v_order.advance_paid, v_order.balance_due;
  END IF;

  -- Overpayment must be rejected
  BEGIN
    PERFORM public.admin_record_order_payment(v_created.id, '2026-11-30', 3000, 'CASH', NULL, NULL, v_actor);
    RAISE EXCEPTION 'Overpayment was accepted';
  EXCEPTION WHEN raise_exception THEN
    IF SQLERRM NOT LIKE 'Payment exceeds remaining balance%' THEN RAISE; END IF;
  END;

  -- Reducing total_amount below recorded payments must be rejected
  BEGIN
    PERFORM public.admin_update_order(
      v_created.id,
      '{
        "customer_name_full":"Ledger Tester",
        "customer_phone_full":"9876543219",
        "customer_name_masked":"L***er",
        "phone_last_4":"3219",
        "total_amount":2000
      }'::jsonb,
      v_actor
    );
    RAISE EXCEPTION 'Total reduction below recorded payments was accepted';
  EXCEPTION WHEN raise_exception THEN
    IF SQLERRM NOT LIKE 'Order total%cannot be less than total recorded payments%' THEN RAISE; END IF;
  END;

  -- Deleting payment entry recalculates advance_paid & balance_due automatically
  PERFORM public.admin_delete_order_payment(v_pay_2, v_actor);
  SELECT * INTO v_order FROM public.orders WHERE id = v_created.id;
  IF v_order.advance_paid <> 1500 OR v_order.balance_due <> 3500 THEN
    RAISE EXCEPTION 'Delete payment trigger failed: paid=%, bal=%', v_order.advance_paid, v_order.balance_due;
  END IF;

  SELECT id INTO v_pay_1 FROM public.order_payments WHERE order_id = v_created.id LIMIT 1;
  IF v_pay_1 IS NULL THEN
    RAISE EXCEPTION 'Expected initial payment row to remain';
  END IF;
END;
$test$;

ROLLBACK;
