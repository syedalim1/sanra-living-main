-- Verifies existing pre-migration data preservation, opening ledger backfill,
-- delivery date integrity, quote conversion compatibility, and RPC/table permissions.
\set ON_ERROR_STOP on
BEGIN;

DO $verify$
DECLARE
  v_adv public.orders;
  v_zero public.orders;
  v_pre_quote_id uuid;
  v_pre_order_id uuid;
  v_pay_id uuid;
  v_opening_count int;
  v_opening_amt numeric;
BEGIN
  -- 1. Existing orders preserved cleanly
  SELECT * INTO v_adv FROM public.orders WHERE tracking_code = 'PRE-ORDER-ADV';
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Pre-existing order PRE-ORDER-ADV missing after migration';
  END IF;
  IF v_adv.total_amount <> 24000 OR v_adv.advance_paid <> 9000 OR v_adv.balance_due <> 15000
    OR v_adv.warranty_years <> 10 OR v_adv.delivered_on <> DATE '2026-10-15'
    OR v_adv.warranty_expiry_date <> DATE '2036-10-15' OR v_adv.current_stage <> 'READY'
  THEN
    RAISE EXCEPTION 'Pre-existing order PRE-ORDER-ADV mutated unexpectedly';
  END IF;

  -- Backfilled opening balance ledger entry exists cleanly
  SELECT count(*), coalesce(sum(amount), 0) INTO v_opening_count, v_opening_amt
  FROM public.order_payments
  WHERE order_id = v_adv.id AND reference = 'OPENING-BALANCE';
  IF v_opening_count <> 1 OR v_opening_amt <> 9000 THEN
    RAISE EXCEPTION 'Expected 1 backfilled opening balance row (9000), got count=% sum=%', v_opening_count, v_opening_amt;
  END IF;

  -- Subsequent payment keeps ledger + order totals synchronized
  v_pay_id := public.admin_record_order_payment(
    v_adv.id, DATE '2026-11-30', 6000, 'UPI', 'UTR-CI-01', 'Balance installment', 'ci-verify@example.test'
  );
  SELECT * INTO v_adv FROM public.orders WHERE id = v_adv.id;
  IF v_adv.advance_paid <> 15000 OR v_adv.balance_due <> 9000 THEN
    RAISE EXCEPTION 'Subsequent payment trigger mismatch on pre-existing order: paid=% bal=%', v_adv.advance_paid, v_adv.balance_due;
  END IF;

  -- Clean up test installment and confirm totals restore to 9000 / 15000
  PERFORM public.admin_delete_order_payment(v_pay_id, 'ci-verify@example.test');
  SELECT * INTO v_adv FROM public.orders WHERE id = v_adv.id;
  IF v_adv.advance_paid <> 9000 OR v_adv.balance_due <> 15000 THEN
    RAISE EXCEPTION 'Delete payment restore failed: paid=% bal=%', v_adv.advance_paid, v_adv.balance_due;
  END IF;

  -- Zero-advance pre-existing order must have 0 ledger rows
  SELECT * INTO v_zero FROM public.orders WHERE tracking_code = 'PRE-ORDER-ZERO';
  IF NOT FOUND OR v_zero.advance_paid <> 0 OR v_zero.balance_due <> 12000 OR v_zero.warranty_years <> 5 THEN
    RAISE EXCEPTION 'Pre-existing order PRE-ORDER-ZERO mutated unexpectedly';
  END IF;
  IF EXISTS (SELECT 1 FROM public.order_payments WHERE order_id = v_zero.id) THEN
    RAISE EXCEPTION 'Unexpected payment row created for zero-advance order';
  END IF;

  -- 2. Pre-existing quote converts cleanly via legacy 4-arg RPC without invented warranty
  SELECT id INTO v_pre_quote_id FROM public.quotes WHERE reference = 'PRE-QUOTE-01';
  v_pre_order_id := public.admin_convert_quotation_to_order(
    v_pre_quote_id, 'Pre Quote Customer', '9876543299', 'ci-verify@example.test'
  );
  IF NOT EXISTS (
    SELECT 1 FROM public.orders WHERE id = v_pre_order_id AND warranty_years IS NULL AND current_stage = 'PIPE_CUT'
  ) THEN
    RAISE EXCEPTION 'Pre-existing quote conversion failed or fabricated warranty_years';
  END IF;

  -- 3. Pre-existing products preserved cleanly
  IF NOT EXISTS (SELECT 1 FROM public.products WHERE sku = 'PRE-PROD-ACTIVE' AND is_active = true AND warranty_years IS NULL)
    OR NOT EXISTS (SELECT 1 FROM public.products WHERE sku = 'PRE-PROD-DRAFT' AND is_active = false AND warranty_years IS NULL)
  THEN
    RAISE EXCEPTION 'Pre-existing products were altered or unexpectedly seeded';
  END IF;

  -- 4. RPC permission lockdown across new/updated functions
  IF has_function_privilege('anon', 'public.admin_save_catalog_product(uuid,jsonb,jsonb,text)', 'EXECUTE')
    OR has_function_privilege('authenticated', 'public.admin_save_catalog_product(uuid,jsonb,jsonb,text)', 'EXECUTE')
    OR has_function_privilege('anon', 'public.admin_duplicate_catalog_product(uuid,text)', 'EXECUTE')
    OR has_function_privilege('authenticated', 'public.admin_duplicate_catalog_product(uuid,text)', 'EXECUTE')
    OR has_function_privilege('anon', 'public.sync_order_payment_totals()', 'EXECUTE')
    OR has_function_privilege('authenticated', 'public.sync_order_payment_totals()', 'EXECUTE')
    OR NOT has_function_privilege('service_role', 'public.admin_create_order(jsonb,jsonb,text)', 'EXECUTE')
    OR NOT has_function_privilege('service_role', 'public.admin_update_order(uuid,jsonb,text)', 'EXECUTE')
    OR NOT has_function_privilege('service_role', 'public.admin_save_catalog_product(uuid,jsonb,jsonb,text)', 'EXECUTE')
  THEN
    RAISE EXCEPTION 'RPC privilege verification failed';
  END IF;
END;
$verify$;

ROLLBACK;
