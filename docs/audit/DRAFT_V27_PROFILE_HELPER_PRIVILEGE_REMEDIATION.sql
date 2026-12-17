-- =============================================================================
-- DRAFT ONLY — DO NOT APPLY TO PRODUCTION
-- V27: narrow two SECURITY DEFINER helper surfaces found in the 2026-12-16 audit.
--
-- Preconditions:
--   1. Restore a recent production backup into an isolated staging project.
--   2. Confirm the function owners and current ACLs in staging.
--   3. Confirm there are no external clients that directly call x_blocked().
--   4. Confirm discover.js suggested-user cards need only the fields returned below.
--
-- This draft does not alter table data, RLS policies, or default privileges.
-- =============================================================================

BEGIN;

-- ---------------------------------------------------------------------------
-- 1. suggested_users(): never return SETOF profiles from SECURITY DEFINER.
--    The UI uses id, username, name, field, university, avatar, and verified.
--    Return only that reviewed public-card projection.
-- ---------------------------------------------------------------------------

DROP FUNCTION IF EXISTS public.suggested_users();

CREATE FUNCTION public.suggested_users()
RETURNS TABLE (
  id uuid,
  username text,
  name text,
  field text,
  university text,
  avatar_url text,
  avatar_emoji text,
  verified boolean
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    p.id,
    p.username,
    p.name,
    p.field,
    p.university,
    p.avatar_url,
    p.avatar_emoji,
    p.verified
  FROM public.profiles AS p
  WHERE auth.uid() IS NOT NULL
    AND p.id <> auth.uid()
    AND NOT EXISTS (
      SELECT 1
      FROM public.follows AS f
      WHERE f.follower = auth.uid()
        AND f.followee = p.id
    )
    AND NOT EXISTS (
      SELECT 1
      FROM public.blocks AS b
      WHERE (b.blocker = auth.uid() AND b.blocked = p.id)
         OR (b.blocker = p.id AND b.blocked = auth.uid())
    )
  ORDER BY
    (p.field IS NOT NULL AND p.field = (
      SELECT self.field FROM public.profiles AS self WHERE self.id = auth.uid()
    )) DESC,
    (SELECT count(*) FROM public.follows AS f2 WHERE f2.followee = p.id) DESC,
    p.created_at DESC
  LIMIT 6;
$$;

REVOKE ALL ON FUNCTION public.suggested_users() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.suggested_users() TO authenticated;

-- ---------------------------------------------------------------------------
-- 2. x_blocked(uuid, uuid): used by SECURITY DEFINER trigger functions to
--    enforce repost/quote rules. It must not be a directly callable oracle
--    for arbitrary pairs of user IDs.
--
--    The owning role retains implicit privileges. Trigger callers must be
--    SECURITY DEFINER and owned by a role that can execute this helper.
--    Preflight fails closed unless both known trigger functions exist and share
--    the helper owner. Do not proceed on staging if this check fails.
-- ---------------------------------------------------------------------------

DO $preflight$
DECLARE
  helper_owner oid;
  posts_owner oid;
  comments_owner oid;
BEGIN
  SELECT p.proowner INTO helper_owner
  FROM pg_catalog.pg_proc p
  WHERE p.oid = 'public.x_blocked(uuid,uuid)'::pg_catalog.regprocedure;

  SELECT p.proowner INTO posts_owner
  FROM pg_catalog.pg_proc p
  WHERE p.oid = 'public.posts_x_before()'::pg_catalog.regprocedure;

  SELECT p.proowner INTO comments_owner
  FROM pg_catalog.pg_proc p
  WHERE p.oid = 'public.comments_parent_guard()'::pg_catalog.regprocedure;

  IF helper_owner IS NULL OR posts_owner IS NULL OR comments_owner IS NULL THEN
    RAISE EXCEPTION 'x_blocked preflight failed: helper or trigger function missing';
  END IF;

  IF helper_owner <> posts_owner OR helper_owner <> comments_owner THEN
    RAISE EXCEPTION 'x_blocked preflight failed: helper and trigger functions have different owners; inspect staging ACLs before revoking';
  END IF;
END
$preflight$;

REVOKE ALL ON FUNCTION public.x_blocked(uuid, uuid) FROM PUBLIC, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Staging verification checklist (run separately; do not treat this draft as
-- validated until each check has been completed):
--
-- A. As anon: direct SELECT/EXECUTE of suggested_users() is denied.
-- B. As authenticated: suggested_users() returns at most six rows and only
--    the eight declared fields; no admin/invitation/moderation/config fields.
-- C. As anon and authenticated: direct x_blocked(uuid,uuid) execution denied.
-- D. Inserting a valid repost/quote through the normal authenticated path still
--    runs posts_x_before() and enforces block checks correctly.
-- E. Existing discovery cards still render avatars, names, handles, fields,
--    universities, and verification badges.
-- F. PostgREST schema cache refresh and client RPC behavior are verified.
-- G. Rollback procedure is tested on the restored staging copy.
-- ---------------------------------------------------------------------------

COMMIT;
