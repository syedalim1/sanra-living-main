-- Extend existing wood surface options (Rubberwood, Plywood, Particle Board) to support Chair seat options
-- alongside Table top options, while preserving all existing surface_option IDs and RLS policies.

UPDATE public.surface_options
SET applicable_product_types = ARRAY['TABLE', 'CHAIR', 'CHAIR_TABLE_SET', 'BENCH_DESK']::TEXT[]
WHERE code IN ('RUBBERWOOD', 'PLYWOOD', 'PARTICLE_BOARD');

UPDATE public.surface_options
SET applicable_product_types = ARRAY['TABLE', 'CHAIR_TABLE_SET', 'BENCH_DESK']::TEXT[]
WHERE code IN ('GRANITE', 'FRAME_ONLY');

UPDATE public.surface_options
SET applicable_product_types = ARRAY['CHAIR']::TEXT[]
WHERE code IN ('CUSHION_UPHOLSTERY', 'METAL_SEAT');
