-- ============================================================================
-- 7Salah Scholar — Complete Real-Time Chat & Account Type Schema (Supabase)
-- Run in Supabase -> SQL Editor (self-contained & idempotent migration).
-- Authentication: Uses Supabase Auth (auth.uid() UUID), matching src/lib/supabaseChat.ts.
-- ============================================================================

-- 1. Base Profiles Table (self-contained; creates table if schema.sql was not run first)
CREATE TABLE IF NOT EXISTS public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  username text UNIQUE NOT NULL CHECK (username ~ '^[a-z0-9_]{3,20}$'),
  name text,
  bio text CHECK (bio IS NULL OR char_length(bio) <= 300),
  field text,
  university text,
  avatar_url text,
  verified boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Backfill base profile columns when profiles predates this schema
-- (CREATE TABLE IF NOT EXISTS above does not add columns to an existing table).
-- username stays nullable here so legacy rows are not broken; the signup
-- trigger always sets it for new accounts.
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS username text,
  ADD COLUMN IF NOT EXISTS bio text,
  ADD COLUMN IF NOT EXISTS avatar_url text,
  ADD COLUMN IF NOT EXISTS verified boolean NOT NULL DEFAULT false;

-- Extend profiles with Student vs Institution account distinctions
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS account_type text NOT NULL DEFAULT 'student',
  ADD COLUMN IF NOT EXISTS institution_category text,
  ADD COLUMN IF NOT EXISTS institution_verified boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS welcome_message text,
  ADD COLUMN IF NOT EXISTS quick_replies jsonb NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS is_professor boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS faculty text;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'profiles_account_type_check'
  ) THEN
    ALTER TABLE public.profiles
      ADD CONSTRAINT profiles_account_type_check
      CHECK (account_type IN ('student', 'institution'));
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'profiles_welcome_message_len_check'
  ) THEN
    ALTER TABLE public.profiles
      ADD CONSTRAINT profiles_welcome_message_len_check
      CHECK (welcome_message IS NULL OR char_length(welcome_message) <= 500);
  END IF;

  -- Constraints matching the CREATE TABLE definitions, for legacy profiles
  -- tables that received the base columns from the backfill above. A NULL
  -- username (legacy row) passes the format check and the unique constraint.
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'profiles_username_format_check'
  ) THEN
    ALTER TABLE public.profiles
      ADD CONSTRAINT profiles_username_format_check
      CHECK (username ~ '^[a-z0-9_]{3,20}$');
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'profiles_username_unique'
  ) THEN
    ALTER TABLE public.profiles
      ADD CONSTRAINT profiles_username_unique UNIQUE (username);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'profiles_bio_len_check'
  ) THEN
    ALTER TABLE public.profiles
      ADD CONSTRAINT profiles_bio_len_check
      CHECK (bio IS NULL OR char_length(bio) <= 300);
  END IF;
END $$;

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "read" ON public.profiles;
DROP POLICY IF EXISTS "profiles_select_all" ON public.profiles;
CREATE POLICY "profiles_select_all" ON public.profiles
  FOR SELECT
  USING (true);

DROP POLICY IF EXISTS "profiles_insert_own_student" ON public.profiles;
CREATE POLICY "profiles_insert_own_student" ON public.profiles
  FOR INSERT TO authenticated
  WITH CHECK (
    id = auth.uid()
    AND account_type = 'student'
    AND verified = false
    AND institution_verified = false
    AND is_professor = false
  );

DROP POLICY IF EXISTS "upd own" ON public.profiles;
DROP POLICY IF EXISTS "profiles_update_own" ON public.profiles;
CREATE POLICY "profiles_update_own" ON public.profiles
  FOR UPDATE TO authenticated
  USING (id = auth.uid())
  WITH CHECK (id = auth.uid());

-- Strictly protect role and verification columns from direct client-side updates
REVOKE UPDATE ON public.profiles FROM authenticated;
GRANT UPDATE (name, bio, field, university, avatar_url, faculty) ON public.profiles TO authenticated;

-- Uses SECURITY INVOKER + session_user + JWT role so client calls can never bypass via owner identity
CREATE OR REPLACE FUNCTION public.guard_profile_privilege_columns()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  jwt_role text := coalesce(current_setting('request.jwt.claim.role', true), '');
  raw_claims text := nullif(current_setting('request.jwt.claims', true), '');
BEGIN
  IF jwt_role = '' AND raw_claims IS NOT NULL THEN
    jwt_role := coalesce(raw_claims::jsonb->>'role', '');
  END IF;

  -- Allow service_role API requests or direct SQL Editor/migrations (no PostgREST JWT)
  IF jwt_role IN ('service_role', 'supabase_admin')
     OR (jwt_role = '' AND session_user IN ('postgres', 'supabase_admin')) THEN
    RETURN NEW;
  END IF;

  IF NEW.account_type IS DISTINCT FROM OLD.account_type THEN
    RAISE EXCEPTION 'Unauthorized: account_type cannot be modified from the client';
  END IF;

  IF NEW.verified IS DISTINCT FROM OLD.verified THEN
    RAISE EXCEPTION 'Unauthorized: verified badge cannot be modified from the client';
  END IF;

  IF NEW.institution_verified IS DISTINCT FROM OLD.institution_verified THEN
    RAISE EXCEPTION 'Unauthorized: institution_verified badge cannot be modified from the client';
  END IF;

  IF NEW.is_professor IS DISTINCT FROM OLD.is_professor THEN
    RAISE EXCEPTION 'Unauthorized: is_professor badge cannot be modified from the client';
  END IF;

  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS trg_guard_profile_privilege_columns ON public.profiles;
CREATE TRIGGER trg_guard_profile_privilege_columns
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.guard_profile_privilege_columns();

-- Auto-create safe student profile whenever a new user registers in Supabase Auth
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  u text := lower(coalesce(new.raw_user_meta_data->>'username', 'user'));
BEGIN
  IF u !~ '^[a-z0-9_]{3,20}$' OR exists(SELECT 1 FROM public.profiles WHERE username = u) THEN
    u := 'user_' || substr(replace(new.id::text, '-', ''), 1, 8);
  END IF;

  INSERT INTO public.profiles (id, username, name, university, field, account_type, verified, institution_verified)
  VALUES (
    new.id,
    u,
    left(coalesce(nullif(trim(new.raw_user_meta_data->>'name'), ''), u), 60),
    left(coalesce(trim(new.raw_user_meta_data->>'university'), ''), 120),
    left(coalesce(trim(new.raw_user_meta_data->>'field'), ''), 80),
    'student',
    false,
    false
  )
  ON CONFLICT (id) DO NOTHING;

  RETURN new;
END $$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_user();

-- 2. Controlled Institution Verification Requests (cannot self-approve)
CREATE TABLE IF NOT EXISTS public.institution_verification_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES public.profiles(id) ON DELETE CASCADE,
  institution_name text NOT NULL CHECK (char_length(trim(institution_name)) BETWEEN 2 AND 140),
  institution_category text NOT NULL DEFAULT 'university' CHECK (institution_category IN ('university', 'administration', 'company', 'service_center')),
  official_email text NOT NULL CHECK (char_length(trim(official_email)) BETWEEN 5 AND 160),
  official_website text,
  notes text CHECK (notes IS NULL OR char_length(notes) <= 500),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  created_at timestamptz NOT NULL DEFAULT now(),
  reviewed_at timestamptz
);

ALTER TABLE public.institution_verification_requests ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "inst_req_select_own" ON public.institution_verification_requests;
CREATE POLICY "inst_req_select_own" ON public.institution_verification_requests
  FOR SELECT TO authenticated
  USING (user_id = auth.uid());

DROP POLICY IF EXISTS "inst_req_insert_own" ON public.institution_verification_requests;
CREATE POLICY "inst_req_insert_own" ON public.institution_verification_requests
  FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid() AND status = 'pending');

-- 3. Conversations Table
CREATE TABLE IF NOT EXISTS public.conversations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  kind text NOT NULL DEFAULT 'dm' CHECK (kind IN ('dm', 'group', 'institution')),
  category text NOT NULL DEFAULT 'general' CHECK (category IN ('general', 'inquiry', 'service', 'official_announcement')),
  title text CHECK (title IS NULL OR char_length(title) <= 100),
  is_public boolean NOT NULL DEFAULT false,
  institution_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  welcome_message text CHECK (welcome_message IS NULL OR char_length(welcome_message) <= 500),
  created_by uuid DEFAULT auth.uid() REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  last_at timestamptz NOT NULL DEFAULT now(),
  last_message_preview text
);

ALTER TABLE public.conversations
  ADD COLUMN IF NOT EXISTS category text NOT NULL DEFAULT 'general',
  ADD COLUMN IF NOT EXISTS institution_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS welcome_message text,
  ADD COLUMN IF NOT EXISTS last_message_preview text;

ALTER TABLE public.conversations DROP CONSTRAINT IF EXISTS conversations_kind_check;
ALTER TABLE public.conversations
  ADD CONSTRAINT conversations_kind_check
  CHECK (kind IN ('dm', 'group', 'institution'));

ALTER TABLE public.conversations DROP CONSTRAINT IF EXISTS conversations_category_check;
ALTER TABLE public.conversations
  ADD CONSTRAINT conversations_category_check
  CHECK (category IN ('general', 'inquiry', 'service', 'official_announcement'));

-- 4. Conversation Members Table
CREATE TABLE IF NOT EXISTS public.conversation_members (
  conversation_id uuid NOT NULL REFERENCES public.conversations(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  role text NOT NULL DEFAULT 'member' CHECK (role IN ('member', 'admin', 'moderator')),
  joined_at timestamptz NOT NULL DEFAULT now(),
  last_read_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (conversation_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_conversation_members_user_id
  ON public.conversation_members(user_id);

CREATE INDEX IF NOT EXISTS idx_conversation_members_conv_user
  ON public.conversation_members(conversation_id, user_id);

-- Migrate any legacy rows from public.members if present
DO $$
BEGIN
  IF to_regclass('public.members') IS NOT NULL THEN
    INSERT INTO public.conversation_members (conversation_id, user_id, role)
    SELECT conv_id, user_id, CASE WHEN role IN ('member', 'admin', 'moderator') THEN role ELSE 'member' END
    FROM public.members
    ON CONFLICT (conversation_id, user_id) DO NOTHING;
  END IF;
END $$;

-- 5. Messages Table
CREATE TABLE IF NOT EXISTS public.messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id uuid NOT NULL REFERENCES public.conversations(id) ON DELETE CASCADE,
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES public.profiles(id) ON DELETE CASCADE,
  body text NOT NULL CHECK (char_length(trim(body)) BETWEEN 1 AND 2000),
  msg_type text NOT NULL DEFAULT 'text' CHECK (msg_type IN ('text', 'quick_reply', 'welcome', 'announcement')),
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Align legacy messages.conv_id -> messages.conversation_id if upgraded from older chat.sql
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'messages' AND column_name = 'conv_id'
  ) AND NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'messages' AND column_name = 'conversation_id'
  ) THEN
    ALTER TABLE public.messages RENAME COLUMN conv_id TO conversation_id;
  END IF;
END $$;

ALTER TABLE public.messages
  ADD COLUMN IF NOT EXISTS msg_type text NOT NULL DEFAULT 'text',
  ADD COLUMN IF NOT EXISTS metadata jsonb NOT NULL DEFAULT '{}'::jsonb;

CREATE INDEX IF NOT EXISTS idx_messages_conversation_created_at
  ON public.messages(conversation_id, created_at);

CREATE INDEX IF NOT EXISTS idx_messages_user_id
  ON public.messages(user_id);

-- 6. Security Definer Membership & Admin Helpers
CREATE OR REPLACE FUNCTION public.is_conversation_member(cid uuid)
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.conversation_members
    WHERE conversation_id = cid
      AND user_id = auth.uid()
  );
$$;

CREATE OR REPLACE FUNCTION public.is_conversation_admin(cid uuid)
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.conversation_members
    WHERE conversation_id = cid
      AND user_id = auth.uid()
      AND role = 'admin'
  );
$$;

-- 7. Strict Row Level Security Policies & Column Privileges
ALTER TABLE public.conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.conversation_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.messages ENABLE ROW LEVEL SECURITY;

-- Conversations: readable by members or public groups; editable ONLY by conversation admin (safe fields only)
REVOKE UPDATE ON public.conversations FROM authenticated;
GRANT UPDATE (title, category, is_public, welcome_message) ON public.conversations TO authenticated;

DROP POLICY IF EXISTS "conv read" ON public.conversations;
DROP POLICY IF EXISTS "conv_select_member" ON public.conversations;
CREATE POLICY "conv_select_member" ON public.conversations
  FOR SELECT TO authenticated
  USING (public.is_conversation_member(id) OR (kind = 'group' AND is_public = true));

DROP POLICY IF EXISTS "conv update" ON public.conversations;
DROP POLICY IF EXISTS "conv_update_member" ON public.conversations;
DROP POLICY IF EXISTS "conv_update_admin" ON public.conversations;
CREATE POLICY "conv_update_admin" ON public.conversations
  FOR UPDATE TO authenticated
  USING (public.is_conversation_admin(id))
  WITH CHECK (public.is_conversation_admin(id));

-- Conversation Members: self-update restricted strictly to last_read_at (role escalation blocked)
REVOKE UPDATE ON public.conversation_members FROM authenticated;
GRANT UPDATE (last_read_at) ON public.conversation_members TO authenticated;

CREATE OR REPLACE FUNCTION public.guard_conversation_member_update()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  jwt_role text := coalesce(current_setting('request.jwt.claim.role', true), '');
  raw_claims text := nullif(current_setting('request.jwt.claims', true), '');
BEGIN
  IF jwt_role = '' AND raw_claims IS NOT NULL THEN
    jwt_role := coalesce(raw_claims::jsonb->>'role', '');
  END IF;

  IF jwt_role IN ('service_role', 'supabase_admin')
     OR (jwt_role = '' AND session_user IN ('postgres', 'supabase_admin')) THEN
    RETURN NEW;
  END IF;

  IF NEW.role IS DISTINCT FROM OLD.role
     OR NEW.conversation_id IS DISTINCT FROM OLD.conversation_id
     OR NEW.user_id IS DISTINCT FROM OLD.user_id
     OR NEW.joined_at IS DISTINCT FROM OLD.joined_at THEN
    RAISE EXCEPTION 'Unauthorized: only last_read_at may be updated by members';
  END IF;

  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS trg_guard_conversation_member_update ON public.conversation_members;
CREATE TRIGGER trg_guard_conversation_member_update
  BEFORE UPDATE ON public.conversation_members
  FOR EACH ROW
  EXECUTE FUNCTION public.guard_conversation_member_update();

DROP POLICY IF EXISTS "mem read" ON public.conversation_members;
DROP POLICY IF EXISTS "cm_select_member" ON public.conversation_members;
CREATE POLICY "cm_select_member" ON public.conversation_members
  FOR SELECT TO authenticated
  USING (public.is_conversation_member(conversation_id));

DROP POLICY IF EXISTS "mem update self" ON public.conversation_members;
DROP POLICY IF EXISTS "cm_update_self" ON public.conversation_members;
CREATE POLICY "cm_update_self" ON public.conversation_members
  FOR UPDATE TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

DROP POLICY IF EXISTS "mem leave" ON public.conversation_members;
DROP POLICY IF EXISTS "cm_delete_self" ON public.conversation_members;
CREATE POLICY "cm_delete_self" ON public.conversation_members
  FOR DELETE TO authenticated
  USING (user_id = auth.uid());

-- Messages: clients can ONLY insert ('text', 'quick_reply') with empty metadata '{}'
DROP POLICY IF EXISTS "msg read" ON public.messages;
DROP POLICY IF EXISTS "msg_select_member" ON public.messages;
CREATE POLICY "msg_select_member" ON public.messages
  FOR SELECT TO authenticated
  USING (public.is_conversation_member(conversation_id));

DROP POLICY IF EXISTS "msg send" ON public.messages;
DROP POLICY IF EXISTS "msg_insert_member" ON public.messages;
CREATE POLICY "msg_insert_member" ON public.messages
  FOR INSERT TO authenticated
  WITH CHECK (
    user_id = auth.uid()
    AND public.is_conversation_member(conversation_id)
    AND msg_type IN ('text', 'quick_reply')
    AND metadata = '{}'::jsonb
  );

DROP POLICY IF EXISTS "msg del" ON public.messages;
DROP POLICY IF EXISTS "msg_delete_own" ON public.messages;
CREATE POLICY "msg_delete_own" ON public.messages
  FOR DELETE TO authenticated
  USING (user_id = auth.uid() AND public.is_conversation_member(conversation_id));

-- 7A. Protected institution message types (ported selectively from PR #1).
-- Column-level write restrictions from main are kept as-is above: conversation
-- admins may update only title/category/is_public/welcome_message, and members
-- may update only last_read_at (guarded by trigger). PR #1's narrower grants
-- are intentionally NOT applied because they would break those main features.

-- Resolve the caller's institution status without depending on profile SELECT policies.
CREATE OR REPLACE FUNCTION public.is_verified_institution()
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles p
    WHERE p.id = auth.uid()
      AND p.account_type = 'institution'
      AND p.institution_verified = true
  );
$$;

-- Only verified institution accounts may emit institution-only message types.
-- Main's metadata guard is preserved: clients still cannot inject metadata.
DROP POLICY IF EXISTS "msg_insert_member" ON public.messages;
CREATE POLICY "msg_insert_member" ON public.messages
  FOR INSERT TO authenticated
  WITH CHECK (
    user_id = auth.uid()
    AND public.is_conversation_member(conversation_id)
    AND metadata = '{}'::jsonb
    AND (msg_type IN ('text', 'quick_reply') OR (
      msg_type IN ('welcome', 'announcement')
      AND public.is_verified_institution()
    ))
  );

-- 8. Triggers to maintain conversation timestamps and previews automatically
CREATE OR REPLACE FUNCTION public.touch_conversation_on_message()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  UPDATE public.conversations
  SET
    last_at = new.created_at,
    last_message_preview = left(trim(new.body), 160)
  WHERE id = new.conversation_id;
  RETURN new;
END $$;

DROP TRIGGER IF EXISTS trg_touch_conversation_on_message ON public.messages;
CREATE TRIGGER trg_touch_conversation_on_message
  AFTER INSERT ON public.messages
  FOR EACH ROW
  EXECUTE FUNCTION public.touch_conversation_on_message();

-- 9. Secure RPCs for creating/joining chats and institution threads
CREATE OR REPLACE FUNCTION public.start_direct_chat(
  other_user_id uuid,
  chat_category text DEFAULT 'general'
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  me uuid := auth.uid();
  target_type text;
  target_verified boolean;
  target_welcome text;
  conv_kind text;
  conv_cat text;
  cid uuid;
BEGIN
  IF me IS NULL OR other_user_id IS NULL OR other_user_id = me THEN
    RAISE EXCEPTION 'Invalid chat participants';
  END IF;

  SELECT account_type, institution_verified, welcome_message
  INTO target_type, target_verified, target_welcome
  FROM public.profiles
  WHERE id = other_user_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Target profile not found';
  END IF;

  conv_kind := CASE WHEN target_type = 'institution' THEN 'institution' ELSE 'dm' END;
  conv_cat := CASE
    WHEN chat_category IN ('general', 'inquiry', 'service', 'official_announcement') THEN chat_category
    WHEN target_type = 'institution' THEN 'inquiry'
    ELSE 'general'
  END;

  SELECT c.id INTO cid
  FROM public.conversations c
  JOIN public.conversation_members m1 ON m1.conversation_id = c.id AND m1.user_id = me
  JOIN public.conversation_members m2 ON m2.conversation_id = c.id AND m2.user_id = other_user_id
  WHERE c.kind IN ('dm', 'institution')
  ORDER BY c.last_at DESC
  LIMIT 1;

  IF cid IS NULL THEN
    INSERT INTO public.conversations (
      kind,
      category,
      institution_id,
      welcome_message,
      created_by
    )
    VALUES (
      conv_kind,
      conv_cat,
      CASE WHEN target_type = 'institution' THEN other_user_id ELSE NULL END,
      target_welcome,
      me
    )
    RETURNING id INTO cid;

    INSERT INTO public.conversation_members (conversation_id, user_id, role)
    VALUES
      (cid, me, 'member'),
      (cid, other_user_id, CASE WHEN target_type = 'institution' THEN 'admin' ELSE 'member' END)
    ON CONFLICT DO NOTHING;

    IF target_type = 'institution' AND target_welcome IS NOT NULL AND length(trim(target_welcome)) > 0 THEN
      INSERT INTO public.messages (conversation_id, user_id, body, msg_type, metadata)
      VALUES (
        cid,
        other_user_id,
        left(trim(target_welcome), 500),
        'welcome',
        jsonb_build_object('institutionVerified', target_verified)
      );
    END IF;
  END IF;

  RETURN cid;
END $$;

CREATE OR REPLACE FUNCTION public.create_study_group_chat(
  group_title text,
  is_public_group boolean DEFAULT true
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  me uuid := auth.uid();
  cleaned text := left(trim(coalesce(group_title, '')), 100);
  cid uuid;
BEGIN
  IF me IS NULL OR char_length(cleaned) < 2 THEN
    RAISE EXCEPTION 'Valid group title is required';
  END IF;

  INSERT INTO public.conversations (kind, category, title, is_public, created_by)
  VALUES ('group', 'general', cleaned, coalesce(is_public_group, true), me)
  RETURNING id INTO cid;

  INSERT INTO public.conversation_members (conversation_id, user_id, role)
  VALUES (cid, me, 'admin')
  ON CONFLICT DO NOTHING;

  RETURN cid;
END $$;

CREATE OR REPLACE FUNCTION public.join_public_group_chat(cid uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  me uuid := auth.uid();
BEGIN
  IF me IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.conversations WHERE id = cid AND kind = 'group' AND is_public = true
  ) THEN
    RAISE EXCEPTION 'Public group not found';
  END IF;

  INSERT INTO public.conversation_members (conversation_id, user_id, role)
  VALUES (cid, me, 'member')
  ON CONFLICT DO NOTHING;
END $$;

CREATE OR REPLACE FUNCTION public.mark_conversation_read(cid uuid)
RETURNS void
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  UPDATE public.conversation_members
  SET last_read_at = now()
  WHERE conversation_id = cid
    AND user_id = auth.uid();
$$;

-- 9A. Restrict callable helpers and RPCs to authenticated chat accounts
-- (ported from PR #1). SECURITY DEFINER functions must not retain
-- PostgreSQL's default PUBLIC EXECUTE, so guests/anon cannot call them.
REVOKE ALL ON FUNCTION public.is_conversation_member(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.is_conversation_admin(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.is_verified_institution() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.start_direct_chat(uuid, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.create_study_group_chat(text, boolean) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.join_public_group_chat(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.mark_conversation_read(uuid) FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.is_conversation_member(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_conversation_admin(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_verified_institution() TO authenticated;
GRANT EXECUTE ON FUNCTION public.start_direct_chat(uuid, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.create_study_group_chat(text, boolean) TO authenticated;
GRANT EXECUTE ON FUNCTION public.join_public_group_chat(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.mark_conversation_read(uuid) TO authenticated;

-- 10. Enable Supabase Realtime publication for live chat updates
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'messages'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.messages;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'conversations'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.conversations;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'conversation_members'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.conversation_members;
  END IF;
END $$;
