# V27 SECURITY DEFINER Helper Dependency Review

Date: 2026-12-17  
Branch: `upgrade/v27-progressive-experience`  
Status: source-level review only — no database catalog queries or SQL execution performed in this step.

## 1. `public.x_blocked(uuid, uuid)`

Repository source: `v20-interactive.sql`.

- Declared `LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public`.
- Called by `public.posts_x_before()`, which is also `SECURITY DEFINER` and attached as a BEFORE INSERT trigger on `public.posts`. It checks repost and quote operations.
- Called by `public.comments_parent_guard()`, also `SECURITY DEFINER` and attached as a BEFORE INSERT trigger on `public.comments`. It checks reply-to-comment relationships.
- No direct browser/client RPC call was found in the inspected source search.

**Migration constraint:** do not revoke EXECUTE from PUBLIC/anon/authenticated until the staging catalog confirms the owners of the helper and both trigger functions, current ACLs, and any other dependents. A trigger caller can invoke the helper under its SECURITY DEFINER execution identity; if ownership differs and no explicit grant remains, the trigger path can break. Keep the trigger behavior working while removing direct client execution.

Required staging evidence:
- `pg_proc.proowner`, `pg_get_function_identity_arguments()`, `pg_get_functiondef()`
- `coalesce(proacl, acldefault('f', proowner))` expanded with `aclexplode`
- `pg_depend` references to the helper and both trigger functions
- Tests for valid/blocked reposts, quotes, and nested comment replies.

## 2. `public.suggested_users()`

Repository source: `discover.sql`.

- The source definition returns `SETOF profiles` and selects `p.*` inside a SECURITY DEFINER function.
- The client call is in `discover.js` (`SC.sb.rpc("suggested_users")`) for the signed-in suggestion box.
- The current remediation draft replaces the wide row return with a fixed eight-column public-card shape and limits EXECUTE to authenticated users.

**Migration constraint:** before DROP/CREATE, inspect database dependencies and the deployed function signature/owner/ACL. Confirm that the eight returned fields cover all card rendering paths and that PostgREST sees the new return shape after schema-cache refresh. Do not apply the draft until these checks and staging rollback pass.

## 3. `public.user_institutions(uuid)`

- This helper was identified in the prior live-database audit, but its definition was not found in the repository SQL files or source search performed for this review.
- Its owner, exact return columns, grants, dependencies, and intended public behavior therefore remain unverified at source level.

**Migration constraint:** no replacement or revoke should be authored from assumptions. First retrieve the live definition, owner, ACL, dependencies, and all client/RPC consumers from a restored staging catalog. Then decide whether it is public directory data or caller-scoped data.

## 4. Client-side profile reads narrowed on the development branch

- `discover.js` public researcher search uses an explicit public-card projection.
- `rank.js` owner reads use an explicit owner projection.
- `social.js` signed-in self-profile hydration now uses an explicit owner projection: `id, username, name, full_name, field, university, avatar_url, verified, academic_level, level_set, level_verified, hide_rank, points, is_admin`. This covers the `SC.me` fields referenced by the inspected client modules, including invitation/admin checks and academic rank display.
- `scripts/verify-security-guards.mjs` now asserts that both `rank.js` and `social.js` do not regress to `select("*")`.

These client changes reduce unnecessary column reads but do **not** replace the broad live `profiles` SELECT policies. RLS/grant cutover remains blocked until every direct consumer is migrated and staging authorization tests pass.

## Explicit non-actions

- No SQL was executed.
- No live database catalog was queried in this step.
- No Supabase project was started or billed.
- The branch push automatically started GitHub Actions run #203 (V27 Build Verification, no deploy) on commit `5569cca5e386a2b20d504b3923ded4922f8cc5f8`; it completed successfully. Build, TypeScript static check, project verification tests, and security route guard checks passed. This does not replace staging database or browser end-to-end verification.
- No merge, deployment, or change to `main` was performed.
