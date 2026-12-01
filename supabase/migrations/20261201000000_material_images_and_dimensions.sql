-- Material-Specific Images, Galleries, Frame Material Availability & Optional Multi-Unit Dimensions
-- Additive, backward-compatible migration. Preserves existing products, variants, prices, blueprints, and images.

-- 1. Extend public.products
ALTER TABLE public.products
  ALTER COLUMN base_length_ft DROP NOT NULL,
  ALTER COLUMN base_width_ft DROP NOT NULL,
  ALTER COLUMN base_length_ft TYPE NUMERIC(10, 4),
  ALTER COLUMN base_width_ft TYPE NUMERIC(10, 4),
  ALTER COLUMN base_height_ft TYPE NUMERIC(10, 4);

ALTER TABLE public.products
  ADD COLUMN IF NOT EXISTS dimension_units JSONB NOT NULL DEFAULT '{"length":"ft","width":"ft","height":"ft"}'::jsonb,
  ADD COLUMN IF NOT EXISTS available_frame_materials TEXT[] NOT NULL DEFAULT ARRAY['MS']::TEXT[],
  ADD COLUMN IF NOT EXISTS ms_main_image_url TEXT,
  ADD COLUMN IF NOT EXISTS ss_main_image_url TEXT,
  ADD COLUMN IF NOT EXISTS ms_gallery_images TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  ADD COLUMN IF NOT EXISTS ss_gallery_images TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  ADD COLUMN IF NOT EXISTS image_review_required BOOLEAN NOT NULL DEFAULT false;

-- Replace/add safe check constraints for optional dimensions and frame materials
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'products_base_length_ft_positive'
  ) THEN
    ALTER TABLE public.products
      ADD CONSTRAINT products_base_length_ft_positive CHECK (base_length_ft IS NULL OR base_length_ft > 0);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'products_base_width_ft_positive'
  ) THEN
    ALTER TABLE public.products
      ADD CONSTRAINT products_base_width_ft_positive CHECK (base_width_ft IS NULL OR base_width_ft > 0);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'products_base_height_ft_positive'
  ) THEN
    ALTER TABLE public.products
      ADD CONSTRAINT products_base_height_ft_positive CHECK (base_height_ft IS NULL OR base_height_ft > 0);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'products_available_frame_materials_valid'
  ) THEN
    ALTER TABLE public.products
      ADD CONSTRAINT products_available_frame_materials_valid
      CHECK (
        cardinality(available_frame_materials) >= 1
        AND available_frame_materials <@ ARRAY['MS', 'SS']::TEXT[]
      );
  END IF;
END $$;

-- 2. Backfill available_frame_materials from existing frame_material, material_tags, and active variants
UPDATE public.products p
SET available_frame_materials = COALESCE(
  NULLIF(
    ARRAY(
      SELECT mat FROM unnest(ARRAY['MS', 'SS']::TEXT[]) AS mat
      WHERE mat = UPPER(COALESCE(p.frame_material, ''))
         OR mat = ANY(COALESCE(p.material_tags, ARRAY[]::TEXT[]))
         OR EXISTS (
           SELECT 1 FROM public.product_variants v
           WHERE v.product_id = p.id AND v.is_active AND v.frame_material = mat
         )
    ),
    ARRAY[]::TEXT[]
  ),
  ARRAY['MS']::TEXT[]
);

-- Ensure frame_material is always one of available_frame_materials
UPDATE public.products
SET frame_material = available_frame_materials[1]
WHERE frame_material IS NULL OR NOT (frame_material = ANY(available_frame_materials));

-- 3. Safely migrate existing main_image_url to material-specific columns ONLY when material is unambiguous.
--    Never duplicate a single legacy photo into both MS and SS. Flag ambiguous products for admin review.
UPDATE public.products
SET
  ms_main_image_url = CASE
    WHEN available_frame_materials = ARRAY['MS']::TEXT[]
      AND ms_main_image_url IS NULL
      AND NULLIF(btrim(main_image_url), '') IS NOT NULL
      AND main_image_url <> '/images/product-placeholder.svg'
    THEN main_image_url
    ELSE ms_main_image_url
  END,
  ss_main_image_url = CASE
    WHEN available_frame_materials = ARRAY['SS']::TEXT[]
      AND ss_main_image_url IS NULL
      AND NULLIF(btrim(main_image_url), '') IS NOT NULL
      AND main_image_url <> '/images/product-placeholder.svg'
    THEN main_image_url
    ELSE ss_main_image_url
  END,
  image_review_required = CASE
    WHEN cardinality(available_frame_materials) > 1
      AND ms_main_image_url IS NULL
      AND ss_main_image_url IS NULL
      AND NULLIF(btrim(main_image_url), '') IS NOT NULL
      AND main_image_url <> '/images/product-placeholder.svg'
    THEN true
    ELSE image_review_required
  END;

-- 4. Update admin_catalog_variant_ready to allow optional product dimensions when not applicable
CREATE OR REPLACE FUNCTION public.admin_catalog_variant_ready(v public.product_variants)
RETURNS boolean LANGUAGE sql STABLE SECURITY INVOKER SET search_path = '' AS $$
  SELECT coalesce(
    v.is_active AND nullif(btrim(v.size_label), '') IS NOT NULL
    AND EXISTS (SELECT 1 FROM public.build_categories b
      WHERE b.id = v.build_category_id AND b.is_active AND b.frame_material = v.frame_material)
    AND (v.surface_option_id IS NULL OR EXISTS (SELECT 1 FROM public.surface_options s
      WHERE s.id = v.surface_option_id AND s.is_active))
    AND (
      v.size_code = 'CUSTOM'
      OR (v.length_ft > 0 AND v.width_ft > 0 AND (v.height_ft IS NULL OR v.height_ft > 0))
      OR (v.size_code = 'STANDARD' AND EXISTS (
        SELECT 1 FROM public.products p WHERE p.id = v.product_id
          AND (p.base_length_ft IS NULL OR p.base_length_ft > 0)
          AND (p.base_width_ft IS NULL OR p.base_width_ft > 0)
          AND (p.base_height_ft IS NULL OR p.base_height_ft > 0)
      ))
    )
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

-- 5. Update admin_save_catalog_product for material-specific photos, galleries, frame availability & optional dimensions
CREATE OR REPLACE FUNCTION public.admin_save_catalog_product(
  p_id uuid, p_patch jsonb, p_legacy jsonb, p_actor text
)
RETURNS uuid LANGUAGE plpgsql SECURITY INVOKER SET search_path = '' AS $$
DECLARE
  current_product public.products;
  next_product public.products;
  legacy public.product_pricing_rules;
  is_new boolean := p_id IS NULL;
  ms_enabled boolean;
  ss_enabled boolean;
BEGIN
  IF NOT is_new THEN
    SELECT * INTO STRICT current_product FROM public.products WHERE id = p_id FOR UPDATE;
  END IF;

  next_product := jsonb_populate_record(current_product, p_patch);

  -- Normalize available_frame_materials and default frame_material
  IF next_product.available_frame_materials IS NULL OR cardinality(next_product.available_frame_materials) = 0 THEN
    next_product.available_frame_materials := ARRAY[COALESCE(NULLIF(next_product.frame_material, ''), 'MS')]::TEXT[];
  END IF;
  IF NOT (next_product.frame_material = ANY(next_product.available_frame_materials)) THEN
    next_product.frame_material := next_product.available_frame_materials[1];
  END IF;

  ms_enabled := 'MS' = ANY(next_product.available_frame_materials);
  ss_enabled := 'SS' = ANY(next_product.available_frame_materials);

  IF is_new THEN
    next_product.main_image_url := COALESCE(
      NULLIF(btrim(CASE WHEN next_product.frame_material = 'SS' THEN next_product.ss_main_image_url ELSE next_product.ms_main_image_url END), ''),
      NULLIF(btrim(next_product.main_image_url), ''),
      '/images/product-placeholder.svg'
    );

    INSERT INTO public.products (
      sku, name, category, product_type, base_length_ft, base_width_ft, base_height_ft, dimension_units,
      short_description, frame_material, available_frame_materials, material_tags, use_cases, allowed_top_categories,
      warranty_text, warranty_years, warranty_terms, is_knockdown_available, sort_order, is_active,
      main_image_url, ms_main_image_url, ss_main_image_url,
      hover_blueprint_img, top_category_images, gallery_images, ms_gallery_images, ss_gallery_images,
      image_review_required
    ) VALUES (
      next_product.sku, next_product.name, next_product.category, next_product.product_type,
      next_product.base_length_ft, next_product.base_width_ft, next_product.base_height_ft,
      COALESCE(next_product.dimension_units, '{"length":"ft","width":"ft","height":"ft"}'::jsonb),
      next_product.short_description, next_product.frame_material, next_product.available_frame_materials,
      next_product.material_tags, next_product.use_cases, next_product.allowed_top_categories, next_product.warranty_text,
      next_product.warranty_years, next_product.warranty_terms, next_product.is_knockdown_available,
      next_product.sort_order, false,
      next_product.main_image_url, next_product.ms_main_image_url, next_product.ss_main_image_url,
      next_product.hover_blueprint_img, next_product.top_category_images,
      coalesce(next_product.gallery_images, '{}'::text[]),
      coalesce(next_product.ms_gallery_images, '{}'::text[]),
      coalesce(next_product.ss_gallery_images, '{}'::text[]),
      coalesce(next_product.image_review_required, false)
    ) RETURNING id INTO p_id;
    p_legacy := p_legacy - ARRAY['direct_price', 'granite_top_price', 'wood_top_price'];
  ELSE
    -- Prevent removing required material main photos while product is published
    IF current_product.is_active THEN
      IF ms_enabled AND NULLIF(btrim(current_product.ms_main_image_url), '') IS NOT NULL
        AND NULLIF(btrim(next_product.ms_main_image_url), '') IS NULL
      THEN
        RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'Unpublish the product before removing the MS main photo.';
      END IF;
      IF ss_enabled AND NULLIF(btrim(current_product.ss_main_image_url), '') IS NOT NULL
        AND NULLIF(btrim(next_product.ss_main_image_url), '') IS NULL
      THEN
        RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'Unpublish the product before removing the SS main photo.';
      END IF;
      IF nullif(btrim(current_product.short_description), '') IS NOT NULL
        AND nullif(btrim(next_product.short_description), '') IS NULL
      THEN
        RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'Unpublish the product before clearing its catalog description.';
      END IF;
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

    IF p_patch ? 'ms_gallery_images' THEN
      IF coalesce((p_patch->>'_replace_ms_gallery')::boolean, false) THEN
        next_product.ms_gallery_images := (coalesce(next_product.ms_gallery_images, '{}'::text[]))[
          greatest(1, coalesce(cardinality(next_product.ms_gallery_images), 0) - 7):
        ];
      ELSE
        next_product.ms_gallery_images := coalesce(current_product.ms_gallery_images, '{}'::text[]) || coalesce(next_product.ms_gallery_images, '{}'::text[]);
        next_product.ms_gallery_images := next_product.ms_gallery_images[greatest(1, cardinality(next_product.ms_gallery_images) - 7):];
      END IF;
    END IF;

    IF p_patch ? 'ss_gallery_images' THEN
      IF coalesce((p_patch->>'_replace_ss_gallery')::boolean, false) THEN
        next_product.ss_gallery_images := (coalesce(next_product.ss_gallery_images, '{}'::text[]))[
          greatest(1, coalesce(cardinality(next_product.ss_gallery_images), 0) - 7):
        ];
      ELSE
        next_product.ss_gallery_images := coalesce(current_product.ss_gallery_images, '{}'::text[]) || coalesce(next_product.ss_gallery_images, '{}'::text[]);
        next_product.ss_gallery_images := next_product.ss_gallery_images[greatest(1, cardinality(next_product.ss_gallery_images) - 7):];
      END IF;
    END IF;

    -- Keep canonical main_image_url synced with the default frame material (for OG/SEO/legacy compatibility)
    next_product.main_image_url := COALESCE(
      NULLIF(btrim(CASE WHEN next_product.frame_material = 'SS' THEN next_product.ss_main_image_url ELSE next_product.ms_main_image_url END), ''),
      NULLIF(btrim(CASE WHEN next_product.frame_material = 'SS' THEN next_product.ms_main_image_url ELSE next_product.ss_main_image_url END), ''),
      '/images/product-placeholder.svg'
    );

    -- Clear image_review_required once all enabled materials have explicit main photos
    IF (NOT ms_enabled OR NULLIF(btrim(next_product.ms_main_image_url), '') IS NOT NULL)
      AND (NOT ss_enabled OR NULLIF(btrim(next_product.ss_main_image_url), '') IS NOT NULL)
    THEN
      next_product.image_review_required := false;
    END IF;

    UPDATE public.products SET
      name = next_product.name, category = next_product.category, product_type = next_product.product_type,
      base_length_ft = next_product.base_length_ft, base_width_ft = next_product.base_width_ft,
      base_height_ft = next_product.base_height_ft,
      dimension_units = COALESCE(next_product.dimension_units, current_product.dimension_units, '{"length":"ft","width":"ft","height":"ft"}'::jsonb),
      short_description = next_product.short_description,
      frame_material = next_product.frame_material,
      available_frame_materials = next_product.available_frame_materials,
      material_tags = next_product.material_tags,
      use_cases = next_product.use_cases, allowed_top_categories = next_product.allowed_top_categories,
      warranty_text = next_product.warranty_text, warranty_years = next_product.warranty_years,
      warranty_terms = next_product.warranty_terms, is_knockdown_available = next_product.is_knockdown_available,
      sort_order = next_product.sort_order,
      main_image_url = next_product.main_image_url,
      ms_main_image_url = next_product.ms_main_image_url,
      ss_main_image_url = next_product.ss_main_image_url,
      hover_blueprint_img = next_product.hover_blueprint_img,
      top_category_images = next_product.top_category_images,
      gallery_images = next_product.gallery_images,
      ms_gallery_images = next_product.ms_gallery_images,
      ss_gallery_images = next_product.ss_gallery_images,
      image_review_required = next_product.image_review_required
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

-- 6. Update admin_publish_catalog_product to verify material-specific main photos for all enabled materials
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
    IF 'MS' = ANY(product.available_frame_materials)
      AND (nullif(btrim(product.ms_main_image_url), '') IS NULL OR product.ms_main_image_url = '/images/product-placeholder.svg')
    THEN
      RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'Upload an MS (Mild Steel) main photo before publishing.';
    END IF;
    IF 'SS' = ANY(product.available_frame_materials)
      AND (nullif(btrim(product.ss_main_image_url), '') IS NULL OR product.ss_main_image_url = '/images/product-placeholder.svg')
    THEN
      RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'Upload an SS (Stainless Steel) main photo before publishing.';
    END IF;
    IF nullif(btrim(product.short_description), '') IS NULL THEN
      RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'Add a catalog description before publishing.';
    END IF;
    IF (product.base_length_ft IS NOT NULL AND product.base_length_ft <= 0)
      OR (product.base_width_ft IS NOT NULL AND product.base_width_ft <= 0)
      OR (product.base_height_ft IS NOT NULL AND product.base_height_ft <= 0)
    THEN
      RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'Enter positive product dimensions or leave inapplicable fields empty before publishing.';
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

-- 7. Update admin_duplicate_catalog_product to preserve material-specific images, galleries, and dimensions
CREATE OR REPLACE FUNCTION public.admin_duplicate_catalog_product(p_id uuid, p_actor text)
RETURNS uuid LANGUAGE plpgsql SECURITY INVOKER SET search_path = '' AS $$
DECLARE
  source public.products;
  copy_id uuid;
  copy_sku text;
  n int := 0;
BEGIN
  SELECT * INTO STRICT source FROM public.products WHERE id = p_id;
  LOOP
    copy_sku := concat(left(source.sku, 39), '-COPY', CASE WHEN n = 0 THEN '' ELSE '-' || n END);
    EXIT WHEN NOT EXISTS (SELECT 1 FROM public.products WHERE sku = copy_sku);
    n := n + 1;
  END LOOP;

  INSERT INTO public.products (
    sku, name, category, product_type, base_length_ft, base_width_ft, base_height_ft, dimension_units,
    short_description, frame_material, available_frame_materials, material_tags, use_cases, allowed_top_categories,
    warranty_text, warranty_years, warranty_terms, is_knockdown_available, sort_order, is_active,
    main_image_url, ms_main_image_url, ss_main_image_url,
    hover_blueprint_img, top_category_images, gallery_images, ms_gallery_images, ss_gallery_images,
    image_review_required
  ) VALUES (
    copy_sku, concat(left(source.name, 150), ' (Copy)'), source.category, source.product_type,
    source.base_length_ft, source.base_width_ft, source.base_height_ft, source.dimension_units,
    source.short_description, source.frame_material, source.available_frame_materials,
    source.material_tags, source.use_cases, source.allowed_top_categories, source.warranty_text,
    source.warranty_years, source.warranty_terms, source.is_knockdown_available, source.sort_order, false,
    source.main_image_url, source.ms_main_image_url, source.ss_main_image_url,
    source.hover_blueprint_img, source.top_category_images, source.gallery_images,
    source.ms_gallery_images, source.ss_gallery_images, source.image_review_required
  ) RETURNING id INTO copy_id;

  INSERT INTO public.admin_audit_log (actor_email, action, target_table, target_id, summary)
  VALUES (p_actor, 'CREATE', 'products', copy_id, concat('Duplicated ', source.sku, ' to ', copy_sku));
  RETURN copy_id;
END;
$$;

REVOKE ALL ON FUNCTION
  public.admin_catalog_variant_ready(public.product_variants),
  public.admin_save_catalog_product(uuid, jsonb, jsonb, text),
  public.admin_publish_catalog_product(uuid, boolean, boolean, text),
  public.admin_duplicate_catalog_product(uuid, text)
FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION
  public.admin_catalog_variant_ready(public.product_variants),
  public.admin_save_catalog_product(uuid, jsonb, jsonb, text),
  public.admin_publish_catalog_product(uuid, boolean, boolean, text),
  public.admin_duplicate_catalog_product(uuid, text)
TO service_role;
