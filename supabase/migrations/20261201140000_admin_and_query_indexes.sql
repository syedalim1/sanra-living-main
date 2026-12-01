-- Additive, non-blocking indexes for admin product listing pagination,
-- admin product editor variants, and dashboard summary counts.
-- Preserves all RLS policies and existing data.

CREATE INDEX IF NOT EXISTS idx_products_sort_order_sku
  ON public.products (sort_order, sku);

CREATE INDEX IF NOT EXISTS idx_product_variants_active_sort
  ON public.product_variants (product_id, sort_order)
  WHERE is_active = true;

CREATE INDEX IF NOT EXISTS idx_leads_status_archived
  ON public.leads (status, archived);

CREATE INDEX IF NOT EXISTS idx_quotes_status
  ON public.quotes (status);

CREATE INDEX IF NOT EXISTS idx_orders_archived_created
  ON public.orders (archived, created_at DESC);
