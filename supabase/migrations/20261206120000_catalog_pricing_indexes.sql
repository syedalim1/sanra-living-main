-- Additive, non-blocking partial index for active pricing-tier lookups in
-- batch variant pricing and from-price calculation.
-- Note: product_set_items_product_idx (013_sets.sql),
-- product_option_availability_product_idx (012_options_manager.sql), and
-- product_visual_variants_material_photo_idx (014_privacy_lock.sql) already
-- cover product_id lookups on those tables and are intentionally not duplicated.

CREATE INDEX IF NOT EXISTS idx_pricing_tiers_active_scope
  ON public.pricing_tiers (is_active, scope, priority)
  WHERE is_active = true;
