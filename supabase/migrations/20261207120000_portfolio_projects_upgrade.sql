-- Non-destructive portfolio upgrade for public.supply_projects
-- Preserves all existing records and backfills slug and status safely.

BEGIN;

ALTER TABLE public.supply_projects
  ADD COLUMN IF NOT EXISTS slug text,
  ADD COLUMN IF NOT EXISTS status text NOT NULL DEFAULT 'DRAFT',
  ADD COLUMN IF NOT EXISTS featured boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS project_category text NOT NULL DEFAULT 'Custom furniture',
  ADD COLUMN IF NOT EXISTS client_name text,
  ADD COLUMN IF NOT EXISTS client_authorized boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS client_requirements text,
  ADD COLUMN IF NOT EXISTS scope_of_work text,
  ADD COLUMN IF NOT EXISTS materials text,
  ADD COLUMN IF NOT EXISTS fabrication_process text,
  ADD COLUMN IF NOT EXISTS finish_specifications text,
  ADD COLUMN IF NOT EXISTS cover_image_url text,
  ADD COLUMN IF NOT EXISTS video_urls text[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS media_provenance text NOT NULL DEFAULT 'SANRA_FACTORY_VERIFIED',
  ADD COLUMN IF NOT EXISTS verification_status text NOT NULL DEFAULT 'PENDING',
  ADD COLUMN IF NOT EXISTS seo_title text,
  ADD COLUMN IF NOT EXISTS seo_description text;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'supply_projects_status_check'
      AND conrelid = 'public.supply_projects'::regclass
  ) THEN
    ALTER TABLE public.supply_projects
      ADD CONSTRAINT supply_projects_status_check
      CHECK (status IN ('DRAFT', 'PUBLISHED', 'ARCHIVED'));
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'supply_projects_verification_status_check'
      AND conrelid = 'public.supply_projects'::regclass
  ) THEN
    ALTER TABLE public.supply_projects
      ADD CONSTRAINT supply_projects_verification_status_check
      CHECK (verification_status IN ('PENDING', 'VERIFIED'));
  END IF;
END $$;

-- Backfill existing records non-destructively
UPDATE public.supply_projects
SET
  status = CASE WHEN published THEN 'PUBLISHED' ELSE 'DRAFT' END,
  verification_status = CASE WHEN published THEN 'VERIFIED' ELSE 'PENDING' END,
  cover_image_url = COALESCE(cover_image_url, photo_urls[1]),
  slug = COALESCE(
    slug,
    trim(both '-' from regexp_replace(lower(title), '[^a-z0-9]+', '-', 'g')) || '-' || left(id::text, 6)
  )
WHERE slug IS NULL
   OR (published = true AND status = 'DRAFT');

CREATE UNIQUE INDEX IF NOT EXISTS supply_projects_slug_uidx
  ON public.supply_projects (slug)
  WHERE slug IS NOT NULL;

CREATE INDEX IF NOT EXISTS supply_projects_status_featured_idx
  ON public.supply_projects (status, featured DESC, delivery_date DESC NULLS LAST, created_at DESC);

COMMIT;
