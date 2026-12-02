-- 7SALAH Scholar — Additive Supabase Migration for National Algerian Universities Directory
-- Safe to run repeatedly on existing Supabase database (zero drops, zero renames, preserves all 49 UUIDs & 5 member links).

BEGIN;

-- 1) Additive columns on public.institutions
ALTER TABLE public.institutions
  ADD COLUMN IF NOT EXISTS slug text,
  ADD COLUMN IF NOT EXISTS name_ar text,
  ADD COLUMN IF NOT EXISTS name_fr text,
  ADD COLUMN IF NOT EXISTS short_name text DEFAULT '',
  ADD COLUMN IF NOT EXISTS institution_type text DEFAULT 'university',
  ADD COLUMN IF NOT EXISTS historical_type text DEFAULT '',
  ADD COLUMN IF NOT EXISTS wilaya_code text,
  ADD COLUMN IF NOT EXISTS wilaya_ar text,
  ADD COLUMN IF NOT EXISTS wilaya_fr text,
  ADD COLUMN IF NOT EXISTS region text,
  ADD COLUMN IF NOT EXISTS is_south boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS city_ar text DEFAULT '',
  ADD COLUMN IF NOT EXISTS city_fr text DEFAULT '',
  ADD COLUMN IF NOT EXISTS official_website text,
  ADD COLUMN IF NOT EXISTS logo_path text,
  ADD COLUMN IF NOT EXISTS cover_path text,
  ADD COLUMN IF NOT EXISTS gallery_paths jsonb NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS description_ar text DEFAULT '',
  ADD COLUMN IF NOT EXISTS description_fr text DEFAULT '',
  ADD COLUMN IF NOT EXISTS faculties jsonb NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS academic_levels jsonb NOT NULL DEFAULT '["l1","l2","l3","m1","m2","phd"]'::jsonb,
  ADD COLUMN IF NOT EXISTS established_year integer,
  ADD COLUMN IF NOT EXISTS is_featured boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS official_source text DEFAULT 'MESRS Official National Network',
  ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();

-- Backfill bilingual name_ar from existing name column for legacy rows where needed
UPDATE public.institutions
SET name_ar = COALESCE(NULLIF(name_ar, ''), name)
WHERE name_ar IS NULL OR name_ar = '';

-- Unique index on slug (nullable for legacy user-created labs)
CREATE UNIQUE INDEX IF NOT EXISTS institutions_slug_unique_idx
  ON public.institutions (slug)
  WHERE slug IS NOT NULL;

CREATE INDEX IF NOT EXISTS institutions_type_region_wilaya_idx
  ON public.institutions (institution_type, region, wilaya_code);

CREATE INDEX IF NOT EXISTS institutions_featured_idx
  ON public.institutions (is_featured, verified);

-- Expand legacy kind check constraint cleanly if it exists
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.institutions'::regclass
      AND conname = 'institutions_kind_check'
  ) THEN
    ALTER TABLE public.institutions DROP CONSTRAINT institutions_kind_check;
  END IF;
  ALTER TABLE public.institutions
    ADD CONSTRAINT institutions_kind_check
    CHECK (kind IN ('university', 'university_center', 'national_higher_school', 'higher_normal_school', 'continuing_education', 'lab'));
EXCEPTION
  WHEN others THEN NULL;
END $$;

-- 2) Additive links on existing 7SALAH tables
ALTER TABLE public.institution_members
  ADD COLUMN IF NOT EXISTS faculty text DEFAULT '',
  ADD COLUMN IF NOT EXISTS academic_level text DEFAULT '';

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS institution_id uuid REFERENCES public.institutions(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS faculty text DEFAULT '';

ALTER TABLE public.academic_resources
  ADD COLUMN IF NOT EXISTS institution_id uuid REFERENCES public.institutions(id) ON DELETE SET NULL;

ALTER TABLE public.conversations
  ADD COLUMN IF NOT EXISTS institution_id uuid REFERENCES public.institutions(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS faculty text DEFAULT '';

CREATE INDEX IF NOT EXISTS profiles_institution_id_idx ON public.profiles(institution_id);
CREATE INDEX IF NOT EXISTS academic_resources_institution_id_idx ON public.academic_resources(institution_id);
CREATE INDEX IF NOT EXISTS conversations_institution_id_idx ON public.conversations(institution_id);

-- 3) Storage bucket for authentic institution logos & campus photography
INSERT INTO storage.buckets (id, name, public)
VALUES ('institution-media', 'institution-media', true)
ON CONFLICT (id) DO UPDATE SET public = true;

DROP POLICY IF EXISTS "Public read institution media" ON storage.objects;
CREATE POLICY "Public read institution media"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'institution-media');

DROP POLICY IF EXISTS "Admins manage institution media insert" ON storage.objects;
CREATE POLICY "Admins manage institution media insert"
  ON storage.objects FOR INSERT
  WITH CHECK (
    bucket_id = 'institution-media'
    AND EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND COALESCE(p.is_admin, false) = true)
  );

DROP POLICY IF EXISTS "Admins manage institution media update" ON storage.objects;
CREATE POLICY "Admins manage institution media update"
  ON storage.objects FOR UPDATE
  USING (
    bucket_id = 'institution-media'
    AND EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND COALESCE(p.is_admin, false) = true)
  );

DROP POLICY IF EXISTS "Admins manage institution media delete" ON storage.objects;
CREATE POLICY "Admins manage institution media delete"
  ON storage.objects FOR DELETE
  USING (
    bucket_id = 'institution-media'
    AND EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND COALESCE(p.is_admin, false) = true)
  );

-- 4) Directory & Profile RPCs
CREATE OR REPLACE FUNCTION public.list_institutions_directory(
  q text DEFAULT NULL,
  inst_type text DEFAULT NULL,
  wilaya text DEFAULT NULL,
  reg text DEFAULT NULL,
  featured_only boolean DEFAULT false
)
RETURNS TABLE (
  id uuid,
  slug text,
  kind text,
  institution_type text,
  historical_type text,
  name text,
  name_ar text,
  name_fr text,
  short_name text,
  wilaya_code text,
  wilaya_ar text,
  wilaya_fr text,
  region text,
  is_south boolean,
  city text,
  city_ar text,
  city_fr text,
  official_website text,
  logo_path text,
  cover_path text,
  gallery_paths jsonb,
  description_ar text,
  description_fr text,
  faculties jsonb,
  academic_levels jsonb,
  established_year integer,
  is_featured boolean,
  verified boolean,
  members bigint,
  joined boolean
)
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    i.id,
    i.slug,
    i.kind,
    COALESCE(i.institution_type, i.kind) AS institution_type,
    COALESCE(i.historical_type, '') AS historical_type,
    i.name,
    COALESCE(i.name_ar, i.name) AS name_ar,
    COALESCE(i.name_fr, i.name) AS name_fr,
    COALESCE(i.short_name, '') AS short_name,
    COALESCE(i.wilaya_code, '') AS wilaya_code,
    COALESCE(i.wilaya_ar, i.city, '') AS wilaya_ar,
    COALESCE(i.wilaya_fr, i.city, '') AS wilaya_fr,
    COALESCE(i.region, '') AS region,
    COALESCE(i.is_south, false) AS is_south,
    COALESCE(i.city, i.city_ar, '') AS city,
    COALESCE(i.city_ar, i.city, '') AS city_ar,
    COALESCE(i.city_fr, i.city, '') AS city_fr,
    COALESCE(i.official_website, i.website) AS official_website,
    i.logo_path,
    i.cover_path,
    COALESCE(i.gallery_paths, '[]'::jsonb) AS gallery_paths,
    COALESCE(i.description_ar, i.about, '') AS description_ar,
    COALESCE(i.description_fr, i.about, '') AS description_fr,
    COALESCE(i.faculties, '[]'::jsonb) AS faculties,
    COALESCE(i.academic_levels, '["l1","l2","l3","m1","m2","phd"]'::jsonb) AS academic_levels,
    i.established_year,
    COALESCE(i.is_featured, false) AS is_featured,
    COALESCE(i.verified, true) AS verified,
    (SELECT count(*) FROM public.institution_members m WHERE m.inst_id = i.id) AS members,
    EXISTS (
      SELECT 1 FROM public.institution_members m
      WHERE m.inst_id = i.id AND m.user_id = auth.uid()
    ) AS joined
  FROM public.institutions i
  WHERE (
    q IS NULL OR btrim(q) = '' OR
    i.name ILIKE '%' || btrim(q) || '%' OR
    COALESCE(i.name_ar, '') ILIKE '%' || btrim(q) || '%' OR
    COALESCE(i.name_fr, '') ILIKE '%' || btrim(q) || '%' OR
    COALESCE(i.short_name, '') ILIKE '%' || btrim(q) || '%' OR
    COALESCE(i.wilaya_ar, '') ILIKE '%' || btrim(q) || '%' OR
    COALESCE(i.wilaya_fr, '') ILIKE '%' || btrim(q) || '%'
  )
  AND (inst_type IS NULL OR btrim(inst_type) = '' OR COALESCE(i.institution_type, i.kind) = btrim(inst_type))
  AND (wilaya IS NULL OR btrim(wilaya) = '' OR i.wilaya_code = btrim(wilaya))
  AND (
    reg IS NULL OR btrim(reg) = '' OR
    (btrim(reg) = 'south' AND COALESCE(i.is_south, false) = true) OR
    COALESCE(i.region, '') = btrim(reg)
  )
  AND (NOT COALESCE(featured_only, false) OR COALESCE(i.is_featured, false) = true)
  ORDER BY COALESCE(i.is_featured, false) DESC, i.wilaya_code ASC NULLS LAST, i.name ASC;
$$;

CREATE OR REPLACE FUNCTION public.admin_upsert_institution(payload jsonb)
RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_is_admin boolean;
  v_id uuid;
  v_slug text;
BEGIN
  SELECT COALESCE(p.is_admin, false) INTO v_is_admin
  FROM public.profiles p WHERE p.id = auth.uid();

  IF NOT COALESCE(v_is_admin, false) THEN
    RAISE EXCEPTION 'Forbidden: admin access required';
  END IF;

  v_id := NULLIF(payload->>'id', '')::uuid;
  v_slug := NULLIF(btrim(COALESCE(payload->>'slug', '')), '');

  INSERT INTO public.institutions (
    id, slug, kind, institution_type, historical_type,
    name, name_ar, name_fr, short_name,
    wilaya_code, wilaya_ar, wilaya_fr, region, is_south,
    city, city_ar, city_fr, website, official_website,
    logo_path, cover_path, gallery_paths,
    about, description_ar, description_fr,
    faculties, academic_levels, established_year,
    is_featured, verified, official_source, updated_at
  )
  VALUES (
    COALESCE(v_id, gen_random_uuid()),
    v_slug,
    CASE WHEN (payload->>'institution_type') IN ('university','university_center','national_higher_school','higher_normal_school','continuing_education','lab')
      THEN (payload->>'institution_type') ELSE 'university' END,
    COALESCE(NULLIF(payload->>'institution_type', ''), 'university'),
    COALESCE(payload->>'historical_type', ''),
    COALESCE(NULLIF(payload->>'name_ar', ''), NULLIF(payload->>'name', ''), payload->>'name_fr'),
    COALESCE(NULLIF(payload->>'name_ar', ''), payload->>'name'),
    COALESCE(NULLIF(payload->>'name_fr', ''), payload->>'name'),
    COALESCE(payload->>'short_name', ''),
    payload->>'wilaya_code',
    payload->>'wilaya_ar',
    payload->>'wilaya_fr',
    payload->>'region',
    COALESCE((payload->>'is_south')::boolean, false),
    COALESCE(NULLIF(payload->>'city_ar', ''), payload->>'wilaya_ar'),
    COALESCE(NULLIF(payload->>'city_ar', ''), payload->>'wilaya_ar'),
    COALESCE(NULLIF(payload->>'city_fr', ''), payload->>'wilaya_fr'),
    NULLIF(payload->>'official_website', ''),
    NULLIF(payload->>'official_website', ''),
    NULLIF(payload->>'logo_path', ''),
    NULLIF(payload->>'cover_path', ''),
    COALESCE(payload->'gallery_paths', '[]'::jsonb),
    COALESCE(payload->>'description_ar', ''),
    COALESCE(payload->>'description_ar', ''),
    COALESCE(payload->>'description_fr', ''),
    COALESCE(payload->'faculties', '[]'::jsonb),
    COALESCE(payload->'academic_levels', '["l1","l2","l3","m1","m2","phd"]'::jsonb),
    NULLIF(payload->>'established_year', '')::integer,
    COALESCE((payload->>'is_featured')::boolean, false),
    COALESCE((payload->>'is_verified')::boolean, true),
    COALESCE(NULLIF(payload->>'official_source', ''), 'MESRS Official National Network'),
    now()
  )
  ON CONFLICT (id) DO UPDATE SET
    slug = COALESCE(EXCLUDED.slug, public.institutions.slug),
    kind = EXCLUDED.kind,
    institution_type = EXCLUDED.institution_type,
    historical_type = EXCLUDED.historical_type,
    name = EXCLUDED.name,
    name_ar = EXCLUDED.name_ar,
    name_fr = EXCLUDED.name_fr,
    short_name = EXCLUDED.short_name,
    wilaya_code = EXCLUDED.wilaya_code,
    wilaya_ar = EXCLUDED.wilaya_ar,
    wilaya_fr = EXCLUDED.wilaya_fr,
    region = EXCLUDED.region,
    is_south = EXCLUDED.is_south,
    city = EXCLUDED.city,
    city_ar = EXCLUDED.city_ar,
    city_fr = EXCLUDED.city_fr,
    website = EXCLUDED.website,
    official_website = EXCLUDED.official_website,
    logo_path = COALESCE(EXCLUDED.logo_path, public.institutions.logo_path),
    cover_path = COALESCE(EXCLUDED.cover_path, public.institutions.cover_path),
    gallery_paths = CASE WHEN jsonb_array_length(EXCLUDED.gallery_paths) > 0 THEN EXCLUDED.gallery_paths ELSE public.institutions.gallery_paths END,
    about = EXCLUDED.about,
    description_ar = EXCLUDED.description_ar,
    description_fr = EXCLUDED.description_fr,
    faculties = EXCLUDED.faculties,
    academic_levels = EXCLUDED.academic_levels,
    established_year = EXCLUDED.established_year,
    is_featured = EXCLUDED.is_featured,
    verified = EXCLUDED.verified,
    official_source = EXCLUDED.official_source,
    updated_at = now()
  RETURNING id INTO v_id;

  RETURN v_id;
END;
$$;

GRANT EXECUTE ON FUNCTION public.list_institutions_directory(text, text, text, text, boolean) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_upsert_institution(jsonb) TO authenticated;

COMMIT;

NOTIFY pgrst, 'reload schema';
