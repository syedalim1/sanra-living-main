-- ============================================================================
-- SANRA LIVING — Scalable Wholesale Upgrade (1,000–10,000 Products)
-- Non-destructive, additive, and reversible migration.
-- Preserves all existing products, SKUs, variants, pricing, quotes, and orders.
-- ============================================================================

-- 1. Enable trigram extension when available for fast indexed search across 10k products
DO $$
BEGIN
  CREATE EXTENSION IF NOT EXISTS pg_trgm WITH SCHEMA extensions;
EXCEPTION
  WHEN insufficient_privilege THEN
    RAISE NOTICE 'pg_trgm extension requires superuser; skipping extension creation.';
END
$$;

-- 2. Additive column on products for optional model grouping (preserving SKUs & URLs)
ALTER TABLE public.products
  ADD COLUMN IF NOT EXISTS model_group TEXT NULL;

-- 3. Additive quotation & attribution columns on quotes
ALTER TABLE public.quotes
  ADD COLUMN IF NOT EXISTS pin_code TEXT NULL,
  ADD COLUMN IF NOT EXISTS transport_note TEXT NULL,
  ADD COLUMN IF NOT EXISTS utm_source TEXT NULL,
  ADD COLUMN IF NOT EXISTS utm_medium TEXT NULL,
  ADD COLUMN IF NOT EXISTS utm_campaign TEXT NULL;

-- 4. Product change history & snapshot table for audit/restore
CREATE TABLE IF NOT EXISTS public.product_revisions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  sku TEXT NOT NULL,
  actor_email TEXT NOT NULL,
  summary TEXT NOT NULL,
  snapshot_json JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.product_revisions ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'product_revisions'
      AND policyname = 'service_role_full_access_product_revisions'
  ) THEN
    CREATE POLICY service_role_full_access_product_revisions
      ON public.product_revisions
      FOR ALL
      TO service_role
      USING (true)
      WITH CHECK (true);
  END IF;
END
$$;

REVOKE ALL ON TABLE public.product_revisions FROM PUBLIC, anon, authenticated;
GRANT ALL ON TABLE public.product_revisions TO service_role;

-- 5. B-tree & partial indexes for 1,000–10,000 product scale
CREATE INDEX IF NOT EXISTS idx_products_active_created_at
  ON public.products (is_active, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_products_model_group
  ON public.products (model_group)
  WHERE model_group IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_product_variants_size_code
  ON public.product_variants (size_code)
  WHERE size_code IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_quotes_status_created_at
  ON public.quotes (status, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_product_revisions_product_at
  ON public.product_revisions (product_id, created_at DESC);

-- 6. Trigram GIN search indexes if pg_trgm is installed
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'pg_trgm') THEN
    EXECUTE 'CREATE INDEX IF NOT EXISTS idx_products_name_trgm ON public.products USING gin (name extensions.gin_trgm_ops)';
    EXECUTE 'CREATE INDEX IF NOT EXISTS idx_products_sku_trgm ON public.products USING gin (sku extensions.gin_trgm_ops)';
    EXECUTE 'CREATE INDEX IF NOT EXISTS idx_products_category_trgm ON public.products USING gin (category extensions.gin_trgm_ops)';
  END IF;
EXCEPTION
  WHEN undefined_object OR invalid_schema_name THEN
    -- Retry without extensions schema qualifier if installed in public
    BEGIN
      EXECUTE 'CREATE INDEX IF NOT EXISTS idx_products_name_trgm ON public.products USING gin (name gin_trgm_ops)';
      EXECUTE 'CREATE INDEX IF NOT EXISTS idx_products_sku_trgm ON public.products USING gin (sku gin_trgm_ops)';
      EXECUTE 'CREATE INDEX IF NOT EXISTS idx_products_category_trgm ON public.products USING gin (category gin_trgm_ops)';
    EXCEPTION
      WHEN OTHERS THEN
        RAISE NOTICE 'Skipping pg_trgm GIN indexes: %', SQLERRM;
    END;
END
$$;

-- 7. Update submit_catalog_quotation RPC cleanly to persist PIN code, transport & UTM attribution
CREATE OR REPLACE FUNCTION public.submit_catalog_quotation(p_quote jsonb, p_items jsonb)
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
    reference, customer_name, phone, email, company, city, pin_code, delivery_notes,
    transport_note, lead_source, valid_until, whatsapp_clicked_at,
    utm_source, utm_medium, utm_campaign
  ) VALUES (
    quotation.reference, quotation.customer_name, quotation.phone, quotation.email, quotation.company,
    quotation.city, quotation.pin_code, quotation.delivery_notes, quotation.transport_note,
    quotation.lead_source, quotation.valid_until, quotation.whatsapp_clicked_at,
    quotation.utm_source, quotation.utm_medium, quotation.utm_campaign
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

-- ============================================================================
-- ROLLBACK SQL (Run only if rolling back this migration manually):
--   DROP INDEX IF EXISTS idx_products_name_trgm, idx_products_sku_trgm, idx_products_category_trgm;
--   DROP INDEX IF EXISTS idx_products_active_created_at, idx_products_model_group,
--     idx_product_variants_size_code, idx_quotes_status_created_at, idx_product_revisions_product_at;
--   DROP TABLE IF EXISTS public.product_revisions;
--   ALTER TABLE public.quotes DROP COLUMN IF EXISTS pin_code, DROP COLUMN IF EXISTS transport_note,
--     DROP COLUMN IF EXISTS utm_source, DROP COLUMN IF EXISTS utm_medium, DROP COLUMN IF EXISTS utm_campaign;
--   ALTER TABLE public.products DROP COLUMN IF EXISTS model_group;
--   -- Restore previous submit_catalog_quotation definition from 20261128205411_quote_order_conversion.sql.
-- ============================================================================
