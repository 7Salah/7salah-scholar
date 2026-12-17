# V27 Institution RPC and migration review — 2026-12-17

Branch: `upgrade/v27-progressive-experience`
Files reviewed: `supabase-universities-migration.sql`, `institutions.js`, `welcome.js`, `src/institutions-api.ts`, and the previously reviewed RPC call sites.
This is a source-only review. No database SQL was executed and no live Supabase state was changed.

## Findings

### 1. `admin_upsert_institution(jsonb)` is SECURITY DEFINER but the migration grants EXECUTE without first revoking PUBLIC
The migration creates the function as SECURITY DEFINER with `SET search_path = public`, then runs:
`GRANT EXECUTE ON FUNCTION public.admin_upsert_institution(jsonb) TO authenticated;`
There is no preceding `REVOKE ALL ... FROM PUBLIC` in this migration. PostgreSQL commonly gives newly created functions EXECUTE to PUBLIC unless default privileges or explicit ACLs change that. The function body does check `profiles.is_admin` for `auth.uid()`, which is a useful authorization check, but the effective deployed ACL still needs inspection. Apply least-privilege ACLs only after verifying ownership, callers, and staging behavior; test anon and non-admin denial as well as admin success.

### 2. The institution directory RPC is deliberately public but its returned fields should be treated as a public-data contract
`list_institutions_directory(...)` returns bilingual institution metadata, public website/media fields, aggregate member count, and a caller-specific `joined` boolean. It is granted to anon and authenticated. Confirm that every returned column is intended for public display and that no future private institution fields are added to this return contract. The function is SECURITY DEFINER, so keep its projection explicit and its search path/ownership/ACL reviewed.

### 3. Legacy `user_institutions(uid)` remains an unresolved authorization boundary
`institutions.js` calls `user_institutions({uid})` when rendering a profile card, with a client-side check that the displayed UID equals the current UID. Client-side checks do not protect the RPC itself. The function definition was not found in the reviewed migration file(s), so its output shape, authorization checks, owner, search_path, and effective EXECUTE ACL remain unknown. Inspect the deployed definition before changing it. Do not assume the client check prevents direct RPC calls.

### 4. Constraint migration block can silently suppress failure
The migration conditionally drops `institutions_kind_check`, attempts to add a replacement constraint, and catches `WHEN others THEN NULL`. This can hide migration errors and leave the schema in an unexpected state while the script continues. Replace this pattern with explicit preflight and postcondition checks in a reviewed migration; fail loudly if the expected constraint cannot be installed. Before changing, inspect actual existing constraint definitions and data compatibility.

### 5. Directory API and legacy RPC families coexist
The repository contains both the newer `list_institutions_directory` RPC and legacy `list_institutions`, `create_institution`, `update_institution`, `join_institution`, `leave_institution`, `admin_verify_institution`, `join_group`, and `user_institutions` call sites. This pass did not establish that all definitions, ACLs, and policies match the newer institution model. Build a caller-to-definition inventory and verify that older routes cannot bypass the newer identity and membership protections.

## Required next checks

1. Inspect deployed definitions, owners, SECURITY DEFINER flags, fixed search paths, and effective ACLs for `admin_upsert_institution`, `list_institutions_directory`, `user_institutions`, and every legacy institution RPC listed above.
2. Confirm the actual institution table constraints and migration history before preparing a corrective migration.
3. Test anon, ordinary authenticated, institution member, institution admin, and platform admin roles in staging.
4. Test directory browse, join/leave, institution profile display, member counts, and administrative edits from both the React and legacy UI paths.
5. Confirm public directory fields and source provenance for any claims of official status.

## Limitations

No live database catalog/ACL inspection, SQL execution, staging test, browser test, or mobile test was performed. This report does not certify readiness or authorize production changes, merge, or deployment.
