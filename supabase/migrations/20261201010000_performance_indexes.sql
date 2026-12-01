-- Performance indexes for public catalog, product detail, variant lookups, and projects
-- Additive, non-blocking index definitions; preserves all RLS policies and data integrity.

CREATE INDEX IF NOT EXISTS idx_products_active_category_sort
  ON public.products (category, sort_order)
  WHERE is_active = true;

CREATE INDEX IF NOT EXISTS idx_products_sku_active
  ON public.products (sku)
  WHERE is_active = true;

CREATE INDEX IF NOT EXISTS idx_product_variants_active_published
  ON public.product_variants (product_id, sort_order)
  WHERE is_active = true AND status = 'PUBLISHED';

CREATE INDEX IF NOT EXISTS idx_product_variants_catalog_summary
  ON public.product_variants (is_active, status, product_id)
  INCLUDE (frame_material, build_category_id, surface_option_id);
