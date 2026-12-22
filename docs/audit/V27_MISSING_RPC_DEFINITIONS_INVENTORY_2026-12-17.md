> **حالة النقل (2026-12-21):** نُقلت هذه الوثيقة من PR #1 إلى فرع `integration/pr1-semantic-review` لقيمتها الدائمة. تحذير قائم: دوال RPC بلا تعريف مصدري في المستودع؛ لا تُغيّر قبل استرجاع تعريفاتها الحيّة ومقارنتها. هي تصميم/تحذير مرجعي، لا وصف لما هو منفّذ حاليًا.

# V27 Missing RPC source definitions inventory — 2026-12-17

Branch: `upgrade/v27-progressive-experience`
Searched the complete SQL-file path inventory on the development branch and inspected likely migration files including `calls.sql`, `99-repair-missing-features.sql`, `00-repair-connection.sql`, `schema.sql`, `discover.sql`, `v19-trust.sql`, `v19c-groups-mentors.sql`, and the university migrations.

## Unresolved definitions

The client call sites previously identified in `platform.js` invoke:
- `follow_list(uid, kind, lim, skip)`
- `profile_counts(uid)`

The institution profile card in `institutions.js` invokes:
- `user_institutions(uid)`

The reviewed SQL inventory does not contain definitions for these three RPCs. This is a source/repository completeness gap, not proof that the functions are absent from the deployed Supabase database. They may have been created manually or by a migration not committed to this branch.

## Why the missing definitions matter

For each RPC, the repository currently does not provide enough evidence to verify:
- exact return columns and whether any private profile fields are returned;
- whether arbitrary UUID arguments are allowed or constrained to the caller/visible profile;
- whether SECURITY DEFINER is used and, if so, the owner and fixed search_path;
- effective EXECUTE privileges for PUBLIC, anon, and authenticated;
- whether row visibility respects blocks, account privacy, and user consent;
- whether the current UI depends on undocumented return fields.

The client-side check around `user_institutions(uid)` is not an authorization boundary. A caller can invoke a PostgREST RPC directly unless the server-side function and ACL prevent unauthorized access.

## Required action before changing these functions

1. Retrieve each deployed definition with `pg_get_functiondef`, plus owner, `prosecdef`, `proconfig`, and effective ACL.
2. Record all overloads and dependent views/triggers/policies.
3. Compare deployed return shapes with the exact client usage and public/private data contract.
4. Add the canonical SQL definitions to version control only after the deployed definitions are understood.
5. Add explicit least-privilege ACLs and server-side authorization checks, then test anon and authenticated cases in staging.

## Scope and limitations

This is a branch source inventory only. No live database catalog was queried, no SQL was executed, no code was modified, and no staging/browser test was run. Do not create replacement functions from guessed signatures or inferred behavior.
