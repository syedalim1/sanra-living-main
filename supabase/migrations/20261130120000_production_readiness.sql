-- Production readiness additive migration.
-- Safe, idempotent, preserves all existing products, quotations, orders, RLS, and permissions.

-- 1. Configurable warranty periods & terms per product, build category (material/grade), and order.
ALTER TABLE public.products
  ADD COLUMN IF NOT EXISTS warranty_years INT CHECK (warranty_years IS NULL OR warranty_years BETWEEN 0 AND 50),
  ADD COLUMN IF NOT EXISTS warranty_terms TEXT;

ALTER TABLE public.build_categories
  ADD COLUMN IF NOT EXISTS warranty_years INT CHECK (warranty_years IS NULL OR warranty_years BETWEEN 0 AND 50),
  ADD COLUMN IF NOT EXISTS warranty_terms TEXT;

ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS warranty_terms TEXT;

-- Populate material/grade warranty defaults only where not yet configured.
UPDATE public.build_categories
SET
  warranty_years = CASE code
    WHEN 'MS_ECONOMY' THEN 3
    WHEN 'MS_STANDARD' THEN 5
    WHEN 'MS_HEAVY_DUTY' THEN 7
    WHEN 'SS_ECONOMY' THEN 7
    WHEN 'SS_STANDARD' THEN 10
    WHEN 'SS_HEAVY_DUTY' THEN 15
    ELSE warranty_years
  END,
  warranty_terms = CASE code
    WHEN 'MS_ECONOMY' THEN '3-Year structural MIG weld warranty on Economy mild steel frames against manufacturing weld defects.'
    WHEN 'MS_STANDARD' THEN '5-Year structural MIG weld warranty on Standard mild steel frames against manufacturing weld defects.'
    WHEN 'MS_HEAVY_DUTY' THEN '7-Year structural MIG weld warranty on Heavy Duty mild steel frames against manufacturing weld defects.'
    WHEN 'SS_ECONOMY' THEN '7-Year structural TIG weld and rust-resistance warranty on Economy commercial stainless steel frames.'
    WHEN 'SS_STANDARD' THEN '10-Year structural TIG weld and corrosion warranty on Standard commercial stainless steel frames.'
    WHEN 'SS_HEAVY_DUTY' THEN '15-Year structural weld and rust-free warranty on Heavy Duty stainless steel frames.'
    ELSE warranty_terms
  END
WHERE warranty_years IS NULL;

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
      AND pg_get_constraintdef(c.oid) ILIKE '%current_stage%'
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
      AND pg_get_constraintdef(c.oid) ILIKE '%stage%'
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

-- Backfill opening ledger rows only for existing orders with recorded advance_paid > 0 and no ledger rows yet.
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

-- 4. Atomic payment recording & deletion RPCs.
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
  v_next_paid numeric(12, 2);
  v_next_balance numeric(12, 2);
BEGIN
  SELECT * INTO STRICT v_order FROM public.orders WHERE id = p_order_id FOR UPDATE;

  IF p_amount IS NULL OR p_amount <= 0 OR p_amount <> round(p_amount, 2) THEN
    RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'Enter a positive payment amount with up to two decimal places.';
  END IF;

  IF p_method NOT IN ('UPI', 'BANK_TRANSFER', 'CASH', 'CHEQUE', 'CARD', 'OTHER') THEN
    RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'Choose a valid payment method.';
  END IF;

  v_next_paid := round(v_order.advance_paid + p_amount, 2);
  IF v_next_paid > v_order.total_amount THEN
    RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = format('Payment exceeds remaining balance (%s).', round(greatest(0, v_order.total_amount - v_order.advance_paid), 2));
  END IF;

  v_next_balance := round(greatest(0, v_order.total_amount - v_next_paid), 2);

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

  UPDATE public.orders
  SET advance_paid = v_next_paid,
      balance_due = v_next_balance
  WHERE id = p_order_id;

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
  v_next_paid numeric(12, 2);
  v_next_balance numeric(12, 2);
BEGIN
  SELECT * INTO STRICT v_payment FROM public.order_payments WHERE id = p_payment_id FOR UPDATE;
  SELECT * INTO STRICT v_order FROM public.orders WHERE id = v_payment.order_id FOR UPDATE;

  DELETE FROM public.order_payments WHERE id = p_payment_id;

  SELECT coalesce(round(sum(amount), 2), 0)
  INTO v_next_paid
  FROM public.order_payments
  WHERE order_id = v_order.id;

  v_next_paid := least(v_order.total_amount, v_next_paid);
  v_next_balance := round(greatest(0, v_order.total_amount - v_next_paid), 2);

  UPDATE public.orders
  SET advance_paid = v_next_paid,
      balance_due = v_next_balance
  WHERE id = v_order.id;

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

-- 5. Update admin_save_catalog_product to support warranty_years, warranty_terms, and gallery replacement/reordering.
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
        next_product.gallery_images := coalesce(next_product.gallery_images, '{}'::text[])[1:8];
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

-- 6. Update admin_convert_quotation_to_order to resolve configurable product/material warranty instead of hardcoding 3 years.
DROP FUNCTION IF EXISTS public.admin_convert_quotation_to_order(uuid, text, text, text);

CREATE OR REPLACE FUNCTION public.admin_convert_quotation_to_order(
  p_quote_id uuid,
  p_customer_name text,
  p_customer_phone text,
  p_actor text,
  p_warranty_years integer DEFAULT NULL,
  p_warranty_terms text DEFAULT NULL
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

  -- Resolve configurable warranty from product/material settings when not explicitly specified.
  SELECT
    coalesce(
      p_warranty_years,
      max(coalesce(p.warranty_years, bc.warranty_years, CASE WHEN coalesce(pv.frame_material, p.frame_material) = 'SS' THEN 10 ELSE 5 END)),
      5
    ),
    coalesce(
      nullif(btrim(p_warranty_terms), ''),
      string_agg(DISTINCT coalesce(nullif(btrim(p.warranty_terms), ''), nullif(btrim(bc.warranty_terms), ''), nullif(btrim(p.warranty_text), '')), ' ')
    )
  INTO resolved_warranty_years, resolved_warranty_terms
  FROM public.quote_items qi
  LEFT JOIN public.product_variants pv ON pv.id = qi.variant_id
  LEFT JOIN public.build_categories bc ON bc.id = pv.build_category_id
  LEFT JOIN public.products p ON p.id = coalesce(qi.product_id, pv.product_id)
  WHERE qi.quote_id = p_quote_id;

  IF p_warranty_years IS NOT NULL AND (p_warranty_years < 0 OR p_warranty_years > 50) THEN
    RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'Warranty years must be between 0 and 50.';
  END IF;

  FOR attempt IN 1..5 LOOP
    INSERT INTO public.orders (
      customer_name_full, customer_name_masked, customer_phone_full, phone_last_4,
      configured_items_json, total_amount, advance_paid, balance_due, current_stage,
      warranty_years, warranty_terms, notes_internal, quote_id, quote_pricing_snapshot
    ) VALUES (
      actual_name, masked_name, actual_phone, right(actual_phone, 4), pricing.items, pricing.total_amount,
      received_advance, pricing.total_amount - received_advance, 'PIPE_CUT',
      resolved_warranty_years, nullif(btrim(resolved_warranty_terms), ''),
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

REVOKE ALL ON FUNCTION public.admin_record_order_payment(uuid, date, numeric, text, text, text, text),
  public.admin_delete_order_payment(uuid, text),
  public.admin_save_catalog_product(uuid, jsonb, jsonb, text),
  public.admin_duplicate_catalog_product(uuid, text),
  public.admin_convert_quotation_to_order(uuid, text, text, text, integer, text)
  FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.admin_record_order_payment(uuid, date, numeric, text, text, text, text),
  public.admin_delete_order_payment(uuid, text),
  public.admin_save_catalog_product(uuid, jsonb, jsonb, text),
  public.admin_duplicate_catalog_product(uuid, text),
  public.admin_convert_quotation_to_order(uuid, text, text, text, integer, text)
  TO service_role;
