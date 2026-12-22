> **حالة النقل (2026-12-21):** نُقلت هذه الوثيقة من PR #1 إلى فرع `integration/pr1-semantic-review` لقيمتها الدائمة. خطة معالجة قائمة: سياسة SELECT الواسعة على profiles لم تُستبدل بعد، وبوابات الترحيل هنا ملزمة قبل استبدالها. هي تصميم/تحذير مرجعي، لا وصف لما هو منفّذ حاليًا.

# V27 Profile RLS Remediation Plan

Date: 2026-12-17
Branch: `upgrade/v27-progressive-experience`
Status: design only — no SQL executed and no production database changes.

## Decision

Do not replace the broad `profiles` SELECT policies with a blanket authenticated-only policy yet. The application currently has several direct PostgREST consumers, including public discovery and chat surfaces. A row policy alone cannot protect individual columns. A safe cutover must separately define public profile fields, owner-only fields, and conversation-scoped institution settings.

## Confirmed exposure

The read-only database audit recorded two overlapping SELECT policies on `public.profiles` with `USING (true)` and role `public`. RLS is row-oriented; with table-wide SELECT grants this exposes every selectable column to anonymous and authenticated callers.

Fields requiring owner-only or narrowly authorized treatment include operational/account state such as `is_admin`, invitation metadata, `level_set`, `hide_rank`, `mentor_open`, `account_type`, `institution_verified`, `welcome_message`, and `quick_replies`. The precise public allowlist must be confirmed against the live catalog before migration.

## Source consumer inventory

- `discover.js`: public researcher search now selects an explicit public-card projection: `id,username,name,field,university,avatar_url,verified,researcher_uid`.
- `social.js`: `setUser()` now loads the signed-in user's own profile through an explicit owner projection covering the `SC.me` fields referenced across the inspected client modules; a separate social-card lookup also uses a narrow projection.
- `rank.js`: both owner/self-profile reads now use an explicit projection; the owner updates `hide_rank` separately.
- `src/lib/supabaseChat.ts`: public chat directory uses `PROFILE_DIRECTORY_COLS`, which excludes `welcome_message` and `quick_replies`. Self-profile and conversation-member hydration still use `PROFILE_SELECT_COLS`, which includes those institution settings; this is the next client-side access boundary to split.
- `universities.js`, `x.js`, `calls.js`, `platform.js`, and `welcome.js`: use targeted projections or owner updates in the inspected paths; these still need a final field-by-field consumer review before revoking table-wide SELECT.

## Required target architecture

1. **Public profile surface:** expose a reviewed public projection through a dedicated view or narrowly scoped RPC. It must never return account administration, invitation, moderation, privacy, private progress, or institution messaging configuration fields.
2. **Owner profile surface:** move self-profile reads from `select("*")` to an explicit owner projection. Private fields are returned only when `auth.uid() = id`; owner writes remain limited to explicitly allowed columns.
3. **Conversation-scoped settings:** `welcome_message` and `quick_replies` must not be available from the public profile directory. If required for institution conversations, return them only through a conversation-authorized RPC/view that verifies the caller's membership and the institution profile relationship.
4. **Column grants:** inspect existing table-level and column-level grants first. Revoke broad table SELECT only after all direct consumers are migrated. Grant only the reviewed public columns to the intended roles, and grant private columns only to authenticated owners or a server-side path with an explicit authorization check.
5. **SECURITY DEFINER RPCs:** replace `suggested_users()` returning `SETOF profiles` with a fixed public return shape; verify owner, search_path, EXECUTE grants, and PostgREST behavior. Restrict direct execution of `x_blocked(uuid,uuid)` while preserving its internal trigger use after ownership/dependency checks.
6. **Policy cleanup:** remove duplicate broad SELECT policies only in the same tested migration as the replacement access paths. Do not assume dropping one named policy is sufficient; inspect all policies and grants in the target database at migration time.

## Migration gates (all required)

- Restore a current database backup into an isolated staging project; do not use production for exploratory tests.
- Capture exact `pg_policies`, `information_schema.column_privileges`, `information_schema.role_table_grants`, function definitions, owners, ACLs, and dependent objects.
- Confirm every client query and RPC in the consumer inventory against the proposed public/owner/conversation projections.
- Test as `anon`, authenticated non-owner, authenticated owner, institution conversation member, and non-member.
- Verify that public search/cards continue working while private fields are inaccessible through direct REST table queries, views, and RPCs.
- Verify owner profile editing, rank privacy, chat directory, institution welcome messages, and quick replies.
- Verify PostgREST schema cache refresh and rollback on the restored staging copy.
- Run browser integration tests and the normal build/TypeScript/test suite after the source cutover.

## Explicit non-actions

- No live RLS policy, grant, table, view, function, or data was changed.
- No SQL in this plan is executable migration SQL.
- No Supabase project was started, resumed, or billed.
- No merge, deployment, or change to `main` was performed.

## Current blocker

The source inventory is not yet sufficient to safely remove broad `profiles` SELECT. The `social.js`, `rank.js`, and discovery owner/public reads have been narrowed, but chat self-profile and conversation-member hydration still include `welcome_message` and `quick_replies`. The next implementation step is to separate ordinary owner profile fields from conversation-authorized institution settings, then produce a staging-only migration after the live grants and schema are re-captured.
