ALTER TABLE public.products
  ALTER COLUMN base_length_ft DROP NOT NULL,
  ALTER COLUMN base_width_ft DROP NOT NULL,
  ALTER COLUMN base_height_ft DROP NOT NULL,
  ALTER COLUMN base_length_ft DROP DEFAULT,
  ALTER COLUMN base_width_ft DROP DEFAULT,
  ALTER COLUMN base_height_ft DROP DEFAULT,
  ADD CONSTRAINT products_table_dimensions_required CHECK (
    product_type NOT IN ('TABLE', 'CHAIR_TABLE_SET') OR (
      base_length_ft IS NOT NULL AND base_length_ft > 0 AND
      base_width_ft IS NOT NULL AND base_width_ft > 0 AND
      base_height_ft IS NOT NULL AND base_height_ft > 0
    )
  );
