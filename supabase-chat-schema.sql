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
  ADD COLUMN IF NOT EXISTS faculty text,
  -- Production-drift columns the live client updates directly (section 12):
  ADD COLUMN IF NOT EXISTS cover_url text,
  ADD COLUMN IF NOT EXISTS avatar_emoji text,
  ADD COLUMN IF NOT EXISTS academic_level text NOT NULL DEFAULT 'l1',
  ADD COLUMN IF NOT EXISTS hide_rank boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS mentor_open boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS mentor_topics text;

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
DROP POLICY IF EXISTS "read profiles" ON public.profiles; -- prod duplicate (section 12)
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
DROP POLICY IF EXISTS "upd own profiles" ON public.profiles; -- prod duplicate (section 12)
DROP POLICY IF EXISTS "profiles_update_own" ON public.profiles;
CREATE POLICY "profiles_update_own" ON public.profiles
  FOR UPDATE TO authenticated
  USING (id = auth.uid())
  WITH CHECK (id = auth.uid());

-- Strictly protect role and verification columns from direct client-side updates
REVOKE UPDATE ON public.profiles FROM authenticated;
GRANT UPDATE (name, bio, field, university, avatar_url, faculty,
              cover_url, avatar_emoji, academic_level, hide_rank,
              mentor_open, mentor_topics, welcome_message, quick_replies)
  ON public.profiles TO authenticated;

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
  ADD COLUMN IF NOT EXISTS last_message_preview text,
  -- Production-drift classification columns (section 12):
  ADD COLUMN IF NOT EXISTS subject text,
  ADD COLUMN IF NOT EXISTS level text,
  ADD COLUMN IF NOT EXISTS university text;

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
  ADD COLUMN IF NOT EXISTS metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  -- Production-drift file/reply/edit columns (section 12):
  ADD COLUMN IF NOT EXISTS file_path text,
  ADD COLUMN IF NOT EXISTS file_name text,
  ADD COLUMN IF NOT EXISTS file_type text,
  ADD COLUMN IF NOT EXISTS file_size integer,
  ADD COLUMN IF NOT EXISTS reply_to uuid REFERENCES public.messages(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS edited_at timestamptz,
  ADD COLUMN IF NOT EXISTS deleted_at timestamptz;

-- File-only messages carry body = NULL in production (msg_has_content
-- below still requires body, file, or a soft-delete marker).
ALTER TABLE public.messages ALTER COLUMN body DROP NOT NULL;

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
GRANT UPDATE (title, category, is_public, welcome_message,
              subject, level, university, institution_id)
  ON public.conversations TO authenticated;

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

-- ============================================================================
-- 11. Official rooms & hybrid moderation (Oran 2 first pilot)
-- Decisions encoded here:
--   * Joining an official room requires a confirmed ordinary email account;
--     guests may browse listings only and can never join (RPCs below are
--     authenticated-only, and join checks auth.users.email_confirmed_at).
--   * Hybrid moderation: local moderators are appointed by a room admin,
--     every moderation step is written to moderation_actions, and the
--     targeted member may appeal (moderation_appeals).
--   * First pilot scope: University of Oran 2, Faculty of Social Sciences,
--     Social Sciences, first year, subject "Introduction to Sociology".
-- This whole section is idempotent: running the file twice must not error
-- and must not duplicate policies, constraints, indexes or seed rooms.
-- ============================================================================

-- 11A. Room classification on conversations
ALTER TABLE public.conversations
  ADD COLUMN IF NOT EXISTS room_scope text,
  ADD COLUMN IF NOT EXISTS university_id text,
  ADD COLUMN IF NOT EXISTS faculty_id text,
  ADD COLUMN IF NOT EXISTS specialty_id text,
  ADD COLUMN IF NOT EXISTS subject_id text,
  ADD COLUMN IF NOT EXISTS study_year integer,
  ADD COLUMN IF NOT EXISTS is_official boolean NOT NULL DEFAULT false;

-- Clients cannot create official rooms or reclassify a room: there is no
-- INSERT policy on conversations (creation is RPC-only) and the column-level
-- UPDATE grant in section 7 covers only title/category/is_public/
-- welcome_message, never the classification columns above.
ALTER TABLE public.conversations DROP CONSTRAINT IF EXISTS conversations_room_scope_check;
ALTER TABLE public.conversations
  ADD CONSTRAINT conversations_room_scope_check
  CHECK (room_scope IS NULL OR room_scope IN ('university', 'faculty', 'specialty', 'year', 'subject'));

ALTER TABLE public.conversations DROP CONSTRAINT IF EXISTS conversations_study_year_check;
ALTER TABLE public.conversations
  ADD CONSTRAINT conversations_study_year_check
  CHECK (study_year IS NULL OR study_year BETWEEN 1 AND 10);

-- An official room is always a public group anchored to a university+scope.
-- This also stops a room admin from flipping an official room to private.
ALTER TABLE public.conversations DROP CONSTRAINT IF EXISTS conversations_official_room_shape_check;
ALTER TABLE public.conversations
  ADD CONSTRAINT conversations_official_room_shape_check
  CHECK (
    is_official = false
    OR (kind = 'group' AND is_public = true AND room_scope IS NOT NULL AND university_id IS NOT NULL)
  );

-- Each scope level must carry its own identifier.
ALTER TABLE public.conversations DROP CONSTRAINT IF EXISTS conversations_room_scope_shape_check;
ALTER TABLE public.conversations
  ADD CONSTRAINT conversations_room_scope_shape_check
  CHECK (
    (room_scope IS NULL OR room_scope = 'university' OR university_id IS NOT NULL)
    AND (room_scope <> 'faculty' OR faculty_id IS NOT NULL)
    AND (room_scope <> 'specialty' OR specialty_id IS NOT NULL)
    AND (room_scope <> 'year' OR (specialty_id IS NOT NULL AND study_year IS NOT NULL))
    AND (room_scope <> 'subject' OR subject_id IS NOT NULL)
  );

-- One official room per scope tuple. coalesce() makes NULL levels compare
-- equal inside the index (plain UNIQUE would treat them as distinct).
CREATE UNIQUE INDEX IF NOT EXISTS uq_conversations_official_room_scope
  ON public.conversations (
    room_scope,
    coalesce(university_id, ''),
    coalesce(faculty_id, ''),
    coalesce(specialty_id, ''),
    coalesce(subject_id, ''),
    coalesce(study_year, 0)
  )
  WHERE is_official = true;

-- Idempotent seed: the four pilot rooms only. No other subjects are invented.
-- created_by stays NULL (platform-owned rooms; no member/admin is seeded, so
-- the first admin/moderators are appointed out-of-band by the platform).
INSERT INTO public.conversations (
  kind, category, title, is_public, is_official,
  room_scope, university_id, faculty_id, specialty_id, subject_id, study_year,
  created_by
)
SELECT
  v.kind, v.category, v.title, v.is_public, v.is_official,
  v.room_scope, v.university_id, v.faculty_id, v.specialty_id, v.subject_id, v.study_year,
  NULL
FROM (
  VALUES
    ('group', 'general', 'جامعة وهران 2 — الغرفة الرسمية', true, true,
     'university', 'univ-oran-2', NULL::text, NULL::text, NULL::text, NULL::integer),
    ('group', 'general', 'كلية العلوم الاجتماعية — جامعة وهران 2', true, true,
     'faculty', 'univ-oran-2', 'faculty-social-sciences', NULL::text, NULL::text, NULL::integer),
    ('group', 'general', 'علوم اجتماعية — السنة الأولى ليسانس', true, true,
     'year', 'univ-oran-2', 'faculty-social-sciences', 'social-sciences', NULL::text, 1),
    ('group', 'general', 'المدخل إلى علم الاجتماع — سنة أولى علوم اجتماعية', true, true,
     'subject', 'univ-oran-2', 'faculty-social-sciences', 'social-sciences', 'intro-sociology', 1)
) AS v(kind, category, title, is_public, is_official,
       room_scope, university_id, faculty_id, specialty_id, subject_id, study_year)
WHERE NOT EXISTS (
  SELECT 1
  FROM public.conversations c
  WHERE c.is_official = true
    AND c.room_scope IS NOT DISTINCT FROM v.room_scope
    AND c.university_id IS NOT DISTINCT FROM v.university_id
    AND c.faculty_id IS NOT DISTINCT FROM v.faculty_id
    AND c.specialty_id IS NOT DISTINCT FROM v.specialty_id
    AND c.subject_id IS NOT DISTINCT FROM v.subject_id
    AND c.study_year IS NOT DISTINCT FROM v.study_year
);

-- 11B. Membership sanctions (mute / ban state lives on the membership row so
-- a banned user keeps a tombstone row and cannot simply re-join).
ALTER TABLE public.conversation_members
  ADD COLUMN IF NOT EXISTS muted_until timestamptz,
  ADD COLUMN IF NOT EXISTS banned_at timestamptz,
  ADD COLUMN IF NOT EXISTS ban_reason text;

ALTER TABLE public.conversation_members DROP CONSTRAINT IF EXISTS conversation_members_ban_reason_len_check;
ALTER TABLE public.conversation_members
  ADD CONSTRAINT conversation_members_ban_reason_len_check
  CHECK (ban_reason IS NULL OR char_length(ban_reason) <= 500);

-- 11C. Helpers (SECURITY DEFINER, authenticated-only; revoked in 11G)
-- Redefined from section 6 so a banned admin row keeps no admin powers.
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
      AND banned_at IS NULL
  );
$$;

CREATE OR REPLACE FUNCTION public.is_conversation_moderator(cid uuid)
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
      AND role IN ('admin', 'moderator')
      AND banned_at IS NULL
  );
$$;

-- Active member = member who is not banned. Banned members lose read access
-- to the room (messages/members) but keep their row for enforcement/appeal.
CREATE OR REPLACE FUNCTION public.is_active_conversation_member(cid uuid)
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
      AND banned_at IS NULL
  );
$$;

CREATE OR REPLACE FUNCTION public.has_confirmed_email()
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM auth.users u
    WHERE u.id = auth.uid()
      AND u.email_confirmed_at IS NOT NULL
  );
$$;

-- Posting gate: active member, not muted, and (for official rooms) the
-- account email must be confirmed even if membership predates this rule.
CREATE OR REPLACE FUNCTION public.can_post_to_conversation(cid uuid)
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.conversation_members m
    JOIN public.conversations c ON c.id = m.conversation_id
    WHERE m.conversation_id = cid
      AND m.user_id = auth.uid()
      AND m.banned_at IS NULL
      AND (m.muted_until IS NULL OR m.muted_until <= now())
      AND (c.is_official = false OR public.has_confirmed_email())
  );
$$;

-- 11D. Membership update guard, extended to the sanction columns.
-- Direct client UPDATEs stay limited to last_read_at (column grant in
-- section 7 + this trigger), so nobody can claim a role or lift their own
-- mute/ban. Moderation RPCs (SECURITY DEFINER, owned by postgres/
-- supabase_admin) set a transaction-local flag before updating; the flag
-- alone is not enough — current_user must also be the function owner, which
-- a direct PostgREST update (current_user = authenticated) can never be.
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

  -- Trusted moderation RPC path (see 11F): definer-owned function plus the
  -- transaction-local flag it sets immediately before the UPDATE.
  IF coalesce(current_setting('app.chat_moderation', true), '') = 'on'
     AND current_user IN ('postgres', 'supabase_admin') THEN
    RETURN NEW;
  END IF;

  IF NEW.role IS DISTINCT FROM OLD.role
     OR NEW.conversation_id IS DISTINCT FROM OLD.conversation_id
     OR NEW.user_id IS DISTINCT FROM OLD.user_id
     OR NEW.joined_at IS DISTINCT FROM OLD.joined_at
     OR NEW.muted_until IS DISTINCT FROM OLD.muted_until
     OR NEW.banned_at IS DISTINCT FROM OLD.banned_at
     OR NEW.ban_reason IS DISTINCT FROM OLD.ban_reason THEN
    RAISE EXCEPTION 'Unauthorized: only last_read_at may be updated by members';
  END IF;

  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS trg_guard_conversation_member_update ON public.conversation_members;
CREATE TRIGGER trg_guard_conversation_member_update
  BEFORE UPDATE ON public.conversation_members
  FOR EACH ROW
  EXECUTE FUNCTION public.guard_conversation_member_update();

-- 11E. Policy updates: banned members lose room read access; muted/banned
-- (and unconfirmed, in official rooms) members cannot post. All previous
-- senses are preserved: metadata must stay '{}', clients may send
-- text/quick_reply, and welcome/announcement remain verified-institution
-- only (section 7A).
DROP POLICY IF EXISTS "conv_select_member" ON public.conversations;
CREATE POLICY "conv_select_member" ON public.conversations
  FOR SELECT TO authenticated
  USING (public.is_active_conversation_member(id) OR (kind = 'group' AND is_public = true));

DROP POLICY IF EXISTS "cm_select_member" ON public.conversation_members;
CREATE POLICY "cm_select_member" ON public.conversation_members
  FOR SELECT TO authenticated
  USING (public.is_active_conversation_member(conversation_id) OR user_id = auth.uid());

-- Leaving must not erase a sanction: a muted/banned member cannot delete
-- their membership row and re-join clean. They may leave once it expires /
-- is lifted (ban lift goes through unban or a successful appeal decision).
DROP POLICY IF EXISTS "cm_delete_self" ON public.conversation_members;
CREATE POLICY "cm_delete_self" ON public.conversation_members
  FOR DELETE TO authenticated
  USING (
    user_id = auth.uid()
    AND banned_at IS NULL
    AND (muted_until IS NULL OR muted_until <= now())
  );

DROP POLICY IF EXISTS "msg_select_member" ON public.messages;
CREATE POLICY "msg_select_member" ON public.messages
  FOR SELECT TO authenticated
  USING (public.is_active_conversation_member(conversation_id));

DROP POLICY IF EXISTS "msg_insert_member" ON public.messages;
CREATE POLICY "msg_insert_member" ON public.messages
  FOR INSERT TO authenticated
  WITH CHECK (
    user_id = auth.uid()
    AND public.can_post_to_conversation(conversation_id)
    AND metadata = '{}'::jsonb
    AND (msg_type IN ('text', 'quick_reply') OR (
      msg_type IN ('welcome', 'announcement')
      AND public.is_verified_institution()
    ))
  );

DROP POLICY IF EXISTS "msg_delete_own" ON public.messages;
CREATE POLICY "msg_delete_own" ON public.messages
  FOR DELETE TO authenticated
  USING (user_id = auth.uid() AND public.is_active_conversation_member(conversation_id));

-- RLS alone would answer a muted/banned poster with a generic policy error;
-- this trigger raises a stable, translatable reason instead. It only
-- rejects when a membership row proves the sanction (service-role inserts
-- for non-members, e.g. institution welcome messages, are untouched), and
-- the RLS policy above remains the actual enforcement.
CREATE OR REPLACE FUNCTION public.guard_message_posting()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  m record;
  room_official boolean;
BEGIN
  SELECT cm.banned_at, cm.muted_until
  INTO m
  FROM public.conversation_members cm
  WHERE cm.conversation_id = NEW.conversation_id
    AND cm.user_id = NEW.user_id;

  IF FOUND THEN
    IF m.banned_at IS NOT NULL THEN
      RAISE EXCEPTION 'MEMBER_BANNED: you are banned from this room';
    END IF;
    IF m.muted_until IS NOT NULL AND m.muted_until > now() THEN
      RAISE EXCEPTION 'MEMBER_MUTED: you are muted in this room until %', m.muted_until;
    END IF;

    SELECT c.is_official INTO room_official
    FROM public.conversations c
    WHERE c.id = NEW.conversation_id;

    IF coalesce(room_official, false) AND NOT EXISTS (
      SELECT 1 FROM auth.users u
      WHERE u.id = NEW.user_id AND u.email_confirmed_at IS NOT NULL
    ) THEN
      RAISE EXCEPTION 'EMAIL_NOT_CONFIRMED: confirm your email before posting in official rooms';
    END IF;
  END IF;

  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS trg_guard_message_posting ON public.messages;
CREATE TRIGGER trg_guard_message_posting
  BEFORE INSERT ON public.messages
  FOR EACH ROW
  EXECUTE FUNCTION public.guard_message_posting();

-- 11F. Reports, moderation action log, appeals
CREATE TABLE IF NOT EXISTS public.chat_reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id uuid NOT NULL REFERENCES public.conversations(id) ON DELETE CASCADE,
  reporter_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  reported_user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  message_id uuid REFERENCES public.messages(id) ON DELETE SET NULL,
  reason text NOT NULL CHECK (char_length(trim(reason)) BETWEEN 3 AND 500),
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'reviewed', 'dismissed', 'actioned')),
  reviewed_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  reviewed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT chat_reports_no_self_report CHECK (reporter_id <> reported_user_id)
);

CREATE TABLE IF NOT EXISTS public.moderation_actions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id uuid NOT NULL REFERENCES public.conversations(id) ON DELETE CASCADE,
  actor_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  target_user_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  action text NOT NULL CHECK (action IN (
    'mute', 'unmute', 'ban', 'unban', 'delete_message',
    'appoint_moderator', 'remove_moderator', 'resolve_report'
  )),
  reason text CHECK (reason IS NULL OR char_length(reason) <= 500),
  -- Plain uuid, deliberately no FK: a delete_message action must keep
  -- pointing at the message it deleted after the row is gone.
  message_id uuid,
  report_id uuid REFERENCES public.chat_reports(id) ON DELETE SET NULL,
  details jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.moderation_appeals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  action_id uuid NOT NULL REFERENCES public.moderation_actions(id) ON DELETE CASCADE,
  appellant_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  body text NOT NULL CHECK (char_length(trim(body)) BETWEEN 3 AND 1000),
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'upheld', 'overturned')),
  decided_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  decided_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_chat_reports_conversation_status
  ON public.chat_reports(conversation_id, status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_chat_reports_reporter
  ON public.chat_reports(reporter_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_moderation_actions_conversation
  ON public.moderation_actions(conversation_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_moderation_actions_target
  ON public.moderation_actions(target_user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_moderation_appeals_action
  ON public.moderation_appeals(action_id, created_at DESC);
-- At most one open appeal per moderation action.
CREATE UNIQUE INDEX IF NOT EXISTS uq_moderation_appeals_one_open_per_action
  ON public.moderation_appeals(action_id)
  WHERE status = 'open';

ALTER TABLE public.chat_reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.moderation_actions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.moderation_appeals ENABLE ROW LEVEL SECURITY;

-- No direct writes beyond the narrow INSERTs below; in particular clients
-- can never INSERT/UPDATE/DELETE moderation_actions (RPCs only, 11G).
REVOKE ALL ON public.chat_reports FROM PUBLIC, anon, authenticated;
REVOKE ALL ON public.moderation_actions FROM PUBLIC, anon, authenticated;
REVOKE ALL ON public.moderation_appeals FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT ON public.chat_reports TO authenticated;
GRANT SELECT ON public.moderation_actions TO authenticated;
GRANT SELECT, INSERT ON public.moderation_appeals TO authenticated;

-- Reports: filed by an active member about another member (optionally a
-- specific message of theirs in this room); read by reporter or room staff.
DROP POLICY IF EXISTS "chat_reports_select_reporter_or_staff" ON public.chat_reports;
CREATE POLICY "chat_reports_select_reporter_or_staff" ON public.chat_reports
  FOR SELECT TO authenticated
  USING (
    reporter_id = auth.uid()
    OR public.is_conversation_moderator(conversation_id)
  );

DROP POLICY IF EXISTS "chat_reports_insert_member" ON public.chat_reports;
CREATE POLICY "chat_reports_insert_member" ON public.chat_reports
  FOR INSERT TO authenticated
  WITH CHECK (
    reporter_id = auth.uid()
    AND reporter_id <> reported_user_id
    AND status = 'open'
    AND reviewed_by IS NULL
    AND reviewed_at IS NULL
    AND public.is_active_conversation_member(conversation_id)
    AND EXISTS (
      SELECT 1 FROM public.conversation_members cm
      WHERE cm.conversation_id = chat_reports.conversation_id
        AND cm.user_id = chat_reports.reported_user_id
    )
    AND (
      message_id IS NULL
      OR EXISTS (
        SELECT 1 FROM public.messages msg
        WHERE msg.id = chat_reports.message_id
          AND msg.conversation_id = chat_reports.conversation_id
          AND msg.user_id = chat_reports.reported_user_id
      )
    )
  );

-- Action log: read by room staff or by the targeted member themself.
-- (No INSERT/UPDATE/DELETE policy exists on purpose.)
DROP POLICY IF EXISTS "moderation_actions_select_staff_or_target" ON public.moderation_actions;
CREATE POLICY "moderation_actions_select_staff_or_target" ON public.moderation_actions
  FOR SELECT TO authenticated
  USING (
    target_user_id = auth.uid()
    OR public.is_conversation_moderator(conversation_id)
  );

-- Appeals: filed by the targeted member against a punitive action; read by
-- the appellant or room staff. Deciding an appeal is a platform/staff
-- operation outside the client (no UPDATE policy on purpose).
DROP POLICY IF EXISTS "moderation_appeals_select_appellant_or_staff" ON public.moderation_appeals;
CREATE POLICY "moderation_appeals_select_appellant_or_staff" ON public.moderation_appeals
  FOR SELECT TO authenticated
  USING (
    appellant_id = auth.uid()
    OR EXISTS (
      SELECT 1 FROM public.moderation_actions a
      WHERE a.id = moderation_appeals.action_id
        AND public.is_conversation_moderator(a.conversation_id)
    )
  );

DROP POLICY IF EXISTS "moderation_appeals_insert_target" ON public.moderation_appeals;
CREATE POLICY "moderation_appeals_insert_target" ON public.moderation_appeals
  FOR INSERT TO authenticated
  WITH CHECK (
    appellant_id = auth.uid()
    AND status = 'open'
    AND decided_by IS NULL
    AND decided_at IS NULL
    AND EXISTS (
      SELECT 1 FROM public.moderation_actions a
      WHERE a.id = moderation_appeals.action_id
        AND a.target_user_id = auth.uid()
        AND a.action IN ('mute', 'ban', 'delete_message', 'remove_moderator')
    )
  );

-- 11G. Official-room & moderation RPCs.
-- Every function is SECURITY DEFINER with a pinned search_path, derives the
-- actor from auth.uid() only (never a client-supplied actor id), and is
-- revoked from PUBLIC/anon at the end of this section -- with ONE exception:
-- list_official_rooms is also granted to anon, because guests may browse
-- (read-only) but never join. Email confirmation is required to
-- join/report/moderate; appealing only requires authentication (a
-- sanctioned member must always be able to appeal).

-- DROP first: CREATE OR REPLACE cannot change an existing return type.
DROP FUNCTION IF EXISTS public.list_official_rooms();
CREATE FUNCTION public.list_official_rooms()
RETURNS TABLE (
  conversation_id uuid,
  title text,
  room_scope text,
  university_id text,
  faculty_id text,
  specialty_id text,
  subject_id text,
  study_year integer,
  member_count bigint,
  my_role text,
  is_member boolean,
  is_muted boolean,
  muted_until timestamptz,
  is_banned boolean,
  banned_at timestamptz,
  ban_action_id uuid,
  is_public boolean,
  last_at timestamptz
)
LANGUAGE plpgsql
SECURITY DEFINER
STABLE
SET search_path = public
AS $$
BEGIN
  -- Guests (anon, auth.uid() IS NULL) may browse: the LEFT JOIN below then
  -- matches no membership, so my_role is NULL and is_member/is_muted/
  -- is_banned are all false. Joining stays authenticated + confirmed-email.
  RETURN QUERY
  SELECT
    c.id,
    c.title,
    c.room_scope,
    c.university_id,
    c.faculty_id,
    c.specialty_id,
    c.subject_id,
    c.study_year,
    (SELECT count(*)
       FROM public.conversation_members cm
      WHERE cm.conversation_id = c.id
        AND cm.banned_at IS NULL),
    mine.role,
    mine.user_id IS NOT NULL,
    mine.muted_until IS NOT NULL AND mine.muted_until > now(),
    mine.muted_until,
    mine.banned_at IS NOT NULL,
    mine.banned_at,
    -- Latest ban action against me in this room, so the client can offer
    -- an appeal (submit_appeal) without a separate lookup.
    (SELECT a.id
       FROM public.moderation_actions a
      WHERE a.conversation_id = c.id
        AND a.target_user_id = auth.uid()
        AND a.action = 'ban'
      ORDER BY a.created_at DESC
      LIMIT 1),
    c.is_public,
    c.last_at
  FROM public.conversations c
  LEFT JOIN public.conversation_members mine
    ON mine.conversation_id = c.id
   AND mine.user_id = auth.uid()
  WHERE c.is_official = true
    AND c.kind = 'group'
  ORDER BY
    CASE c.room_scope
      WHEN 'university' THEN 1
      WHEN 'faculty' THEN 2
      WHEN 'specialty' THEN 3
      WHEN 'year' THEN 4
      WHEN 'subject' THEN 5
      ELSE 6
    END,
    c.title;
END $$;

CREATE OR REPLACE FUNCTION public.join_official_room(p_conversation_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  me uuid := auth.uid();
  existing record;
BEGIN
  IF me IS NULL THEN
    RAISE EXCEPTION 'AUTH_REQUIRED: guests may browse but cannot join official rooms';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.conversations c
    WHERE c.id = p_conversation_id
      AND c.is_official = true
      AND c.kind = 'group'
      AND c.is_public = true
  ) THEN
    RAISE EXCEPTION 'OFFICIAL_ROOM_NOT_FOUND: official room not found';
  END IF;

  SELECT cm.role, cm.banned_at INTO existing
  FROM public.conversation_members cm
  WHERE cm.conversation_id = p_conversation_id
    AND cm.user_id = me;

  IF FOUND THEN
    IF existing.banned_at IS NOT NULL THEN
      RAISE EXCEPTION 'MEMBER_BANNED: you are banned from this room';
    END IF;
    RETURN; -- idempotent for current members; role is never changed here
  END IF;

  IF NOT public.has_confirmed_email() THEN
    RAISE EXCEPTION 'EMAIL_NOT_CONFIRMED: confirm your email before joining official rooms';
  END IF;

  -- Always plain 'member': joining can never grant moderator/admin.
  INSERT INTO public.conversation_members (conversation_id, user_id, role)
  VALUES (p_conversation_id, me, 'member')
  ON CONFLICT (conversation_id, user_id) DO NOTHING;
END $$;

-- join_public_group_chat (section 9) redefined: official rooms reached
-- through the generic public-group path get exactly the same gates
-- (confirmed email, banned rejected); other public groups keep their
-- previous behaviour except that a banned member is now rejected too.
CREATE OR REPLACE FUNCTION public.join_public_group_chat(cid uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  me uuid := auth.uid();
  room record;
  existing record;
BEGIN
  IF me IS NULL THEN
    RAISE EXCEPTION 'AUTH_REQUIRED: authentication required';
  END IF;

  SELECT c.is_official INTO room
  FROM public.conversations c
  WHERE c.id = cid AND c.kind = 'group' AND c.is_public = true;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Public group not found';
  END IF;

  SELECT cm.banned_at INTO existing
  FROM public.conversation_members cm
  WHERE cm.conversation_id = cid
    AND cm.user_id = me;

  IF FOUND THEN
    IF existing.banned_at IS NOT NULL THEN
      RAISE EXCEPTION 'MEMBER_BANNED: you are banned from this room';
    END IF;
    RETURN;
  END IF;

  IF room.is_official AND NOT public.has_confirmed_email() THEN
    RAISE EXCEPTION 'EMAIL_NOT_CONFIRMED: confirm your email before joining official rooms';
  END IF;

  INSERT INTO public.conversation_members (conversation_id, user_id, role)
  VALUES (cid, me, 'member')
  ON CONFLICT (conversation_id, user_id) DO NOTHING;
END $$;

CREATE OR REPLACE FUNCTION public.report_message(p_message_id uuid, p_reason text)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  me uuid := auth.uid();
  msg record;
  cleaned text := trim(coalesce(p_reason, ''));
  existing_id uuid;
  new_id uuid;
BEGIN
  IF me IS NULL THEN
    RAISE EXCEPTION 'AUTH_REQUIRED: sign in to report';
  END IF;
  IF NOT public.has_confirmed_email() THEN
    RAISE EXCEPTION 'EMAIL_NOT_CONFIRMED: confirm your email before reporting';
  END IF;
  IF char_length(cleaned) < 3 OR char_length(cleaned) > 500 THEN
    RAISE EXCEPTION 'REASON_REQUIRED: a report reason (3-500 characters) is required';
  END IF;

  SELECT m.conversation_id, m.user_id INTO msg
  FROM public.messages m
  WHERE m.id = p_message_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'MESSAGE_NOT_FOUND: message not found';
  END IF;
  IF msg.user_id = me THEN
    RAISE EXCEPTION 'SELF_REPORT: you cannot report your own message';
  END IF;
  IF NOT public.is_active_conversation_member(msg.conversation_id) THEN
    RAISE EXCEPTION 'NOT_A_MEMBER: only room members can report';
  END IF;

  -- Idempotent while a previous report on this message is still open.
  SELECT r.id INTO existing_id
  FROM public.chat_reports r
  WHERE r.reporter_id = me
    AND r.message_id = p_message_id
    AND r.status = 'open'
  LIMIT 1;
  IF existing_id IS NOT NULL THEN
    RETURN existing_id;
  END IF;

  INSERT INTO public.chat_reports (
    conversation_id, reporter_id, reported_user_id, message_id, reason
  )
  VALUES (msg.conversation_id, me, msg.user_id, p_message_id, cleaned)
  RETURNING id INTO new_id;

  RETURN new_id;
END $$;

CREATE OR REPLACE FUNCTION public.report_member(
  p_conversation_id uuid,
  p_target_user_id uuid,
  p_reason text
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  me uuid := auth.uid();
  cleaned text := trim(coalesce(p_reason, ''));
  existing_id uuid;
  new_id uuid;
BEGIN
  IF me IS NULL THEN
    RAISE EXCEPTION 'AUTH_REQUIRED: sign in to report';
  END IF;
  IF NOT public.has_confirmed_email() THEN
    RAISE EXCEPTION 'EMAIL_NOT_CONFIRMED: confirm your email before reporting';
  END IF;
  IF char_length(cleaned) < 3 OR char_length(cleaned) > 500 THEN
    RAISE EXCEPTION 'REASON_REQUIRED: a report reason (3-500 characters) is required';
  END IF;
  IF p_target_user_id IS NULL OR p_target_user_id = me THEN
    RAISE EXCEPTION 'SELF_REPORT: you cannot report yourself';
  END IF;
  IF NOT public.is_active_conversation_member(p_conversation_id) THEN
    RAISE EXCEPTION 'NOT_A_MEMBER: only room members can report';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.conversation_members cm
    WHERE cm.conversation_id = p_conversation_id
      AND cm.user_id = p_target_user_id
  ) THEN
    RAISE EXCEPTION 'TARGET_NOT_MEMBER: reported user is not a member of this room';
  END IF;

  SELECT r.id INTO existing_id
  FROM public.chat_reports r
  WHERE r.reporter_id = me
    AND r.conversation_id = p_conversation_id
    AND r.reported_user_id = p_target_user_id
    AND r.message_id IS NULL
    AND r.status = 'open'
  LIMIT 1;
  IF existing_id IS NOT NULL THEN
    RETURN existing_id;
  END IF;

  INSERT INTO public.chat_reports (
    conversation_id, reporter_id, reported_user_id, message_id, reason
  )
  VALUES (p_conversation_id, me, p_target_user_id, NULL, cleaned)
  RETURNING id INTO new_id;

  RETURN new_id;
END $$;

-- Shared shape of the moderation RPCs below: actor must be a confirmed,
-- non-banned admin/moderator of the room; the target must be a member,
-- never an admin and never the actor themself; the membership UPDATE runs
-- under the transaction-local flag the guard trigger trusts (11D); and
-- every step is appended to moderation_actions in the same transaction.

CREATE OR REPLACE FUNCTION public.moderate_mute(
  p_conversation_id uuid,
  p_target_user_id uuid,
  p_minutes integer,
  p_reason text
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  me uuid := auth.uid();
  target record;
  cleaned text := trim(coalesce(p_reason, ''));
  new_muted_until timestamptz;
  action_id uuid;
BEGIN
  IF me IS NULL THEN
    RAISE EXCEPTION 'AUTH_REQUIRED: sign in to moderate';
  END IF;
  IF NOT public.has_confirmed_email() THEN
    RAISE EXCEPTION 'EMAIL_NOT_CONFIRMED: confirm your email before moderating';
  END IF;
  IF NOT public.is_conversation_moderator(p_conversation_id) THEN
    RAISE EXCEPTION 'MODERATOR_REQUIRED: only room moderators or admins can do this';
  END IF;
  IF p_target_user_id IS NULL OR p_target_user_id = me THEN
    RAISE EXCEPTION 'SELF_MODERATION: you cannot moderate yourself';
  END IF;
  IF p_minutes IS NULL OR p_minutes < 1 OR p_minutes > 43200 THEN
    RAISE EXCEPTION 'INVALID_DURATION: mute duration must be 1 minute to 30 days';
  END IF;
  IF char_length(cleaned) < 3 OR char_length(cleaned) > 500 THEN
    RAISE EXCEPTION 'REASON_REQUIRED: a moderation reason (3-500 characters) is required';
  END IF;

  SELECT cm.role, cm.banned_at INTO target
  FROM public.conversation_members cm
  WHERE cm.conversation_id = p_conversation_id
    AND cm.user_id = p_target_user_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'TARGET_NOT_MEMBER: target is not a member of this room';
  END IF;
  IF target.role = 'admin' THEN
    RAISE EXCEPTION 'TARGET_IS_ADMIN: admins cannot be moderated';
  END IF;
  IF target.banned_at IS NOT NULL THEN
    RAISE EXCEPTION 'MEMBER_BANNED: target is already banned from this room';
  END IF;

  new_muted_until := now() + make_interval(mins => p_minutes);

  PERFORM set_config('app.chat_moderation', 'on', true);
  UPDATE public.conversation_members
  SET muted_until = new_muted_until
  WHERE conversation_id = p_conversation_id
    AND user_id = p_target_user_id;

  INSERT INTO public.moderation_actions (
    conversation_id, actor_id, target_user_id, action, reason, details
  )
  VALUES (
    p_conversation_id, me, p_target_user_id, 'mute', cleaned,
    jsonb_build_object('minutes', p_minutes, 'muted_until', new_muted_until)
  )
  RETURNING id INTO action_id;

  RETURN action_id;
END $$;

CREATE OR REPLACE FUNCTION public.moderate_unmute(
  p_conversation_id uuid,
  p_target_user_id uuid,
  p_reason text DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  me uuid := auth.uid();
  target record;
  cleaned text := nullif(trim(coalesce(p_reason, '')), '');
  action_id uuid;
BEGIN
  IF me IS NULL THEN
    RAISE EXCEPTION 'AUTH_REQUIRED: sign in to moderate';
  END IF;
  IF NOT public.has_confirmed_email() THEN
    RAISE EXCEPTION 'EMAIL_NOT_CONFIRMED: confirm your email before moderating';
  END IF;
  IF NOT public.is_conversation_moderator(p_conversation_id) THEN
    RAISE EXCEPTION 'MODERATOR_REQUIRED: only room moderators or admins can do this';
  END IF;
  IF p_target_user_id IS NULL OR p_target_user_id = me THEN
    RAISE EXCEPTION 'SELF_MODERATION: you cannot moderate yourself';
  END IF;
  IF cleaned IS NOT NULL AND char_length(cleaned) > 500 THEN
    RAISE EXCEPTION 'REASON_REQUIRED: moderation reason must be at most 500 characters';
  END IF;

  SELECT cm.role, cm.muted_until INTO target
  FROM public.conversation_members cm
  WHERE cm.conversation_id = p_conversation_id
    AND cm.user_id = p_target_user_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'TARGET_NOT_MEMBER: target is not a member of this room';
  END IF;
  IF target.role = 'admin' THEN
    RAISE EXCEPTION 'TARGET_IS_ADMIN: admins cannot be moderated';
  END IF;
  IF target.muted_until IS NULL OR target.muted_until <= now() THEN
    RAISE EXCEPTION 'NOT_MUTED: target is not muted';
  END IF;

  PERFORM set_config('app.chat_moderation', 'on', true);
  UPDATE public.conversation_members
  SET muted_until = NULL
  WHERE conversation_id = p_conversation_id
    AND user_id = p_target_user_id;

  INSERT INTO public.moderation_actions (
    conversation_id, actor_id, target_user_id, action, reason
  )
  VALUES (p_conversation_id, me, p_target_user_id, 'unmute', cleaned)
  RETURNING id INTO action_id;

  RETURN action_id;
END $$;

CREATE OR REPLACE FUNCTION public.moderate_ban(
  p_conversation_id uuid,
  p_target_user_id uuid,
  p_reason text
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  me uuid := auth.uid();
  target record;
  cleaned text := trim(coalesce(p_reason, ''));
  action_id uuid;
BEGIN
  IF me IS NULL THEN
    RAISE EXCEPTION 'AUTH_REQUIRED: sign in to moderate';
  END IF;
  IF NOT public.has_confirmed_email() THEN
    RAISE EXCEPTION 'EMAIL_NOT_CONFIRMED: confirm your email before moderating';
  END IF;
  IF NOT public.is_conversation_moderator(p_conversation_id) THEN
    RAISE EXCEPTION 'MODERATOR_REQUIRED: only room moderators or admins can do this';
  END IF;
  IF p_target_user_id IS NULL OR p_target_user_id = me THEN
    RAISE EXCEPTION 'SELF_MODERATION: you cannot moderate yourself';
  END IF;
  IF char_length(cleaned) < 3 OR char_length(cleaned) > 500 THEN
    RAISE EXCEPTION 'REASON_REQUIRED: a moderation reason (3-500 characters) is required';
  END IF;

  SELECT cm.role, cm.banned_at INTO target
  FROM public.conversation_members cm
  WHERE cm.conversation_id = p_conversation_id
    AND cm.user_id = p_target_user_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'TARGET_NOT_MEMBER: target is not a member of this room';
  END IF;
  IF target.role = 'admin' THEN
    RAISE EXCEPTION 'TARGET_IS_ADMIN: admins cannot be moderated';
  END IF;
  IF target.banned_at IS NOT NULL THEN
    RAISE EXCEPTION 'MEMBER_BANNED: target is already banned from this room';
  END IF;

  PERFORM set_config('app.chat_moderation', 'on', true);
  UPDATE public.conversation_members
  SET banned_at = now(),
      ban_reason = cleaned,
      muted_until = NULL
  WHERE conversation_id = p_conversation_id
    AND user_id = p_target_user_id;

  INSERT INTO public.moderation_actions (
    conversation_id, actor_id, target_user_id, action, reason
  )
  VALUES (p_conversation_id, me, p_target_user_id, 'ban', cleaned)
  RETURNING id INTO action_id;

  RETURN action_id;
END $$;

CREATE OR REPLACE FUNCTION public.moderate_unban(
  p_conversation_id uuid,
  p_target_user_id uuid,
  p_reason text DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  me uuid := auth.uid();
  target record;
  cleaned text := nullif(trim(coalesce(p_reason, '')), '');
  action_id uuid;
BEGIN
  IF me IS NULL THEN
    RAISE EXCEPTION 'AUTH_REQUIRED: sign in to moderate';
  END IF;
  IF NOT public.has_confirmed_email() THEN
    RAISE EXCEPTION 'EMAIL_NOT_CONFIRMED: confirm your email before moderating';
  END IF;
  IF NOT public.is_conversation_moderator(p_conversation_id) THEN
    RAISE EXCEPTION 'MODERATOR_REQUIRED: only room moderators or admins can do this';
  END IF;
  IF p_target_user_id IS NULL OR p_target_user_id = me THEN
    RAISE EXCEPTION 'SELF_MODERATION: you cannot moderate yourself';
  END IF;
  IF cleaned IS NOT NULL AND char_length(cleaned) > 500 THEN
    RAISE EXCEPTION 'REASON_REQUIRED: moderation reason must be at most 500 characters';
  END IF;

  SELECT cm.role, cm.banned_at INTO target
  FROM public.conversation_members cm
  WHERE cm.conversation_id = p_conversation_id
    AND cm.user_id = p_target_user_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'TARGET_NOT_MEMBER: target is not a member of this room';
  END IF;
  IF target.role = 'admin' THEN
    RAISE EXCEPTION 'TARGET_IS_ADMIN: admins cannot be moderated';
  END IF;
  IF target.banned_at IS NULL THEN
    RAISE EXCEPTION 'NOT_BANNED: target is not banned';
  END IF;

  PERFORM set_config('app.chat_moderation', 'on', true);
  UPDATE public.conversation_members
  SET banned_at = NULL,
      ban_reason = NULL
  WHERE conversation_id = p_conversation_id
    AND user_id = p_target_user_id;

  INSERT INTO public.moderation_actions (
    conversation_id, actor_id, target_user_id, action, reason
  )
  VALUES (p_conversation_id, me, p_target_user_id, 'unban', cleaned)
  RETURNING id INTO action_id;

  RETURN action_id;
END $$;

CREATE OR REPLACE FUNCTION public.moderate_delete_message(
  p_message_id uuid,
  p_reason text
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  me uuid := auth.uid();
  msg record;
  author_role text;
  cleaned text := trim(coalesce(p_reason, ''));
  action_id uuid;
BEGIN
  IF me IS NULL THEN
    RAISE EXCEPTION 'AUTH_REQUIRED: sign in to moderate';
  END IF;
  IF NOT public.has_confirmed_email() THEN
    RAISE EXCEPTION 'EMAIL_NOT_CONFIRMED: confirm your email before moderating';
  END IF;
  IF char_length(cleaned) < 3 OR char_length(cleaned) > 500 THEN
    RAISE EXCEPTION 'REASON_REQUIRED: a moderation reason (3-500 characters) is required';
  END IF;

  SELECT m.conversation_id, m.user_id INTO msg
  FROM public.messages m
  WHERE m.id = p_message_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'MESSAGE_NOT_FOUND: message not found';
  END IF;

  IF NOT public.is_conversation_moderator(msg.conversation_id) THEN
    RAISE EXCEPTION 'MODERATOR_REQUIRED: only room moderators or admins can do this';
  END IF;

  SELECT cm.role INTO author_role
  FROM public.conversation_members cm
  WHERE cm.conversation_id = msg.conversation_id
    AND cm.user_id = msg.user_id;
  IF author_role = 'admin' AND msg.user_id <> me THEN
    RAISE EXCEPTION 'TARGET_IS_ADMIN: admins cannot be moderated';
  END IF;

  -- Log first (message_id is a plain uuid in the log), then delete for real.
  INSERT INTO public.moderation_actions (
    conversation_id, actor_id, target_user_id, action, reason, message_id
  )
  VALUES (msg.conversation_id, me, msg.user_id, 'delete_message', cleaned, p_message_id)
  RETURNING id INTO action_id;

  DELETE FROM public.messages WHERE id = p_message_id;

  RETURN action_id;
END $$;

CREATE OR REPLACE FUNCTION public.appoint_moderator(
  p_conversation_id uuid,
  p_target_user_id uuid,
  p_reason text DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  me uuid := auth.uid();
  target record;
  cleaned text := nullif(trim(coalesce(p_reason, '')), '');
  action_id uuid;
BEGIN
  IF me IS NULL THEN
    RAISE EXCEPTION 'AUTH_REQUIRED: sign in to moderate';
  END IF;
  IF NOT public.has_confirmed_email() THEN
    RAISE EXCEPTION 'EMAIL_NOT_CONFIRMED: confirm your email before moderating';
  END IF;
  IF NOT public.is_conversation_admin(p_conversation_id) THEN
    RAISE EXCEPTION 'ADMIN_REQUIRED: only a room admin can appoint moderators';
  END IF;
  IF p_target_user_id IS NULL OR p_target_user_id = me THEN
    RAISE EXCEPTION 'SELF_MODERATION: you cannot change your own role';
  END IF;
  IF cleaned IS NOT NULL AND char_length(cleaned) > 500 THEN
    RAISE EXCEPTION 'REASON_REQUIRED: moderation reason must be at most 500 characters';
  END IF;

  SELECT cm.role, cm.banned_at INTO target
  FROM public.conversation_members cm
  WHERE cm.conversation_id = p_conversation_id
    AND cm.user_id = p_target_user_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'TARGET_NOT_MEMBER: target is not a member of this room';
  END IF;
  IF target.role = 'admin' THEN
    RAISE EXCEPTION 'TARGET_IS_ADMIN: target is already an admin';
  END IF;
  IF target.role = 'moderator' THEN
    RAISE EXCEPTION 'ALREADY_MODERATOR: target is already a moderator';
  END IF;
  IF target.banned_at IS NOT NULL THEN
    RAISE EXCEPTION 'MEMBER_BANNED: a banned member cannot be appointed moderator';
  END IF;

  PERFORM set_config('app.chat_moderation', 'on', true);
  UPDATE public.conversation_members
  SET role = 'moderator'
  WHERE conversation_id = p_conversation_id
    AND user_id = p_target_user_id;

  INSERT INTO public.moderation_actions (
    conversation_id, actor_id, target_user_id, action, reason
  )
  VALUES (p_conversation_id, me, p_target_user_id, 'appoint_moderator', cleaned)
  RETURNING id INTO action_id;

  RETURN action_id;
END $$;

CREATE OR REPLACE FUNCTION public.remove_moderator(
  p_conversation_id uuid,
  p_target_user_id uuid,
  p_reason text DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  me uuid := auth.uid();
  target record;
  cleaned text := nullif(trim(coalesce(p_reason, '')), '');
  action_id uuid;
BEGIN
  IF me IS NULL THEN
    RAISE EXCEPTION 'AUTH_REQUIRED: sign in to moderate';
  END IF;
  IF NOT public.has_confirmed_email() THEN
    RAISE EXCEPTION 'EMAIL_NOT_CONFIRMED: confirm your email before moderating';
  END IF;
  IF NOT public.is_conversation_admin(p_conversation_id) THEN
    RAISE EXCEPTION 'ADMIN_REQUIRED: only a room admin can remove moderators';
  END IF;
  IF p_target_user_id IS NULL OR p_target_user_id = me THEN
    RAISE EXCEPTION 'SELF_MODERATION: you cannot change your own role';
  END IF;
  IF cleaned IS NOT NULL AND char_length(cleaned) > 500 THEN
    RAISE EXCEPTION 'REASON_REQUIRED: moderation reason must be at most 500 characters';
  END IF;

  SELECT cm.role INTO target
  FROM public.conversation_members cm
  WHERE cm.conversation_id = p_conversation_id
    AND cm.user_id = p_target_user_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'TARGET_NOT_MEMBER: target is not a member of this room';
  END IF;
  IF target.role = 'admin' THEN
    RAISE EXCEPTION 'TARGET_IS_ADMIN: admins cannot be moderated';
  END IF;
  IF target.role <> 'moderator' THEN
    RAISE EXCEPTION 'NOT_MODERATOR: target is not a moderator';
  END IF;

  PERFORM set_config('app.chat_moderation', 'on', true);
  UPDATE public.conversation_members
  SET role = 'member'
  WHERE conversation_id = p_conversation_id
    AND user_id = p_target_user_id;

  INSERT INTO public.moderation_actions (
    conversation_id, actor_id, target_user_id, action, reason
  )
  VALUES (p_conversation_id, me, p_target_user_id, 'remove_moderator', cleaned)
  RETURNING id INTO action_id;

  RETURN action_id;
END $$;

CREATE OR REPLACE FUNCTION public.resolve_report(
  p_report_id uuid,
  p_status text,
  p_reason text DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  me uuid := auth.uid();
  report record;
  cleaned text := nullif(trim(coalesce(p_reason, '')), '');
  action_id uuid;
BEGIN
  IF me IS NULL THEN
    RAISE EXCEPTION 'AUTH_REQUIRED: sign in to moderate';
  END IF;
  IF NOT public.has_confirmed_email() THEN
    RAISE EXCEPTION 'EMAIL_NOT_CONFIRMED: confirm your email before moderating';
  END IF;
  IF p_status IS NULL OR p_status NOT IN ('reviewed', 'dismissed', 'actioned') THEN
    RAISE EXCEPTION 'INVALID_STATUS: status must be reviewed, dismissed or actioned';
  END IF;
  IF cleaned IS NOT NULL AND char_length(cleaned) > 500 THEN
    RAISE EXCEPTION 'REASON_REQUIRED: moderation reason must be at most 500 characters';
  END IF;

  SELECT r.conversation_id, r.reported_user_id, r.message_id, r.status INTO report
  FROM public.chat_reports r
  WHERE r.id = p_report_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'REPORT_NOT_FOUND: report not found';
  END IF;

  IF NOT public.is_conversation_moderator(report.conversation_id) THEN
    RAISE EXCEPTION 'MODERATOR_REQUIRED: only room moderators or admins can do this';
  END IF;

  UPDATE public.chat_reports
  SET status = p_status,
      reviewed_by = me,
      reviewed_at = now()
  WHERE id = p_report_id;

  INSERT INTO public.moderation_actions (
    conversation_id, actor_id, target_user_id, action, reason, message_id, report_id, details
  )
  VALUES (
    report.conversation_id, me, report.reported_user_id, 'resolve_report',
    cleaned, report.message_id, p_report_id,
    jsonb_build_object('status', p_status, 'previous_status', report.status)
  )
  RETURNING id INTO action_id;

  RETURN action_id;
END $$;

-- Appeal: targeted member only, punitive actions only, one open appeal per
-- action (also enforced by the partial unique index). Email confirmation is
-- deliberately NOT required here so a sanctioned member can always appeal.
CREATE OR REPLACE FUNCTION public.submit_appeal(p_action_id uuid, p_body text)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  me uuid := auth.uid();
  act record;
  cleaned text := trim(coalesce(p_body, ''));
  new_id uuid;
BEGIN
  IF me IS NULL THEN
    RAISE EXCEPTION 'AUTH_REQUIRED: sign in to appeal';
  END IF;
  IF char_length(cleaned) < 3 OR char_length(cleaned) > 1000 THEN
    RAISE EXCEPTION 'APPEAL_BODY_REQUIRED: an appeal text (3-1000 characters) is required';
  END IF;

  SELECT a.target_user_id, a.action INTO act
  FROM public.moderation_actions a
  WHERE a.id = p_action_id;
  IF NOT FOUND OR act.target_user_id IS DISTINCT FROM me THEN
    RAISE EXCEPTION 'APPEAL_NOT_ALLOWED: only the targeted member can appeal this action';
  END IF;
  IF act.action NOT IN ('mute', 'ban', 'delete_message', 'remove_moderator') THEN
    RAISE EXCEPTION 'APPEAL_NOT_ALLOWED: this action cannot be appealed';
  END IF;
  IF EXISTS (
    SELECT 1 FROM public.moderation_appeals ap
    WHERE ap.action_id = p_action_id
      AND ap.status = 'open'
  ) THEN
    RAISE EXCEPTION 'APPEAL_ALREADY_OPEN: an open appeal already exists for this action';
  END IF;

  INSERT INTO public.moderation_appeals (action_id, appellant_id, body)
  VALUES (p_action_id, me, cleaned)
  RETURNING id INTO new_id;

  RETURN new_id;
END $$;

-- 11H. Lock down execution: authenticated only, never PUBLIC/anon (guests),
-- except list_official_rooms, which anon may execute to browse read-only.
REVOKE ALL ON FUNCTION public.is_conversation_moderator(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.is_active_conversation_member(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.has_confirmed_email() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.can_post_to_conversation(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.list_official_rooms() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.join_official_room(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.join_public_group_chat(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.report_message(uuid, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.report_member(uuid, uuid, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.moderate_mute(uuid, uuid, integer, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.moderate_unmute(uuid, uuid, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.moderate_ban(uuid, uuid, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.moderate_unban(uuid, uuid, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.moderate_delete_message(uuid, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.appoint_moderator(uuid, uuid, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.remove_moderator(uuid, uuid, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.resolve_report(uuid, text, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.submit_appeal(uuid, text) FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.is_conversation_moderator(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_active_conversation_member(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.has_confirmed_email() TO authenticated;
GRANT EXECUTE ON FUNCTION public.can_post_to_conversation(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.list_official_rooms() TO authenticated, anon; -- sole anon exception: guest browsing
GRANT EXECUTE ON FUNCTION public.join_official_room(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.join_public_group_chat(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.report_message(uuid, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.report_member(uuid, uuid, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.moderate_mute(uuid, uuid, integer, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.moderate_unmute(uuid, uuid, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.moderate_ban(uuid, uuid, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.moderate_unban(uuid, uuid, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.moderate_delete_message(uuid, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.appoint_moderator(uuid, uuid, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.remove_moderator(uuid, uuid, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.resolve_report(uuid, text, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.submit_appeal(uuid, text) TO authenticated;


-- ============================================================================
-- 12. Production-drift compatibility (inventory 2026-12-22, backup-verified)
-- Production evolved live beyond this file: extra profile/conversation
-- columns the client updates, file/reply/edit message columns, and
-- duplicate profiles policies. This section makes applying the schema
-- there non-breaking without widening privilege columns.
-- ============================================================================

-- 12A. Duplicate profiles policies from production, dropped explicitly
-- (also dropped beside their replacements in section 1; repeated here so
-- the intent survives section reordering). profiles_select_all /
-- profiles_update_own remain the single SELECT/UPDATE policies.
DROP POLICY IF EXISTS "read profiles" ON public.profiles;
DROP POLICY IF EXISTS "upd own profiles" ON public.profiles;
DROP POLICY IF EXISTS "profiles are public" ON public.profiles;
DROP POLICY IF EXISTS "update own profile" ON public.profiles;

-- 12B. Message content constraints matching production: a message must
-- carry text, a file, or be a soft-deleted marker; file paths stay inside
-- their conversation folder (storage bucket "chat", path "<conv>/<file>").
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'msg_has_content') THEN
    ALTER TABLE public.messages
      ADD CONSTRAINT msg_has_content
      CHECK (body IS NOT NULL OR file_path IS NOT NULL OR deleted_at IS NOT NULL);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'msg_file_in_conv') THEN
    ALTER TABLE public.messages
      ADD CONSTRAINT msg_file_in_conv
      CHECK (file_path IS NULL OR file_path LIKE conversation_id::text || '/%');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'messages_file_name_check') THEN
    ALTER TABLE public.messages
      ADD CONSTRAINT messages_file_name_check
      CHECK (file_name IS NULL OR char_length(file_name) <= 100);
  END IF;
END $$;

-- 12C. Reply target must live in the same conversation. Production's
-- guard referenced the legacy conv_id column (renamed to
-- conversation_id), which broke reply inserts; this replaces it.
CREATE OR REPLACE FUNCTION public.messages_reply_guard()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.reply_to IS NOT NULL THEN
    IF NEW.reply_to = NEW.id OR NOT EXISTS (
      SELECT 1 FROM public.messages m
      WHERE m.id = NEW.reply_to AND m.conversation_id = NEW.conversation_id
    ) THEN
      RAISE EXCEPTION 'reply target must be a message in the same conversation';
    END IF;
  END IF;
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS messages_reply_guard ON public.messages;
CREATE TRIGGER messages_reply_guard
  BEFORE INSERT ON public.messages
  FOR EACH ROW
  EXECUTE FUNCTION public.messages_reply_guard();

-- 12D. Edit (15-minute window) and soft-delete RPCs the live client
-- calls (chat.js edit_message/delete_message), owner-only via auth.uid().
CREATE OR REPLACE FUNCTION public.edit_message(mid uuid, new_body text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'not authenticated'; END IF;
  new_body := btrim(coalesce(new_body, ''));
  IF char_length(new_body) < 1 OR char_length(new_body) > 2000 THEN
    RAISE EXCEPTION 'invalid length';
  END IF;
  UPDATE public.messages SET body = new_body, edited_at = now()
   WHERE id = mid AND user_id = auth.uid() AND deleted_at IS NULL
     AND created_at > now() - interval '15 minutes';
  IF NOT FOUND THEN
    RAISE EXCEPTION 'cannot edit: not yours, deleted, or older than 15 minutes';
  END IF;
END $$;

CREATE OR REPLACE FUNCTION public.delete_message(mid uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'not authenticated'; END IF;
  UPDATE public.messages
     SET body = NULL, file_path = NULL, file_name = NULL,
         file_type = NULL, file_size = NULL, deleted_at = now()
   WHERE id = mid AND user_id = auth.uid() AND deleted_at IS NULL;
  IF NOT FOUND THEN RAISE EXCEPTION 'message not found or not yours'; END IF;
END $$;

REVOKE ALL ON FUNCTION public.edit_message(uuid, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.delete_message(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.edit_message(uuid, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.delete_message(uuid) TO authenticated;

-- 12E. Insert policy reaffirmed for the file path: a member may insert a
-- text/quick_reply row carrying file_path/file_name/file_type/file_size
-- and reply_to (body may be NULL for file-only), metadata stays '{}',
-- welcome/announcement stay verified-institution only, and muted/banned
-- or unconfirmed-in-official members still cannot post (can_post...).
DROP POLICY IF EXISTS "msg_insert_member" ON public.messages;
CREATE POLICY "msg_insert_member" ON public.messages
  FOR INSERT TO authenticated
  WITH CHECK (
    user_id = auth.uid()
    AND public.can_post_to_conversation(conversation_id)
    AND metadata = '{}'::jsonb
    AND (msg_type IN ('text', 'quick_reply') OR (
      msg_type IN ('welcome', 'announcement')
      AND public.is_verified_institution()
    ))
  );
