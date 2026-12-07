-- Centralised Media Asset Registry for SANRA LIVING
-- Non-destructive migration; allows admins to manage, replace, and assign
-- temporary stock, AI concepts, original factory media, and verified project media
-- without editing website code.

BEGIN;

CREATE TABLE IF NOT EXISTS public.media_assets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slot_key text NOT NULL UNIQUE,
  title text NOT NULL,
  media_type text NOT NULL DEFAULT 'IMAGE' CHECK (media_type IN ('IMAGE', 'VIDEO')),
  asset_url text NOT NULL,
  poster_url text NULL,
  alt_text text NOT NULL,
  caption text NULL,
  focal_point text NOT NULL DEFAULT 'center center',
  section_target text NOT NULL DEFAULT 'GENERAL',
  service_slug text NULL,
  project_id uuid NULL REFERENCES public.supply_projects(id) ON DELETE SET NULL,
  replacement_status text NOT NULL DEFAULT 'TEMPORARY_STOCK' CHECK (
    replacement_status IN (
      'TEMPORARY_STOCK',
      'AI_CONCEPT',
      'ORIGINAL_COMPANY_MEDIA',
      'VERIFIED_PROJECT_MEDIA',
      'REPLACEMENT_REQUIRED'
    )
  ),
  source_url text NULL,
  creator_name text NULL,
  license_type text NULL,
  acquired_at date NULL,
  published boolean NOT NULL DEFAULT true,
  sort_order integer NOT NULL DEFAULT 0,
  updated_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS media_assets_section_idx
  ON public.media_assets (section_target, published, sort_order);

CREATE INDEX IF NOT EXISTS media_assets_status_idx
  ON public.media_assets (replacement_status, published);

ALTER TABLE public.media_assets ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.media_assets FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.media_assets TO service_role;

COMMIT;
