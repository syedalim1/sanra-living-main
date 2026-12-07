-- B2B Project Enquiry & Lead Management Schema
-- Non-destructive migration; preserves all existing leads, quotes, and orders.

BEGIN;

-- 1. Private storage bucket for client drawings, BOQs, and reference photos
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'project-enquiries',
  'project-enquiries',
  false,
  15728640,
  ARRAY[
    'application/pdf',
    'image/jpeg',
    'image/png',
    'image/webp',
    'application/acad',
    'image/vnd.dwg',
    'image/vnd.dxf',
    'application/dxf',
    'application/octet-stream',
    'text/csv',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
  ]
)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "SANRA project enquiry files service only" ON storage.objects;
CREATE POLICY "SANRA project enquiry files service only"
  ON storage.objects AS RESTRICTIVE FOR ALL TO anon, authenticated
  USING (bucket_id <> 'project-enquiries')
  WITH CHECK (bucket_id <> 'project-enquiries');

-- 2. Structured B2B Project Enquiries table
CREATE TABLE IF NOT EXISTS public.project_enquiries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  enquiry_ref text NOT NULL UNIQUE,
  submission_token text UNIQUE,

  -- Step 1: Customer info
  name text NOT NULL,
  company text NULL,
  phone text NOT NULL,
  email text NULL,
  customer_type text NOT NULL CHECK (
    customer_type IN ('Architect', 'Interior Designer', 'Contractor', 'Business', 'Individual')
  ),

  -- Step 2: Project info
  project_name text NOT NULL,
  project_location text NOT NULL,
  project_type text NOT NULL,
  fabrication_service text NOT NULL,
  material text NOT NULL,
  dimensions text NULL,
  quantity text NULL,
  finish_requirements text NULL,
  budget_range text NULL,
  delivery_date date NULL,

  -- Step 3: Technical requirements
  additional_instructions text NULL,
  uploaded_files jsonb NOT NULL DEFAULT '[]'::jsonb,

  -- Step 4: Consent & Attribution
  contact_consent boolean NOT NULL DEFAULT false,
  privacy_acknowledged boolean NOT NULL DEFAULT false,
  lead_source text NULL,
  utm_source text NULL,
  utm_medium text NULL,
  utm_campaign text NULL,
  utm_term text NULL,
  utm_content text NULL,

  -- Admin Lead Management
  lead_status text NOT NULL DEFAULT 'New' CHECK (
    lead_status IN (
      'New',
      'Contacted',
      'Requirement Review',
      'Quotation Preparation',
      'Quotation Sent',
      'Negotiation',
      'Confirmed',
      'In Production',
      'Completed',
      'Lost'
    )
  ),
  assigned_staff text NULL,
  follow_up_date date NULL,
  admin_notes text NULL,
  estimated_value numeric(12, 2) NULL,
  quotation_status text NOT NULL DEFAULT 'Pending',
  archived boolean NOT NULL DEFAULT false,

  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS project_enquiries_status_created_idx
  ON public.project_enquiries (lead_status, archived, created_at DESC);

CREATE INDEX IF NOT EXISTS project_enquiries_phone_idx
  ON public.project_enquiries (phone);

ALTER TABLE public.project_enquiries ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.project_enquiries FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.project_enquiries TO service_role;

COMMIT;
