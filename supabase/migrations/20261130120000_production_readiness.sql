-- Production readiness additive migration.
-- Safe, idempotent, preserves all existing products, quotations, orders, RLS, and permissions.

-- 1. Configurable warranty periods & terms per product, build category (material/grade), and order.
--    No unapproved default warranty numbers or terms are pre-seeded.
ALTER TABLE public.products
  ADD COLUMN IF NOT EXISTS warranty_years INT CHECK (warranty_years IS NULL OR warranty_years BETWEEN 0 AND 50),
  ADD COLUMN IF NOT EXISTS warranty_terms TEXT;

ALTER TABLE public.build_categories
  ADD COLUMN IF NOT EXISTS warranty_years INT CHECK (warranty_years IS NULL OR warranty_years BETWEEN 0 AND 50),
  ADD COLUMN IF NOT EXISTS warranty_terms TEXT;

ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS warranty_terms TEXT;

-- Allow orders.warranty_years to be NULL when unconfigured or mixed per item.
ALTER TABLE public.orders
  ALTER COLUMN warranty_years DROP NOT NULL,
  ALTER COLUMN warranty_years DROP DEFAULT;

-- 2. Separate READY and DELIVERED / Handover order stages.
DO $$
DECLARE
  con_name text;
BEGIN
  FOR con_name IN
    SELECT c.conname
    FROM pg_constraint c
    JOIN pg_class t ON t.oid = c.conrelid
    JOIN pg_namespace n ON n.oid = t.relnamespace
    WHERE n.nspname = 'public'
      AND t.relname = 'orders'
      AND c.contype = 'c'
      AND pg_get_constraintdef(c.oid) ~* '\ycurrent_stage\y'
  LOOP
    EXECUTE format('ALTER TABLE public.orders DROP CONSTRAINT %I', con_name);
  END LOOP;

  ALTER TABLE public.orders
    ADD CONSTRAINT orders_current_stage_check
    CHECK (current_stage IN ('PIPE_CUT', 'WELDED', 'COATED', 'MASTER_CHECKED', 'READY', 'DELIVERED'));

  FOR con_name IN
    SELECT c.conname
    FROM pg_constraint c
    JOIN pg_class t ON t.oid = c.conrelid
    JOIN pg_namespace n ON n.oid = t.relnamespace
    WHERE n.nspname = 'public'
      AND t.relname = 'order_stage_events'
      AND c.contype = 'c'
      AND pg_get_constraintdef(c.oid) ~* '\ystage\y'
  LOOP
    EXECUTE format('ALTER TABLE public.order_stage_events DROP CONSTRAINT %I', con_name);
  END LOOP;

  ALTER TABLE public.order_stage_events
    ADD CONSTRAINT order_stage_events_stage_check
    CHECK (stage IN ('PIPE_CUT', 'WELDED', 'COATED', 'MASTER_CHECKED', 'READY', 'DELIVERED'));
END $$;

-- 3. Private order payment history ledger (admin / service_role only).
CREATE TABLE IF NOT EXISTS public.order_payments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  payment_date DATE NOT NULL,
  amount NUMERIC(12, 2) NOT NULL CHECK (amount > 0),
  method TEXT NOT NULL CHECK (method IN ('UPI', 'BANK_TRANSFER', 'CASH', 'CHEQUE', 'CARD', 'OTHER')),
  reference TEXT,
  note TEXT,
  recorded_by TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS order_payments_order_date_idx
  ON public.order_payments (order_id, payment_date DESC, created_at DESC);

ALTER TABLE public.order_payments ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.order_payments FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.order_payments TO service_role;

-- Backfill opening ledger rows only for existing orders with advance_paid > 0 and no ledger rows yet.
INSERT INTO public.order_payments (order_id, payment_date, amount, method, reference, note, recorded_by)
SELECT
  o.id,
  (o.created_at AT TIME ZONE 'Asia/Kolkata')::date,
  o.advance_paid,
  'OTHER',
  'OPENING-BALANCE',
  'Existing advance recorded prior to payment ledger upgrade',
  'migration'
FROM public.orders o
WHERE o.advance_paid > 0
  AND NOT EXISTS (
    SELECT 1 FROM public.order_payments p WHERE p.order_id = o.id
  );

-- 4. Keep orders.advance_paid and orders.balance_due strictly consistent with order_payments.
CREATE OR REPLACE FUNCTION public.sync_order_payment_totals()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  v_order_id uuid;
  v_order public.orders;
  v_paid numeric(12, 2);
BEGIN
  v_order_id := CASE WHEN TG_OP = 'DELETE' THEN OLD.order_id ELSE NEW.order_id END;

  SELECT * INTO v_order FROM public.orders WHERE id = v_order_id FOR UPDATE;
  IF NOT FOUND THEN
    RETURN NULL;
  END IF;

  SELECT coalesce(round(sum(amount), 2), 0)
  INTO v_paid
  FROM public.order_payments
  WHERE order_id = v_order_id;

  IF v_paid > v_order.total_amount THEN
    RAISE EXCEPTION USING ERRCODE = 'P0001',
      MESSAGE = format('Recorded payments (%s) cannot exceed order total (%s).', v_paid, v_order.total_amount);
  END IF;

  UPDATE public.orders
  SET advance_paid = v_paid,
      balance_due = round(greatest(0, v_order.total_amount - v_paid), 2)
  WHERE id = v_order_id;

  RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS trg_sync_order_payment_totals ON public.order_payments;
CREATE TRIGGER trg_sync_order_payment_totals
  AFTER INSERT OR UPDATE OR DELETE ON public.order_payments
  FOR EACH ROW
  EXECUTE FUNCTION public.sync_order_payment_totals();

-- Atomic order creation RPC (order + initial stage event + optional initial payment + audit).
CREATE OR REPLACE FUNCTION public.admin_create_order(
  p_order jsonb,
  p_payment jsonb,
  p_actor text
)
RETURNS TABLE (id uuid, tracking_code text)
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  v_order_id uuid;
  v_code text;
  v_total numeric(12, 2) := round(coalesce((p_order->>'total_amount')::numeric, 0), 2);
  v_initial_amt numeric(12, 2) := round(coalesce((p_payment->>'amount')::numeric, 0), 2);
  v_method text := coalesce(nullif(btrim(p_payment->>'method'), ''), 'OTHER');
  v_pay_date date := coalesce(nullif(btrim(p_payment->>'payment_date'), '')::date, (now() AT TIME ZONE 'Asia/Kolkata')::date);
BEGIN
  IF v_total < 0 THEN
    RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'Order total cannot be negative.';
  END IF;
  IF v_initial_amt < 0 OR v_initial_amt > v_total THEN
    RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'Initial advance must be between 0 and the order total.';
  END IF;

  INSERT INTO public.orders (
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
    warranty_terms,
    warranty_expiry_date,
    delivered_on,
    notes_internal,
    archived
  ) VALUES (
    p_order->>'customer_name_full',
    p_order->>'customer_name_masked',
    p_order->>'customer_phone_full',
    p_order->>'phone_last_4',
    coalesce(p_order->'configured_items_json', '[]'::jsonb),
    v_total,
    0,
    v_total,
    'PIPE_CUT',
    CASE WHEN nullif(btrim(p_order->>'warranty_years'), '') IS NOT NULL THEN (p_order->>'warranty_years')::int END,
    nullif(btrim(p_order->>'warranty_terms'), ''),
    NULL,
    NULL,
    nullif(btrim(p_order->>'notes_internal'), ''),
    false
  )
  RETURNING orders.id, orders.tracking_code INTO v_order_id, v_code;

  INSERT INTO public.order_stage_events (order_id, stage, note)
  VALUES (v_order_id, 'PIPE_CUT', 'Order created');

  IF v_initial_amt > 0 THEN
    IF v_method NOT IN ('UPI', 'BANK_TRANSFER', 'CASH', 'CHEQUE', 'CARD', 'OTHER') THEN
      RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'Choose a valid payment method.';
    END IF;
    INSERT INTO public.order_payments (
      order_id, payment_date, amount, method, reference, note, recorded_by
    ) VALUES (
      v_order_id,
      v_pay_date,
      v_initial_amt,
      v_method,
      coalesce(nullif(btrim(p_payment->>'reference'), ''), 'INITIAL-ADVANCE'),
      coalesce(nullif(btrim(p_payment->>'note'), ''), 'Initial advance recorded on order creation'),
      p_actor
    );
  END IF;

  INSERT INTO public.admin_audit_log (actor_email, action, target_table, target_id, summary)
  VALUES (p_actor, 'CREATE', 'orders', v_order_id, format('Order %s created', v_code));

  RETURN QUERY SELECT v_order_id, v_code;
END;
$$;

-- Atomic order update RPC that preserves payment ledger consistency.
CREATE OR REPLACE FUNCTION public.admin_update_order(
  p_order_id uuid,
  p_patch jsonb,
  p_actor text
)
RETURNS void
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  v_order public.orders;
  v_paid numeric(12, 2);
  v_total numeric(12, 2) := round(coalesce((p_patch->>'total_amount')::numeric, 0), 2);
BEGIN
  SELECT * INTO STRICT v_order FROM public.orders WHERE id = p_order_id FOR UPDATE;

  SELECT coalesce(round(sum(amount), 2), 0)
  INTO v_paid
  FROM public.order_payments
  WHERE order_id = p_order_id;

  IF v_total < v_paid THEN
    RAISE EXCEPTION USING ERRCODE = 'P0001',
      MESSAGE = format('Order total (%s) cannot be less than total recorded payments (%s).', v_total, v_paid);
  END IF;

  UPDATE public.orders
  SET
    customer_name_full = p_patch->>'customer_name_full',
    customer_name_masked = p_patch->>'customer_name_masked',
    customer_phone_full = p_patch->>'customer_phone_full',
    phone_last_4 = p_patch->>'phone_last_4',
    configured_items_json = coalesce(p_patch->'configured_items_json', configured_items_json),
    total_amount = v_total,
    advance_paid = v_paid,
    balance_due = round(greatest(0, v_total - v_paid), 2),
    warranty_years = CASE
      WHEN p_patch ? 'warranty_years' THEN
        CASE WHEN nullif(btrim(p_patch->>'warranty_years'), '') IS NOT NULL THEN (p_patch->>'warranty_years')::int END
      ELSE warranty_years
    END,
    warranty_terms = CASE
      WHEN p_patch ? 'warranty_terms' THEN nullif(btrim(p_patch->>'warranty_terms'), '')
      ELSE warranty_terms
    END,
    warranty_expiry_date = CASE
      WHEN p_patch ? 'warranty_expiry_date' THEN
        CASE WHEN nullif(btrim(p_patch->>'warranty_expiry_date'), '') IS NOT NULL THEN (p_patch->>'warranty_expiry_date')::date END
      ELSE warranty_expiry_date
    END,
    delivered_on = CASE
      WHEN p_patch ? 'delivered_on' THEN
        CASE WHEN nullif(btrim(p_patch->>'delivered_on'), '') IS NOT NULL THEN (p_patch->>'delivered_on')::date END
      ELSE delivered_on
    END,
    notes_internal = nullif(btrim(p_patch->>'notes_internal'), '')
  WHERE id = p_order_id;

  INSERT INTO public.admin_audit_log (actor_email, action, target_table, target_id, summary)
  VALUES (p_actor, 'UPDATE', 'orders', p_order_id, format('Order %s updated', v_order.tracking_code));
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_record_order_payment(
  p_order_id uuid,
  p_payment_date date,
  p_amount numeric,
  p_method text,
  p_reference text,
  p_note text,
  p_actor text
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  v_order public.orders;
  v_payment_id uuid;
  v_paid_sum numeric(12, 2);
BEGIN
  SELECT * INTO STRICT v_order FROM public.orders WHERE id = p_order_id FOR UPDATE;

  IF p_amount IS NULL OR p_amount <= 0 OR p_amount <> round(p_amount, 2) THEN
    RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'Enter a positive payment amount with up to two decimal places.';
  END IF;

  IF p_method NOT IN ('UPI', 'BANK_TRANSFER', 'CASH', 'CHEQUE', 'CARD', 'OTHER') THEN
    RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'Choose a valid payment method.';
  END IF;

  SELECT coalesce(round(sum(amount), 2), 0)
  INTO v_paid_sum
  FROM public.order_payments
  WHERE order_id = p_order_id;

  IF round(v_paid_sum + p_amount, 2) > v_order.total_amount THEN
    RAISE EXCEPTION USING ERRCODE = 'P0001',
      MESSAGE = format('Payment exceeds remaining balance (%s).', round(greatest(0, v_order.total_amount - v_paid_sum), 2));
  END IF;

  INSERT INTO public.order_payments (
    order_id, payment_date, amount, method, reference, note, recorded_by
  ) VALUES (
    p_order_id,
    coalesce(p_payment_date, (now() AT TIME ZONE 'Asia/Kolkata')::date),
    round(p_amount, 2),
    p_method,
    nullif(btrim(p_reference), ''),
    nullif(btrim(p_note), ''),
    p_actor
  ) RETURNING id INTO v_payment_id;

  INSERT INTO public.admin_audit_log (actor_email, action, target_table, target_id, summary)
  VALUES (
    p_actor,
    'RECORD_PAYMENT',
    'order_payments',
    v_payment_id,
    format('Recorded %s payment of INR %s on %s for order %s', p_method, round(p_amount, 2), coalesce(p_payment_date, (now() AT TIME ZONE 'Asia/Kolkata')::date), v_order.tracking_code)
  );

  RETURN v_payment_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_delete_order_payment(
  p_payment_id uuid,
  p_actor text
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  v_payment public.order_payments;
  v_order public.orders;
BEGIN
  SELECT * INTO STRICT v_payment FROM public.order_payments WHERE id = p_payment_id FOR UPDATE;
  SELECT * INTO STRICT v_order FROM public.orders WHERE id = v_payment.order_id FOR UPDATE;

  DELETE FROM public.order_payments WHERE id = p_payment_id;

  INSERT INTO public.admin_audit_log (actor_email, action, target_table, target_id, summary)
  VALUES (
    p_actor,
    'DELETE_PAYMENT',
    'order_payments',
    p_payment_id,
    format('Removed payment entry of INR %s from order %s', v_payment.amount, v_order.tracking_code)
  );

  RETURN v_order.id;
END;
$$;

-- 5. Update admin_save_catalog_product & admin_duplicate_catalog_product for warranty fields & gallery replacement.
CREATE OR REPLACE FUNCTION public.admin_save_catalog_product(
  p_id uuid, p_patch jsonb, p_legacy jsonb, p_actor text
)
RETURNS uuid LANGUAGE plpgsql SECURITY INVOKER SET search_path = '' AS $$
DECLARE
  current_product public.products;
  next_product public.products;
  legacy public.product_pricing_rules;
  is_new boolean := p_id IS NULL;
  replace_gallery boolean := coalesce((p_patch->>'_replace_gallery')::boolean, false);
BEGIN
  IF NOT is_new THEN
    SELECT * INTO STRICT current_product FROM public.products WHERE id = p_id FOR UPDATE;
  END IF;

  next_product := jsonb_populate_record(current_product, p_patch - '_replace_gallery');

  IF is_new THEN
    INSERT INTO public.products (
      sku, name, category, product_type, base_length_ft, base_width_ft, base_height_ft,
      short_description, frame_material, material_tags, use_cases, allowed_top_categories,
      warranty_text, warranty_years, warranty_terms, is_knockdown_available, sort_order, is_active,
      main_image_url, hover_blueprint_img, top_category_images, gallery_images
    ) VALUES (
      next_product.sku, next_product.name, next_product.category, next_product.product_type,
      next_product.base_length_ft, next_product.base_width_ft, next_product.base_height_ft,
      next_product.short_description, next_product.frame_material, next_product.material_tags,
      next_product.use_cases, next_product.allowed_top_categories, next_product.warranty_text,
      next_product.warranty_years, next_product.warranty_terms,
      next_product.is_knockdown_available, next_product.sort_order, false, next_product.main_image_url,
      next_product.hover_blueprint_img, next_product.top_category_images, coalesce(next_product.gallery_images, '{}'::text[])
    ) RETURNING id INTO p_id;
    p_legacy := p_legacy - ARRAY['direct_price', 'granite_top_price', 'wood_top_price'];
  ELSE
    IF current_product.is_active
      AND current_product.main_image_url <> '/images/product-placeholder.svg'
      AND next_product.main_image_url = '/images/product-placeholder.svg'
    THEN
      RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'Unpublish the product before removing its main photo.';
    END IF;
    IF current_product.is_active AND nullif(btrim(current_product.short_description), '') IS NOT NULL
      AND nullif(btrim(next_product.short_description), '') IS NULL
    THEN
      RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'Unpublish the product before clearing its catalog description.';
    END IF;

    IF p_patch ? 'top_category_images' THEN
      next_product.top_category_images := coalesce(current_product.top_category_images, '{}'::jsonb) || next_product.top_category_images;
      next_product.top_category_images := jsonb_strip_nulls(next_product.top_category_images);
    END IF;
    IF p_patch ? 'gallery_images' THEN
      IF replace_gallery THEN
        next_product.gallery_images := (coalesce(next_product.gallery_images, '{}'::text[]))[1:8];
      ELSE
        next_product.gallery_images := current_product.gallery_images || next_product.gallery_images;
        next_product.gallery_images := next_product.gallery_images[greatest(1, cardinality(next_product.gallery_images) - 7):];
      END IF;
    END IF;

    UPDATE public.products SET
      name = next_product.name, category = next_product.category, product_type = next_product.product_type,
      base_length_ft = next_product.base_length_ft, base_width_ft = next_product.base_width_ft,
      base_height_ft = next_product.base_height_ft, short_description = next_product.short_description,
      frame_material = next_product.frame_material, material_tags = next_product.material_tags,
      use_cases = next_product.use_cases, allowed_top_categories = next_product.allowed_top_categories,
      warranty_text = next_product.warranty_text,
      warranty_years = next_product.warranty_years,
      warranty_terms = next_product.warranty_terms,
      is_knockdown_available = next_product.is_knockdown_available,
      sort_order = next_product.sort_order, main_image_url = next_product.main_image_url,
      hover_blueprint_img = next_product.hover_blueprint_img, top_category_images = next_product.top_category_images,
      gallery_images = next_product.gallery_images
    WHERE id = p_id;
  END IF;

  IF p_legacy <> '{}'::jsonb THEN
    SELECT * INTO legacy FROM public.product_pricing_rules WHERE product_id = p_id FOR UPDATE;
    legacy := jsonb_populate_record(legacy, p_legacy);
    INSERT INTO public.product_pricing_rules (
      product_id, pipe_spec, combo_config, direct_price, granite_top_price, wood_top_price
    ) VALUES (
      p_id, legacy.pipe_spec, coalesce(legacy.combo_config, '{}'::jsonb), legacy.direct_price,
      legacy.granite_top_price, legacy.wood_top_price
    )
    ON CONFLICT (product_id) DO UPDATE SET
      pipe_spec = CASE WHEN p_legacy ? 'pipe_spec' THEN excluded.pipe_spec ELSE product_pricing_rules.pipe_spec END,
      combo_config = CASE WHEN p_legacy ? 'combo_config' THEN product_pricing_rules.combo_config || excluded.combo_config ELSE product_pricing_rules.combo_config END,
      direct_price = CASE WHEN p_legacy ? 'direct_price' THEN excluded.direct_price ELSE product_pricing_rules.direct_price END,
      granite_top_price = CASE WHEN p_legacy ? 'granite_top_price' THEN excluded.granite_top_price ELSE product_pricing_rules.granite_top_price END,
      wood_top_price = CASE WHEN p_legacy ? 'wood_top_price' THEN excluded.wood_top_price ELSE product_pricing_rules.wood_top_price END;
  END IF;

  INSERT INTO public.admin_audit_log (actor_email, action, target_table, target_id, summary)
  VALUES (p_actor, CASE WHEN is_new THEN 'CREATE' ELSE 'UPDATE' END, 'products', p_id,
    concat('Saved product ', next_product.sku));
  RETURN p_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_duplicate_catalog_product(p_id uuid, p_actor text)
RETURNS uuid LANGUAGE plpgsql SECURITY INVOKER SET search_path = '' AS $$
DECLARE
  source public.products;
  draft_id uuid;
  prefix text;
  new_sku text;
  suffix text;
BEGIN
  SELECT * INTO STRICT source FROM public.products WHERE id = p_id FOR SHARE;
  prefix := rtrim(left(source.sku, 42), '-');

  FOR attempt IN 1..99 LOOP
    suffix := CASE WHEN attempt = 1 THEN '-COPY' ELSE concat('-COPY', attempt) END;
    new_sku := concat(prefix, suffix);
    INSERT INTO public.products (
      sku, name, category, product_type, base_length_ft, base_width_ft, base_height_ft,
      allowed_top_categories, frame_material, short_description, is_knockdown_available,
      warranty_text, warranty_years, warranty_terms, main_image_url, is_active, use_cases, material_tags, sort_order, top_overlay_note
    ) VALUES (
      new_sku, concat(left(source.name, 153), ' (Copy)'), source.category, source.product_type,
      source.base_length_ft, source.base_width_ft, source.base_height_ft, source.allowed_top_categories,
      source.frame_material, source.short_description, source.is_knockdown_available, source.warranty_text,
      source.warranty_years, source.warranty_terms,
      '/images/product-placeholder.svg', false, source.use_cases, source.material_tags,
      source.sort_order, source.top_overlay_note
    )
    ON CONFLICT (sku) DO NOTHING RETURNING id INTO draft_id;
    EXIT WHEN draft_id IS NOT NULL;
  END LOOP;

  IF draft_id IS NULL THEN
    RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'Unable to allocate a model number for the duplicate.';
  END IF;

  INSERT INTO public.product_pricing_rules (
    product_id, base_pipe_weight_18g_kg, top_area_sqft, consumables_cost, labor_cost,
    overhead_pct, retail_margin_pct, b2b_margin_pct, finishing_cost, b2b_moq, combo_config, pipe_spec
  )
  SELECT draft_id, base_pipe_weight_18g_kg, top_area_sqft, consumables_cost, labor_cost,
    overhead_pct, retail_margin_pct, b2b_margin_pct, finishing_cost, b2b_moq, combo_config, pipe_spec
  FROM public.product_pricing_rules WHERE product_id = p_id;

  INSERT INTO public.product_visual_variants (
    product_id, top_material_code, top_tab, frame_color, preview_image_url, size_option, size_multiplier, selection_key
  )
  SELECT draft_id, top_material_code, top_tab, frame_color, '/images/product-placeholder.svg',
    size_option, size_multiplier, selection_key
  FROM public.product_visual_variants WHERE product_id = p_id;

  INSERT INTO public.admin_audit_log (actor_email, action, target_table, target_id, summary)
  VALUES (p_actor, 'DUPLICATE', 'products', draft_id, concat('Duplicated ', source.sku, ' as ', new_sku));
  RETURN draft_id;
END;
$$;

-- 6. Enrich admin_quote_totals items with configured per-item warranty metadata (nullable when unconfigured).
CREATE OR REPLACE FUNCTION public.admin_quote_totals(p_quote_id uuid)
RETURNS TABLE (
  item_count integer,
  priced_count integer,
  price_basis text,
  subtotal numeric,
  gst_amount numeric,
  total_amount numeric,
  items jsonb
)
LANGUAGE sql STABLE SECURITY INVOKER SET search_path = '' AS $$
  WITH prices AS (
    SELECT i.id, i.sku, i.product_name, i.public_snapshot_json AS config,
      i.quantity, i.created_at, i.lead_time_days,
      CASE
        WHEN i.negotiated_unit_price IS NOT NULL THEN i.negotiated_unit_price
        WHEN NOT i.requires_quote THEN i.unit_price
      END AS unit_price,
      CASE
        WHEN i.price_basis IN ('GST_INCLUSIVE', 'GST_EXCLUSIVE') THEN i.price_basis
        WHEN q.price_basis = 'GST_INCLUSIVE' THEN 'GST_INCLUSIVE'
        ELSE 'GST_EXCLUSIVE'
      END AS basis,
      coalesce(i.gst_rate, q.gst_rate, 18) AS rate,
      coalesce(p.warranty_years, bc.warranty_years) AS item_warranty_years,
      coalesce(nullif(btrim(p.warranty_terms), ''), nullif(btrim(bc.warranty_terms), ''), nullif(btrim(p.warranty_text), '')) AS item_warranty_terms,
      nullif(btrim(p.warranty_text), '') AS item_warranty_text
    FROM public.quote_items i
    JOIN public.quotes q ON q.id = i.quote_id
    LEFT JOIN public.product_variants pv ON pv.id = i.variant_id
    LEFT JOIN public.build_categories bc ON bc.id = pv.build_category_id
    LEFT JOIN public.products p ON p.id = coalesce(i.product_id, pv.product_id)
    WHERE q.id = p_quote_id
  ),
  line_amounts AS (
    SELECT *, CASE
      WHEN unit_price BETWEEN 0 AND 9999999999.99 AND rate BETWEEN 0 AND 100
      THEN round(unit_price * quantity, 2)
    END AS quoted_line_total
    FROM prices
  ),
  line_tax AS (
    SELECT *, CASE WHEN basis = 'GST_INCLUSIVE'
      THEN quoted_line_total - round(quoted_line_total * 100 / (100 + rate), 2)
      ELSE round(quoted_line_total * rate / 100, 2)
    END AS tax
    FROM line_amounts
  ),
  totals AS (
    SELECT *,
      CASE WHEN basis = 'GST_INCLUSIVE' THEN quoted_line_total - tax ELSE quoted_line_total END AS net,
      CASE WHEN basis = 'GST_INCLUSIVE' THEN quoted_line_total ELSE quoted_line_total + tax END AS gross
    FROM line_tax
  )
  SELECT count(*)::integer, count(gross)::integer,
    CASE count(DISTINCT basis) FILTER (WHERE gross IS NOT NULL)
      WHEN 0 THEN 'QUOTE_ONLY'
      WHEN 1 THEN min(basis) FILTER (WHERE gross IS NOT NULL)
      ELSE 'MIXED'
    END,
    coalesce(sum(net), 0), coalesce(sum(tax), 0), coalesce(sum(gross), 0),
    coalesce(jsonb_agg(jsonb_build_object(
      'quote_item_id', id, 'sku', sku, 'name', product_name, 'quantity', quantity,
      'size', coalesce(nullif(btrim(config->>'size'), ''), 'Standard'),
      'configuration', concat_ws(' · ', nullif(config->>'frame_material', ''), nullif(config->>'build_category', ''),
        nullif(config->>'surface', ''), nullif(config->>'finish', '')),
      'config', config, 'unit_price', unit_price, 'line_total', quoted_line_total,
      'price_basis', basis, 'gst_rate', rate, 'subtotal', net, 'gst_amount', tax, 'total_amount', gross,
      'lead_time_days', lead_time_days,
      'warranty_years', item_warranty_years,
      'warranty_text', item_warranty_text,
      'warranty_terms', item_warranty_terms
    ) ORDER BY created_at, id), '[]'::jsonb)
  FROM totals;
$$;

-- 7. Preserve 4-arg admin_convert_quotation_to_order signature AND add 6-arg version (no default args, zero overload ambiguity).
--    Handles mixed-product warranties honestly without inflating shorter warranties or inventing unapproved defaults.
CREATE OR REPLACE FUNCTION public.admin_convert_quotation_to_order(
  p_quote_id uuid,
  p_customer_name text,
  p_customer_phone text,
  p_actor text,
  p_warranty_years integer,
  p_warranty_terms text
)
RETURNS uuid LANGUAGE plpgsql SECURITY INVOKER SET search_path = pg_catalog, public AS $$
DECLARE
  quotation public.quotes;
  pricing record;
  order_id uuid;
  actual_name text;
  masked_name text;
  actual_phone text;
  received_advance constant numeric := 0;
  distinct_years_count integer;
  single_warranty_years integer;
  resolved_warranty_years integer;
  resolved_warranty_terms text;
BEGIN
  SELECT * INTO STRICT quotation FROM public.quotes WHERE id = p_quote_id FOR UPDATE;
  IF quotation.converted_order_id IS NOT NULL THEN
    RETURN quotation.converted_order_id;
  END IF;

  SELECT id INTO order_id FROM public.orders WHERE quote_id = p_quote_id;
  IF FOUND THEN
    UPDATE public.quotes SET converted_order_id = order_id, status = 'CONFIRMED', updated_at = now()
    WHERE id = p_quote_id;
    RETURN order_id;
  END IF;

  actual_name := coalesce(nullif(btrim(p_customer_name), ''), btrim(quotation.customer_name));
  IF actual_name IS NULL OR char_length(actual_name) NOT BETWEEN 2 AND 160 THEN
    RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'Enter the customer’s name before converting this quotation.';
  END IF;
  actual_phone := regexp_replace(coalesce(nullif(btrim(p_customer_phone), ''), quotation.phone, ''), '[^0-9]', '', 'g');
  IF char_length(actual_phone) = 12 AND left(actual_phone, 2) = '91' THEN
    actual_phone := substr(actual_phone, 3);
  END IF;
  IF actual_phone !~ '^[6-9][0-9]{9}$' THEN
    RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'Enter the customer’s valid 10-digit Indian mobile number for order tracking.';
  END IF;
  masked_name := left(actual_name, 1) || '***' || CASE WHEN char_length(actual_name) > 3 THEN right(actual_name, 2) ELSE '' END;

  SELECT * INTO pricing FROM public.admin_quote_totals(p_quote_id);
  IF pricing.item_count = 0 THEN
    RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'Add at least one item to the quotation before converting it.';
  END IF;
  IF pricing.priced_count <> pricing.item_count THEN
    RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'Confirm a selling price and GST treatment for every quotation item before converting it.';
  END IF;
  IF pricing.total_amount > 9999999999.99 THEN
    RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'The quotation total is too large to create an order.';
  END IF;

  IF p_warranty_years IS NOT NULL AND (p_warranty_years < 0 OR p_warranty_years > 50) THEN
    RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'Warranty years must be between 0 and 50.';
  END IF;

  -- Inspect per-item configured warranty periods and terms. Never fabricate an unapproved default.
  SELECT
    count(DISTINCT item_years) FILTER (WHERE item_years IS NOT NULL),
    min(item_years) FILTER (WHERE item_years IS NOT NULL),
    string_agg(DISTINCT item_terms, ' ') FILTER (WHERE item_terms IS NOT NULL)
  INTO distinct_years_count, single_warranty_years, resolved_warranty_terms
  FROM (
    SELECT
      CASE WHEN (el->>'warranty_years') ~ '^[0-9]+$' THEN (el->>'warranty_years')::integer END AS item_years,
      nullif(btrim(el->>'warranty_terms'), '') AS item_terms
    FROM jsonb_array_elements(pricing.items) AS el
  ) item_warranties;

  IF p_warranty_years IS NOT NULL THEN
    resolved_warranty_years := p_warranty_years;
  ELSIF distinct_years_count = 1 THEN
    resolved_warranty_years := single_warranty_years;
  ELSE
    -- Either unconfigured across items or mixed periods per item (preserve per-item values in configured_items_json).
    resolved_warranty_years := NULL;
  END IF;

  resolved_warranty_terms := coalesce(nullif(btrim(p_warranty_terms), ''), nullif(btrim(resolved_warranty_terms), ''));

  FOR attempt IN 1..5 LOOP
    INSERT INTO public.orders (
      customer_name_full, customer_name_masked, customer_phone_full, phone_last_4,
      configured_items_json, total_amount, advance_paid, balance_due, current_stage,
      warranty_years, warranty_terms, notes_internal, quote_id, quote_pricing_snapshot
    ) VALUES (
      actual_name, masked_name, actual_phone, right(actual_phone, 4), pricing.items, pricing.total_amount,
      received_advance, pricing.total_amount - received_advance, 'PIPE_CUT',
      resolved_warranty_years, resolved_warranty_terms,
      format('Converted from quotation %s', quotation.reference), p_quote_id,
      jsonb_build_object('reference', quotation.reference, 'price_basis', pricing.price_basis,
        'subtotal', pricing.subtotal, 'gst_amount', pricing.gst_amount, 'total_amount', pricing.total_amount, 'items', pricing.items)
    ) ON CONFLICT (tracking_code) DO NOTHING RETURNING id INTO order_id;
    EXIT WHEN order_id IS NOT NULL;
  END LOOP;
  IF order_id IS NULL THEN
    RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'Unable to allocate a tracking code. Please try again.';
  END IF;

  INSERT INTO public.order_stage_events (order_id, stage, note)
  VALUES (order_id, 'PIPE_CUT', format('Order created from quotation %s', quotation.reference));

  UPDATE public.quotes SET customer_name = actual_name, phone = actual_phone,
    status = 'CONFIRMED', converted_order_id = order_id, price_basis = pricing.price_basis, subtotal = pricing.subtotal,
    gst_amount = pricing.gst_amount, total_amount = pricing.total_amount, updated_at = now()
  WHERE id = p_quote_id;

  INSERT INTO public.admin_audit_log (actor_email, action, target_table, target_id, summary)
  VALUES (p_actor, 'CONVERT_QUOTE_TO_ORDER', 'orders', order_id,
    format('Converted quotation %s to order', quotation.reference));
  RETURN order_id;
END;
$$;

-- Keep the original 4-arg signature intact for backward compatibility & SQL regression tests.
CREATE OR REPLACE FUNCTION public.admin_convert_quotation_to_order(
  p_quote_id uuid,
  p_customer_name text,
  p_customer_phone text,
  p_actor text
)
RETURNS uuid LANGUAGE sql SECURITY INVOKER SET search_path = pg_catalog, public AS $$
  SELECT public.admin_convert_quotation_to_order(
    p_quote_id, p_customer_name, p_customer_phone, p_actor, NULL::integer, NULL::text
  );
$$;

-- Persist configurable warranty_years, warranty_terms, and gallery replacement on product save/duplicate.
CREATE OR REPLACE FUNCTION public.admin_save_catalog_product(
  p_id uuid, p_patch jsonb, p_legacy jsonb, p_actor text
)
RETURNS uuid LANGUAGE plpgsql SECURITY INVOKER SET search_path = '' AS $$
DECLARE
  current_product public.products;
  next_product public.products;
  legacy public.product_pricing_rules;
  is_new boolean := p_id IS NULL;
BEGIN
  IF NOT is_new THEN
    SELECT * INTO STRICT current_product FROM public.products WHERE id = p_id FOR UPDATE;
  END IF;

  next_product := jsonb_populate_record(current_product, p_patch);

  IF is_new THEN
    INSERT INTO public.products (
      sku, name, category, product_type, base_length_ft, base_width_ft, base_height_ft,
      short_description, frame_material, material_tags, use_cases, allowed_top_categories,
      warranty_text, warranty_years, warranty_terms, is_knockdown_available, sort_order, is_active,
      main_image_url, hover_blueprint_img, top_category_images, gallery_images
    ) VALUES (
      next_product.sku, next_product.name, next_product.category, next_product.product_type,
      next_product.base_length_ft, next_product.base_width_ft, next_product.base_height_ft,
      next_product.short_description, next_product.frame_material, next_product.material_tags,
      next_product.use_cases, next_product.allowed_top_categories, next_product.warranty_text,
      next_product.warranty_years, next_product.warranty_terms, next_product.is_knockdown_available,
      next_product.sort_order, false, next_product.main_image_url,
      next_product.hover_blueprint_img, next_product.top_category_images, coalesce(next_product.gallery_images, '{}'::text[])
    ) RETURNING id INTO p_id;
    p_legacy := p_legacy - ARRAY['direct_price', 'granite_top_price', 'wood_top_price'];
  ELSE
    IF current_product.is_active
      AND current_product.main_image_url <> '/images/product-placeholder.svg'
      AND next_product.main_image_url = '/images/product-placeholder.svg'
    THEN
      RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'Unpublish the product before removing its main photo.';
    END IF;
    IF current_product.is_active AND nullif(btrim(current_product.short_description), '') IS NOT NULL
      AND nullif(btrim(next_product.short_description), '') IS NULL
    THEN
      RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'Unpublish the product before clearing its catalog description.';
    END IF;

    IF p_patch ? 'top_category_images' THEN
      next_product.top_category_images := coalesce(current_product.top_category_images, '{}'::jsonb) || next_product.top_category_images;
      next_product.top_category_images := jsonb_strip_nulls(next_product.top_category_images);
    END IF;
    IF p_patch ? 'gallery_images' THEN
      IF coalesce((p_patch->>'_replace_gallery')::boolean, false) THEN
        next_product.gallery_images := (coalesce(next_product.gallery_images, '{}'::text[]))[
          greatest(1, coalesce(cardinality(next_product.gallery_images), 0) - 7):
        ];
      ELSE
        next_product.gallery_images := coalesce(current_product.gallery_images, '{}'::text[]) || coalesce(next_product.gallery_images, '{}'::text[]);
        next_product.gallery_images := next_product.gallery_images[greatest(1, cardinality(next_product.gallery_images) - 7):];
      END IF;
    END IF;

    UPDATE public.products SET
      name = next_product.name, category = next_product.category, product_type = next_product.product_type,
      base_length_ft = next_product.base_length_ft, base_width_ft = next_product.base_width_ft,
      base_height_ft = next_product.base_height_ft, short_description = next_product.short_description,
      frame_material = next_product.frame_material, material_tags = next_product.material_tags,
      use_cases = next_product.use_cases, allowed_top_categories = next_product.allowed_top_categories,
      warranty_text = next_product.warranty_text, warranty_years = next_product.warranty_years,
      warranty_terms = next_product.warranty_terms, is_knockdown_available = next_product.is_knockdown_available,
      sort_order = next_product.sort_order, main_image_url = next_product.main_image_url,
      hover_blueprint_img = next_product.hover_blueprint_img, top_category_images = next_product.top_category_images,
      gallery_images = next_product.gallery_images
    WHERE id = p_id;
  END IF;

  IF p_legacy <> '{}'::jsonb THEN
    SELECT * INTO legacy FROM public.product_pricing_rules WHERE product_id = p_id FOR UPDATE;
    legacy := jsonb_populate_record(legacy, p_legacy);
    INSERT INTO public.product_pricing_rules (
      product_id, pipe_spec, combo_config, direct_price, granite_top_price, wood_top_price
    ) VALUES (
      p_id, legacy.pipe_spec, coalesce(legacy.combo_config, '{}'::jsonb), legacy.direct_price,
      legacy.granite_top_price, legacy.wood_top_price
    )
    ON CONFLICT (product_id) DO UPDATE SET
      pipe_spec = CASE WHEN p_legacy ? 'pipe_spec' THEN excluded.pipe_spec ELSE product_pricing_rules.pipe_spec END,
      combo_config = CASE WHEN p_legacy ? 'combo_config' THEN product_pricing_rules.combo_config || excluded.combo_config ELSE product_pricing_rules.combo_config END,
      direct_price = CASE WHEN p_legacy ? 'direct_price' THEN excluded.direct_price ELSE product_pricing_rules.direct_price END,
      granite_top_price = CASE WHEN p_legacy ? 'granite_top_price' THEN excluded.granite_top_price ELSE product_pricing_rules.granite_top_price END,
      wood_top_price = CASE WHEN p_legacy ? 'wood_top_price' THEN excluded.wood_top_price ELSE product_pricing_rules.wood_top_price END;
  END IF;

  INSERT INTO public.admin_audit_log (actor_email, action, target_table, target_id, summary)
  VALUES (p_actor, CASE WHEN is_new THEN 'CREATE' ELSE 'UPDATE' END, 'products', p_id,
    concat('Saved product ', next_product.sku));
  RETURN p_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_duplicate_catalog_product(p_id uuid, p_actor text)
RETURNS uuid LANGUAGE plpgsql SECURITY INVOKER SET search_path = '' AS $$
DECLARE
  source public.products;
  draft_id uuid;
  prefix text;
  new_sku text;
  suffix text;
BEGIN
  SELECT * INTO STRICT source FROM public.products WHERE id = p_id FOR SHARE;
  prefix := rtrim(left(source.sku, 42), '-');

  FOR attempt IN 1..99 LOOP
    suffix := CASE WHEN attempt = 1 THEN '-COPY' ELSE concat('-COPY', attempt) END;
    new_sku := concat(prefix, suffix);
    INSERT INTO public.products (
      sku, name, category, product_type, base_length_ft, base_width_ft, base_height_ft,
      allowed_top_categories, frame_material, short_description, is_knockdown_available,
      warranty_text, warranty_years, warranty_terms, main_image_url, is_active,
      use_cases, material_tags, sort_order, top_overlay_note
    ) VALUES (
      new_sku, concat(left(source.name, 153), ' (Copy)'), source.category, source.product_type,
      source.base_length_ft, source.base_width_ft, source.base_height_ft, source.allowed_top_categories,
      source.frame_material, source.short_description, source.is_knockdown_available, source.warranty_text,
      source.warranty_years, source.warranty_terms, '/images/product-placeholder.svg', false,
      source.use_cases, source.material_tags, source.sort_order, source.top_overlay_note
    )
    ON CONFLICT (sku) DO NOTHING RETURNING id INTO draft_id;
    EXIT WHEN draft_id IS NOT NULL;
  END LOOP;

  IF draft_id IS NULL THEN
    RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'Unable to allocate a model number for the duplicate.';
  END IF;

  INSERT INTO public.product_pricing_rules (
    product_id, base_pipe_weight_18g_kg, top_area_sqft, consumables_cost, labor_cost,
    overhead_pct, retail_margin_pct, b2b_margin_pct, finishing_cost, b2b_moq, combo_config, pipe_spec
  )
  SELECT draft_id, base_pipe_weight_18g_kg, top_area_sqft, consumables_cost, labor_cost,
    overhead_pct, retail_margin_pct, b2b_margin_pct, finishing_cost, b2b_moq, combo_config, pipe_spec
  FROM public.product_pricing_rules WHERE product_id = p_id;

  INSERT INTO public.product_visual_variants (
    product_id, top_material_code, top_tab, frame_color, preview_image_url, size_option, size_multiplier, selection_key
  )
  SELECT draft_id, top_material_code, top_tab, frame_color, '/images/product-placeholder.svg',
    size_option, size_multiplier, selection_key
  FROM public.product_visual_variants WHERE product_id = p_id;

  INSERT INTO public.admin_audit_log (actor_email, action, target_table, target_id, summary)
  VALUES (p_actor, 'DUPLICATE', 'products', draft_id, concat('Duplicated ', source.sku, ' as ', new_sku));
  RETURN draft_id;
END;
$$;

REVOKE ALL ON FUNCTION public.sync_order_payment_totals(),
  public.admin_create_order(jsonb, jsonb, text),
  public.admin_update_order(uuid, jsonb, text),
  public.admin_record_order_payment(uuid, date, numeric, text, text, text, text),
  public.admin_delete_order_payment(uuid, text),
  public.admin_save_catalog_product(uuid, jsonb, jsonb, text),
  public.admin_duplicate_catalog_product(uuid, text),
  public.admin_quote_totals(uuid),
  public.admin_convert_quotation_to_order(uuid, text, text, text),
  public.admin_convert_quotation_to_order(uuid, text, text, text, integer, text)
  FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.admin_create_order(jsonb, jsonb, text),
  public.admin_update_order(uuid, jsonb, text),
  public.admin_record_order_payment(uuid, date, numeric, text, text, text, text),
  public.admin_delete_order_payment(uuid, text),
  public.admin_save_catalog_product(uuid, jsonb, jsonb, text),
  public.admin_duplicate_catalog_product(uuid, text),
  public.admin_quote_totals(uuid),
  public.admin_convert_quotation_to_order(uuid, text, text, text),
  public.admin_convert_quotation_to_order(uuid, text, text, text, integer, text)
  TO service_role;
