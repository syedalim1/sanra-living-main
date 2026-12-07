-- Additive, reversible CMS & Knowledge Centre schema for SANRA LIVING Admin
-- Preserves all existing catalog, quote, order, lead, and project records.

BEGIN;

CREATE TABLE IF NOT EXISTS public.cms_sections (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  section_kind text NOT NULL CHECK (
    section_kind IN (
      'HOMEPAGE',
      'SERVICE',
      'PAGE',
      'DESIGN_CONCEPT',
      'MATERIAL_FINISH',
      'FAQ',
      'COMPANY_PROFILE',
      'WEBSITE_SETTINGS'
    )
  ),
  section_key text NOT NULL UNIQUE,
  title text NOT NULL,
  status text NOT NULL DEFAULT 'DRAFT' CHECK (status IN ('DRAFT', 'PUBLISHED')),
  sort_order integer NOT NULL DEFAULT 0,
  draft_json jsonb NOT NULL DEFAULT '{}'::jsonb,
  published_json jsonb NULL,
  seo_title text NULL,
  meta_description text NULL,
  og_image_url text NULL,
  updated_by text NULL,
  updated_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS cms_sections_kind_status_idx
  ON public.cms_sections (section_kind, status, sort_order);

ALTER TABLE public.cms_sections ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.cms_sections FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.cms_sections TO service_role;

CREATE TABLE IF NOT EXISTS public.knowledge_articles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE,
  title text NOT NULL,
  category text NOT NULL DEFAULT 'Technical Guide',
  excerpt text NULL,
  body_markdown text NOT NULL,
  cover_image_url text NULL,
  media_provenance text NOT NULL DEFAULT 'ORIGINAL_COMPANY_MEDIA',
  author_name text NULL,
  reviewer_name text NULL,
  sources_text text NULL,
  status text NOT NULL DEFAULT 'DRAFT' CHECK (status IN ('DRAFT', 'PUBLISHED', 'ARCHIVED')),
  seo_title text NULL,
  meta_description text NULL,
  og_image_url text NULL,
  published_at timestamptz NULL,
  updated_by text NULL,
  updated_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS knowledge_articles_status_published_idx
  ON public.knowledge_articles (status, published_at DESC NULLS LAST, created_at DESC);

ALTER TABLE public.knowledge_articles ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.knowledge_articles FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.knowledge_articles TO service_role;

COMMIT;
