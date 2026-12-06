-- Run against an isolated PostgreSQL database after applying the migrations.
-- All fixture writes are rolled back.
\set ON_ERROR_STOP on
BEGIN;

DO $test$
DECLARE
  fixture_quote_id uuid;
  order_id uuid;
  unresolved_id uuid;
  orphan_quote_id uuid;
  orphan_order_id uuid;
  saved_order public.orders;
  saved_quote public.quotes;
  actor constant text := 'quote-regression@example.test';
  stage_events_before int;
  legacy_quote_id uuid;
BEGIN
  IF has_function_privilege('anon', 'public.admin_convert_quotation_to_order(uuid,text,text,text)', 'EXECUTE')
    OR has_function_privilege('authenticated', 'public.admin_negotiate_quotation_item(uuid,uuid,numeric,text,text)', 'EXECUTE')
    OR has_function_privilege('anon', 'public.submit_catalog_quotation(jsonb,jsonb)', 'EXECUTE')
    OR has_function_privilege('authenticated', 'public.admin_quote_totals(uuid)', 'EXECUTE')
  THEN RAISE EXCEPTION 'Quotation RPC permissions are too broad'; END IF;

  fixture_quote_id := public.submit_catalog_quotation(
    '{"reference":"QUOTE-REGRESSION-MIXED","lead_source":"WEB_ENQUIRY","valid_until":"2030-04-01"}',
    '[
      {"sku":"SQL-EXCL","product_name":"Exclusive fixture","quantity":2,"unit_price":100,"price_basis":"GST_EXCLUSIVE","gst_rate":18,"requires_quote":false,"public_snapshot_json":{"size":"4 × 2 ft","finish":"Matte"}},
      {"sku":"SQL-INCL","product_name":"Inclusive fixture","quantity":1,"unit_price":112,"price_basis":"GST_INCLUSIVE","gst_rate":12,"requires_quote":false},
      {"sku":"SQL-PENDING","product_name":"Pending fixture","quantity":3,"requires_quote":true}
    ]'
  );

  SELECT * INTO saved_quote FROM public.quotes q WHERE q.id = fixture_quote_id;
  IF saved_quote.price_basis <> 'MIXED' OR saved_quote.subtotal <> 300 OR saved_quote.gst_amount <> 48 OR saved_quote.total_amount <> 348
  THEN RAISE EXCEPTION 'Mixed submitted quotation totals are incorrect'; END IF;

  BEGIN
    PERFORM public.admin_convert_quotation_to_order(fixture_quote_id, NULL, NULL, actor);
    RAISE EXCEPTION 'Conversion accepted a missing customer name';
  EXCEPTION WHEN raise_exception THEN
    IF SQLERRM NOT LIKE 'Enter the customer%name%' THEN RAISE; END IF;
  END;
  BEGIN
    PERFORM public.admin_convert_quotation_to_order(fixture_quote_id, 'Local Contact', '01-1234', actor);
    RAISE EXCEPTION 'Conversion accepted an invalid phone';
  EXCEPTION WHEN raise_exception THEN
    IF SQLERRM NOT LIKE 'Enter the customer%valid 10-digit Indian mobile number%' THEN RAISE; END IF;
  END;
  BEGIN
    PERFORM public.admin_convert_quotation_to_order(fixture_quote_id, 'Local Contact', '+91 70000 00001', actor);
    RAISE EXCEPTION 'Conversion accepted an unpriced line';
  EXCEPTION WHEN raise_exception THEN
    IF SQLERRM NOT LIKE 'Confirm a selling price%' THEN RAISE; END IF;
  END;

  SELECT id INTO unresolved_id FROM public.quote_items i WHERE i.quote_id = saved_quote.id AND i.sku = 'SQL-PENDING';
  BEGIN
    PERFORM public.admin_negotiate_quotation_item(fixture_quote_id, unresolved_id, 10.03, 'GST_EXCLUSIVE', NULL);
    RAISE EXCEPTION 'Expected audit failure during negotiation';
  EXCEPTION WHEN not_null_violation THEN NULL;
  END;
  IF EXISTS (SELECT 1 FROM public.quote_items WHERE id = unresolved_id AND negotiated_unit_price IS NOT NULL)
  THEN RAISE EXCEPTION 'A failed negotiation persisted a price'; END IF;

  PERFORM public.admin_negotiate_quotation_item(fixture_quote_id, unresolved_id, 10.03, 'GST_EXCLUSIVE', actor);
  SELECT * INTO saved_quote FROM public.quotes q WHERE q.id = fixture_quote_id;
  IF saved_quote.status <> 'NEGOTIATION' OR saved_quote.subtotal <> 330.09 OR saved_quote.gst_amount <> 53.42 OR saved_quote.total_amount <> 383.51
  THEN RAISE EXCEPTION 'Negotiation did not recalculate GST and the final total'; END IF;

  SELECT count(*) INTO stage_events_before FROM public.order_stage_events;
  BEGIN
    PERFORM public.admin_convert_quotation_to_order(fixture_quote_id, 'Local Contact', '+91 70000 00001', NULL);
    RAISE EXCEPTION 'Expected audit failure during conversion';
  EXCEPTION WHEN not_null_violation THEN NULL;
  END;
  IF EXISTS (SELECT 1 FROM public.orders o WHERE o.quote_id = saved_quote.id)
    OR EXISTS (SELECT 1 FROM public.quotes q WHERE q.id = fixture_quote_id
      AND (q.converted_order_id IS NOT NULL OR q.customer_name IS NOT NULL OR q.phone IS NOT NULL OR q.status <> 'NEGOTIATION'))
    OR (SELECT count(*) FROM public.order_stage_events) <> stage_events_before
  THEN RAISE EXCEPTION 'Conversion did not roll back all writes on audit failure'; END IF;

  order_id := public.admin_convert_quotation_to_order(fixture_quote_id, 'Local Contact', '+91 70000 00001', actor);
  SELECT * INTO saved_order FROM public.orders o WHERE o.id = order_id;
  IF saved_order.current_stage <> 'PIPE_CUT' OR saved_order.customer_phone_full <> '7000000001' OR saved_order.phone_last_4 <> '0001'
    OR saved_order.customer_name_full <> 'Local Contact' OR saved_order.customer_name_masked <> 'L***ct'
    OR saved_order.total_amount <> 383.51 OR saved_order.advance_paid <> 0 OR saved_order.balance_due <> 383.51
    OR saved_order.quote_pricing_snapshot->'gst_amount' <> '53.42'::jsonb
    OR NOT EXISTS (
      SELECT 1 FROM jsonb_array_elements(saved_order.configured_items_json) AS i
      WHERE i->>'sku' = 'SQL-PENDING' AND i->'unit_price' = '10.03'::jsonb AND i->'quantity' = '3'::jsonb
    )
  THEN RAISE EXCEPTION 'The converted order has incorrect contact, pricing or stage data'; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.quotes q WHERE q.id = fixture_quote_id AND q.status = 'CONFIRMED'
    AND q.converted_order_id = saved_order.id AND q.customer_name = 'Local Contact' AND q.phone = '7000000001')
  THEN RAISE EXCEPTION 'Converted quotation link or contact details were not saved'; END IF;

  IF public.admin_convert_quotation_to_order(fixture_quote_id, NULL, NULL, actor) <> order_id
    OR (SELECT count(*) FROM public.orders o WHERE o.quote_id = saved_quote.id) <> 1
    OR (SELECT count(*) FROM public.order_stage_events e WHERE e.order_id = saved_order.id AND e.stage = 'PIPE_CUT') <> 1
    OR (SELECT count(*) FROM public.admin_audit_log WHERE target_id = saved_order.id::text AND action = 'CONVERT_QUOTE_TO_ORDER') <> 1
  THEN RAISE EXCEPTION 'A repeated conversion created duplicate writes'; END IF;

  BEGIN
    PERFORM public.admin_negotiate_quotation_item(fixture_quote_id, unresolved_id, 20, NULL, actor);
    RAISE EXCEPTION 'A converted quote accepted a price change';
  EXCEPTION WHEN raise_exception THEN
    IF SQLERRM NOT LIKE 'This quotation already has an order%' THEN RAISE; END IF;
  END;

  INSERT INTO public.quotes (reference, valid_until) VALUES ('QUOTE-REGRESSION-ORPHAN', '2030-04-01')
  RETURNING id INTO orphan_quote_id;
  INSERT INTO public.orders (quote_id, customer_name_masked, customer_phone_full, phone_last_4,
    total_amount, advance_paid, balance_due)
  VALUES (orphan_quote_id, 'L***ct', '7000000001', '0001', 20, 0, 20) RETURNING id INTO orphan_order_id;
  order_id := public.admin_convert_quotation_to_order(orphan_quote_id, NULL, NULL, actor);
  IF order_id <> orphan_order_id
    OR NOT EXISTS (SELECT 1 FROM public.quotes WHERE id = orphan_quote_id AND converted_order_id = orphan_order_id)
  THEN RAISE EXCEPTION 'A conversion retry did not recover the existing order link'; END IF;

  INSERT INTO public.quotes (reference, valid_until, customer_name, phone, price_basis, gst_rate)
  VALUES ('QUOTE-REGRESSION-LEGACY', '2030-04-01', 'Local Contact', '7000000001', 'GST_INCLUSIVE', 5)
  RETURNING id INTO legacy_quote_id;
  INSERT INTO public.quote_items (quote_id, sku, product_name, quantity, unit_price, negotiated_unit_price)
  VALUES (legacy_quote_id, 'SQL-LEGACY', 'Legacy fixture', 2, 12, 10.5);
  order_id := public.admin_convert_quotation_to_order(legacy_quote_id, NULL, NULL, actor);
  SELECT * INTO saved_order FROM public.orders o WHERE o.id = order_id;
  IF saved_order.total_amount <> 21 OR saved_order.quote_pricing_snapshot->'gst_amount' <> '1'::jsonb
    OR saved_order.quote_pricing_snapshot->'subtotal' <> '20'::jsonb
  THEN RAISE EXCEPTION 'Legacy conversion lost the negotiated price or recorded GST rate'; END IF;

  BEGIN
    PERFORM public.submit_catalog_quotation(
      '{"reference":"QUOTE-REGRESSION-BROKEN","lead_source":"WEB_ENQUIRY","valid_until":"2030-04-01"}',
      '[{"sku":"SQL-INVALID","product_name":"Invalid fixture","quantity":0,"requires_quote":true}]'
    );
    RAISE EXCEPTION 'Invalid quotation items were accepted';
  EXCEPTION WHEN check_violation THEN NULL;
  END;
  IF EXISTS (SELECT 1 FROM public.quotes WHERE reference = 'QUOTE-REGRESSION-BROKEN')
  THEN RAISE EXCEPTION 'An invalid enquiry left behind a partial quotation'; END IF;
END;
$test$;

ROLLBACK;
