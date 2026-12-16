-- =============================================================================
-- DRAFT ONLY — DO NOT APPLY TO PRODUCTION
-- V27: remove broad anon defaults for future public-schema objects.
--
-- Live catalog review (2026-12-15) found default ACL entries for both
-- supabase_admin and postgres that grant anon broad table, sequence, and
-- function privileges in schema public.
--
-- This draft affects FUTURE objects created by these owners only. It does not
-- revoke privileges from existing tables, sequences, or functions. Existing
-- public resources require an explicit allowlist review before any revocation.
-- =============================================================================

-- Preflight: capture current defaults before changing anything.
SELECT
  owner.rolname AS object_owner,
  n.nspname AS schema_name,
  d.defaclobjtype AS object_type,
  d.defaclacl AS default_acl
FROM pg_default_acl AS d
JOIN pg_roles AS owner ON owner.oid = d.defaclrole
JOIN pg_namespace AS n ON n.oid = d.defaclnamespace
WHERE n.nspname = 'public'
  AND owner.rolname IN ('supabase_admin', 'postgres')
ORDER BY owner.rolname, d.defaclobjtype;

-- ---------------------------------------------------------------------------
-- Future tables and views created by supabase_admin
-- ---------------------------------------------------------------------------
ALTER DEFAULT PRIVILEGES FOR ROLE supabase_admin IN SCHEMA public
  REVOKE ALL PRIVILEGES ON TABLES FROM anon;
ALTER DEFAULT PRIVILEGES FOR ROLE supabase_admin IN SCHEMA public
  REVOKE ALL PRIVILEGES ON SEQUENCES FROM anon;
ALTER DEFAULT PRIVILEGES FOR ROLE supabase_admin IN SCHEMA public
  REVOKE EXECUTE ON FUNCTIONS FROM anon;

-- ---------------------------------------------------------------------------
-- Future tables and views created by postgres
-- ---------------------------------------------------------------------------
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public
  REVOKE ALL PRIVILEGES ON TABLES FROM anon;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public
  REVOKE ALL PRIVILEGES ON SEQUENCES FROM anon;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public
  REVOKE EXECUTE ON FUNCTIONS FROM anon;

-- Postflight: re-run the preflight query and confirm anon no longer appears in
-- the default ACL entries for these object types.
--
-- IMPORTANT:
-- 1. Do not run a blanket REVOKE on existing public-schema objects.
-- 2. Build an explicit allowlist for intentionally public directory tables,
--    storage metadata, and RPCs; grant only the minimum required access.
-- 3. Verify authenticated and service_role access is unchanged.
-- 4. Test future table, sequence, and function creation under BOTH owners in
--    an isolated staging project before applying to production.
-- 5. If catalog inspection shows PUBLIC (not only anon) has explicit default
--    EXECUTE, review that separately; this draft intentionally does not guess
--    or alter PUBLIC defaults.
