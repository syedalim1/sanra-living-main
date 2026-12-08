-- Website Visuals Module Upgrade (Additive & Reversible)
-- Extends public.media_assets with mobile image, previous-version restore,
-- expanded provenance types, replacement tracking, and marketing storage bucket.

BEGIN;

-- 1. Marketing media bucket (public read for fast CDN delivery; service_role-only write)
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'sanra-marketing-media',
  'sanra-marketing-media',
  true,
  26214400,
  ARRAY[
    'image/webp',
    'image/jpeg',
    'image/png',
    'image/avif',
    'video/mp4',
    'video/webm'
  ]
)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "SANRA marketing media read only" ON storage.objects;
CREATE POLICY "SANRA marketing media read only"
  ON storage.objects FOR SELECT TO anon, authenticated
  USING (bucket_id = 'sanra-marketing-media');

DROP POLICY IF EXISTS "SANRA marketing media write service only" ON storage.objects;
CREATE POLICY "SANRA marketing media write service only"
  ON storage.objects AS RESTRICTIVE FOR INSERT TO anon, authenticated
  WITH CHECK (bucket_id <> 'sanra-marketing-media');

-- 2. Extend public.media_assets
ALTER TABLE public.media_assets
  ADD COLUMN IF NOT EXISTS mobile_asset_url text NULL,
  ADD COLUMN IF NOT EXISTS previous_asset_url text NULL,
  ADD COLUMN IF NOT EXISTS previous_mobile_asset_url text NULL,
  ADD COLUMN IF NOT EXISTS previous_poster_url text NULL,
  ADD COLUMN IF NOT EXISTS previous_provenance text NULL,
  ADD COLUMN IF NOT EXISTS provenance_type text NOT NULL DEFAULT 'LICENSED_STOCK',
  ADD COLUMN IF NOT EXISTS replaced_at timestamptz NULL;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'media_assets_provenance_type_check'
      AND conrelid = 'public.media_assets'::regclass
  ) THEN
    ALTER TABLE public.media_assets
      ADD CONSTRAINT media_assets_provenance_type_check
      CHECK (
        provenance_type IN (
          'AI_CONCEPT',
          'LICENSED_STOCK',
          'REPRESENTATIVE_FACTORY',
          'ORIGINAL_SANRA_FACTORY',
          'VERIFIED_SANRA_PROJECT',
          'ORIGINAL_PRODUCT_PHOTO'
        )
      );
  END IF;
END $$;

COMMIT;
