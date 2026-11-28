-- Snapshot the applied rate on new quote lines. Existing quotes fall back to
-- their recorded quote-level rate. This migration does not change existing rows.
ALTER TABLE public.quote_items
  ADD COLUMN gst_rate numeric(5, 2) CHECK (gst_rate BETWEEN 0 AND 100);

ALTER TABLE public.orders
  ADD COLUMN quote_pricing_snapshot jsonb;

CREATE UNIQUE INDEX orders_one_per_quote_idx ON public.orders (quote_id)
  WHERE quote_id IS NOT NULL;

CREATE FUNCTION public.admin_quote_totals(p_quote_id uuid)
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
      coalesce(i.gst_rate, q.gst_rate, 18) AS rate
    FROM public.quote_items i
    JOIN public.quotes q ON q.id = i.quote_id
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
      'lead_time_days', lead_time_days
    ) ORDER BY created_at, id), '[]'::jsonb)
  FROM totals;
$$;

CREATE FUNCTION public.submit_catalog_quotation(p_quote jsonb, p_items jsonb)
RETURNS uuid LANGUAGE plpgsql SECURITY INVOKER SET search_path = '' AS $$
DECLARE
  quotation public.quotes := jsonb_populate_record(NULL::public.quotes, p_quote);
  pricing record;
  new_quote_id uuid;
BEGIN
  IF coalesce(jsonb_array_length(p_items), 0) NOT BETWEEN 1 AND 25 THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'A quotation must have 1–25 items.';
  END IF;

  INSERT INTO public.quotes (
    reference, customer_name, phone, email, company, city, delivery_notes, lead_source, valid_until, whatsapp_clicked_at
  ) VALUES (
    quotation.reference, quotation.customer_name, quotation.phone, quotation.email, quotation.company, quotation.city,
    quotation.delivery_notes, quotation.lead_source, quotation.valid_until, quotation.whatsapp_clicked_at
  ) RETURNING id INTO new_quote_id;

  WITH inserted AS (
    INSERT INTO public.quote_items (
      quote_id, product_id, variant_id, sku, product_name, public_snapshot_json, quantity, unit_price,
      line_total, price_basis, gst_rate, requires_quote, lead_time_days
    )
    SELECT new_quote_id, i.product_id, i.variant_id, i.sku, i.product_name, coalesce(i.public_snapshot_json, '{}'::jsonb),
      i.quantity, i.unit_price, round(i.unit_price * i.quantity, 2), i.price_basis, i.gst_rate, i.requires_quote, i.lead_time_days
    FROM jsonb_populate_recordset(NULL::public.quote_items, p_items) AS i
    RETURNING id, variant_id
  )
  INSERT INTO public.quote_item_costs (quote_item_id, manufacturing_cost_snapshot, cost_source)
  SELECT i.id, p.manufacturing_cost, p.cost_source
  FROM inserted i LEFT JOIN public.variant_pricing_private p ON p.variant_id = i.variant_id;

  SELECT * INTO pricing FROM public.admin_quote_totals(new_quote_id);
  UPDATE public.quotes SET price_basis = pricing.price_basis, subtotal = pricing.subtotal,
    gst_amount = pricing.gst_amount, total_amount = pricing.total_amount WHERE id = new_quote_id;
  RETURN new_quote_id;
END;
$$;

CREATE FUNCTION public.admin_negotiate_quotation_item(
  p_quote_id uuid, p_item_id uuid, p_unit_price numeric, p_price_basis text, p_actor text
)
RETURNS void LANGUAGE plpgsql SECURITY INVOKER SET search_path = '' AS $$
DECLARE
  quotation public.quotes;
  pricing record;
  fallback_basis text;
BEGIN
  SELECT * INTO STRICT quotation FROM public.quotes WHERE id = p_quote_id FOR UPDATE;
  IF quotation.converted_order_id IS NOT NULL OR EXISTS (SELECT 1 FROM public.orders WHERE quote_id = p_quote_id) THEN
    RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'This quotation already has an order. Edit the order to make further changes.';
  END IF;
  IF p_unit_price IS NULL OR NOT (p_unit_price BETWEEN 0 AND 10000000 AND p_unit_price = round(p_unit_price, 2))
     OR (p_price_basis IS NOT NULL AND p_price_basis NOT IN ('GST_INCLUSIVE', 'GST_EXCLUSIVE')) THEN
    RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'Enter a valid negotiated price and GST treatment.';
  END IF;

  fallback_basis := CASE WHEN quotation.price_basis = 'GST_INCLUSIVE' THEN 'GST_INCLUSIVE' ELSE 'GST_EXCLUSIVE' END;
  UPDATE public.quote_items SET
    negotiated_unit_price = p_unit_price,
    line_total = round(p_unit_price * quantity, 2),
    requires_quote = false,
    price_basis = CASE WHEN price_basis IN ('GST_INCLUSIVE', 'GST_EXCLUSIVE') THEN price_basis
      ELSE coalesce(p_price_basis, fallback_basis) END,
    gst_rate = coalesce(gst_rate, quotation.gst_rate, 18)
  WHERE id = p_item_id AND quote_id = p_quote_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'Quotation item not found.';
  END IF;

  -- Preserve the meaning of older priced lines before recomputing the header basis.
  UPDATE public.quote_items SET price_basis = fallback_basis
  WHERE quote_id = p_quote_id AND NOT requires_quote
    AND (price_basis IS NULL OR price_basis NOT IN ('GST_INCLUSIVE', 'GST_EXCLUSIVE'))
    AND coalesce(negotiated_unit_price, unit_price) IS NOT NULL;

  SELECT * INTO pricing FROM public.admin_quote_totals(p_quote_id);
  UPDATE public.quotes SET subtotal = pricing.subtotal, gst_amount = pricing.gst_amount,
    total_amount = pricing.total_amount, price_basis = pricing.price_basis,
    status = 'NEGOTIATION', updated_at = now() WHERE id = p_quote_id;

  INSERT INTO public.admin_audit_log (actor_email, action, target_table, target_id, summary)
  VALUES (p_actor, 'NEGOTIATE_QUOTE_ITEM', 'quote_items', p_item_id,
    format('Updated negotiated price for quotation %s', quotation.reference));
END;
$$;

CREATE FUNCTION public.admin_convert_quotation_to_order(
  p_quote_id uuid, p_customer_name text, p_customer_phone text, p_actor text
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
BEGIN
  SELECT * INTO STRICT quotation FROM public.quotes WHERE id = p_quote_id FOR UPDATE;
  IF quotation.converted_order_id IS NOT NULL THEN
    RETURN quotation.converted_order_id;
  END IF;

  -- Relink orders left behind by older non-transactional conversions.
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

  -- Keep the existing random tracking code generator. The unique key handles
  -- a code collision if two independent orders get the same code concurrently.
  FOR attempt IN 1..5 LOOP
    INSERT INTO public.orders (
      customer_name_full, customer_name_masked, customer_phone_full, phone_last_4,
      configured_items_json, total_amount, advance_paid, balance_due, current_stage, warranty_years,
      notes_internal, quote_id, quote_pricing_snapshot
    ) VALUES (
      actual_name, masked_name, actual_phone, right(actual_phone, 4), pricing.items, pricing.total_amount,
      received_advance, pricing.total_amount - received_advance, 'PIPE_CUT', 3,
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

REVOKE ALL ON FUNCTION public.admin_quote_totals(uuid), public.submit_catalog_quotation(jsonb, jsonb),
  public.admin_negotiate_quotation_item(uuid, uuid, numeric, text, text),
  public.admin_convert_quotation_to_order(uuid, text, text, text)
  FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.admin_quote_totals(uuid), public.submit_catalog_quotation(jsonb, jsonb),
  public.admin_negotiate_quotation_item(uuid, uuid, numeric, text, text),
  public.admin_convert_quotation_to_order(uuid, text, text, text)
  TO service_role;
