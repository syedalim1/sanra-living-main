-- Publication checks must allow chairs without measurements while preserving pricing and variant checks.
CREATE OR REPLACE FUNCTION public.admin_catalog_variant_ready(v public.product_variants)
RETURNS boolean LANGUAGE sql STABLE SECURITY INVOKER SET search_path = '' AS $$
  SELECT coalesce(
    v.is_active AND nullif(btrim(v.size_label), '') IS NOT NULL
    AND EXISTS (SELECT 1 FROM public.build_categories b
      WHERE b.id = v.build_category_id AND b.is_active AND b.frame_material = v.frame_material)
    AND (v.surface_option_id IS NULL OR EXISTS (SELECT 1 FROM public.surface_options s
      WHERE s.id = v.surface_option_id AND s.is_active))
    AND (EXISTS (SELECT 1 FROM public.products p WHERE p.id = v.product_id AND p.product_type = 'CHAIR')
      OR v.size_code = 'CUSTOM' OR (v.length_ft > 0 AND v.width_ft > 0 AND v.height_ft > 0)
      OR (v.size_code = 'STANDARD' AND EXISTS (SELECT 1 FROM public.products p WHERE p.id = v.product_id
        AND p.base_length_ft > 0 AND p.base_width_ft > 0 AND p.base_height_ft > 0)))
    AND (
      v.availability = 'QUOTE_ONLY' OR (
        v.size_code <> 'CUSTOM' AND v.availability IN ('IN_STOCK', 'MADE_TO_ORDER')
        AND EXISTS (
          SELECT 1 FROM public.variant_pricing_private vp
          LEFT JOIN public.pricing_profiles pp ON pp.id = vp.pricing_profile_id AND pp.is_active
          WHERE vp.variant_id = v.id AND CASE
            WHEN vp.cost_source <> 'LEGACY_OVERRIDE' AND coalesce(vp.price_override_ex_gst, vp.price_override_inc_gst) IS NOT NULL
              THEN coalesce(vp.price_override_ex_gst, vp.price_override_inc_gst) > 0
            WHEN vp.manufacturing_cost > 0 THEN pp.default_margin_pct IS NOT NULL
            ELSE vp.cost_source = 'LEGACY_OVERRIDE' AND vp.price_override_ex_gst > 0
          END
        )
      )
    ), false);
$$;

CREATE OR REPLACE FUNCTION public.admin_publish_catalog_product(
  p_id uuid, p_active boolean, p_expected_active boolean, p_actor text
)
RETURNS text LANGUAGE plpgsql SECURITY INVOKER SET search_path = '' AS $$
DECLARE
  product public.products;
BEGIN
  SELECT * INTO STRICT product FROM public.products WHERE id = p_id FOR UPDATE;

  IF product.is_active IS DISTINCT FROM p_expected_active THEN
    RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'Publication status changed. Refresh the product and try again.';
  END IF;

  IF p_active THEN
    IF nullif(btrim(product.main_image_url), '') IS NULL OR product.main_image_url = '/images/product-placeholder.svg' THEN
      RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'Upload a main photo before publishing.';
    END IF;
    IF nullif(btrim(product.short_description), '') IS NULL THEN
      RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'Add a catalog description before publishing.';
    END IF;
    IF product.product_type <> 'CHAIR' AND NOT coalesce(product.base_length_ft > 0 AND product.base_width_ft > 0 AND product.base_height_ft > 0, false) THEN
      RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'Enter all three product dimensions before publishing.';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM public.product_variants v
      WHERE v.product_id = p_id AND v.is_active AND v.status = 'PUBLISHED')
    THEN
      RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'Publish at least one complete variant before publishing the product.';
    END IF;
    IF EXISTS (SELECT 1 FROM public.product_variants v
      WHERE v.product_id = p_id AND v.is_active AND v.status = 'PUBLISHED'
        AND NOT public.admin_catalog_variant_ready(v))
    THEN
      RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'Complete the published variants or move them to draft before publishing.';
    END IF;
  END IF;

  UPDATE public.products SET is_active = p_active WHERE id = p_id;
  INSERT INTO public.admin_audit_log (actor_email, action, target_table, target_id, summary)
  VALUES (p_actor, CASE WHEN p_active THEN 'PUBLISH_PRODUCT' ELSE 'UNPUBLISH_PRODUCT' END,
    'products', p_id, concat('Updated publication status for ', product.sku));
  RETURN product.sku;
END;
$$;
