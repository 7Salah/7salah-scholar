# V27 Messaging and Profile RLS Compatibility Review — 2026-12-17

## Scope and limits
Static source review of `schema.sql`, `chat.sql`, `moderation.sql`, `supabase-chat-schema.sql`, `v19c-groups-mentors.sql`, and `src/lib/supabaseChat.ts` on `upgrade/v27-progressive-experience`.

No live Supabase catalog, deployed function ACL, database migration history, staging API, or browser session was accessed. This report does not assert which SQL files were applied in production.

## Finding 1 — Legacy chat SQL allows self-membership role updates unless superseded

The older `chat.sql` defines an update policy on `conversation_members` using `user_id = auth.uid()` for both USING and WITH CHECK, but does not restrict the updated columns. That policy alone therefore does not prevent a member from changing their own `role` value.

The newer `supabase-chat-schema.sql` explicitly revokes table-level UPDATE on `conversation_members` from `authenticated`, and routes read-state changes through `mark_conversation_read`. This is the stronger intended protection.

**Risk depends on deployment state:** if an environment applied only the legacy SQL, the older policy is insufficient. If the newer SQL was applied successfully and no later grants/policies override it, the specific direct self-role-update path is restricted.

**Required verification:** inspect live `pg_policies`, `information_schema.role_table_grants`, `information_schema.column_privileges`, and `pg_class.relrowsecurity` for `conversation_members`; also inspect migration history. Do not run a corrective migration until the live state and dependencies are known.

## Finding 2 — Client compatibility fallbacks invoke legacy or source-undefined RPCs

`src/lib/supabaseChat.ts` first calls the newer RPCs:
- `start_direct_chat`
- `create_study_group_chat`
- `join_public_group_chat`

If the client receives a function-not-found error, it falls back respectively to:
- `start_dm`
- `create_group`
- `join_group`

The repository contains a definition for `start_dm` in `moderation.sql`. It is `SECURITY DEFINER`, checks that `auth.uid()` is present, rejects self-DMs and existing blocks, and operates on the legacy `members(conv_id, user_id)` structure. The source does not explicitly revoke its default PUBLIC execute privilege.

No definitions for `create_group` or `join_group` were found in the reviewed repository SQL. Their deployed behavior, authorization checks, owners, and EXECUTE ACLs are unknown.

**Risk:** compatibility behavior may invoke legacy database logic whose authorization and schema assumptions differ from the newer chat schema. The source gap does not prove that the live database is unsafe or that those functions exist.

**Required follow-up:** inspect all overloads and definitions for the three RPCs in the live catalog, including owner, `prosecdef`, `proconfig`, EXECUTE ACL, dependencies, and the legacy `members` table. Then decide whether to remove client fallbacks or retain them with a verified, explicitly secured compatibility migration. No fallback was removed in this review because doing so without confirming deployment state could break existing installations.

## Finding 3 — Profile directory policy is intentionally public but table-wide

The base `schema.sql` enables RLS on `profiles` and creates a SELECT policy with `USING (true)` and no role restriction. The table definition in that file contains profile identity and academic/presentation fields; later chat schema adds account category, verification flags, institution welcome text, quick replies, professor flag, and faculty.

The client directory selects an explicit subset of columns, but client-side projection is not a database security boundary. A public SELECT policy combined with SELECT table/column grants may allow callers to request other columns that are granted.

No email column appears in the reviewed base profile table definition. This finding is therefore about the broad public directory contract and future schema drift, not evidence that email addresses are exposed.

**Required product/security decision:** explicitly classify which profile fields are public, which are owner-only, and whether users need directory visibility controls. Enforce the classification with column privileges or a public directory view rather than relying on the client to select fewer columns. Confirm deployed grants and schema before making changes.

## Finding 4 — Two SQL generations coexist with different authorization models

The repository contains:
- `chat.sql` using `conversation_members` but permitting self-row UPDATE through an unrestricted update policy.
- `moderation.sql` using legacy `members.conv_id` and legacy `start_dm`.
- `supabase-chat-schema.sql` using the newer `conversation_members.conversation_id`, explicit update revocations, protected message types, and explicit RPC EXECUTE grants.

The client also contains compatibility logic for legacy `conv_id` and RPC names. This makes the deployed migration sequence and catalog state essential to a reliable authorization assessment.

## Positive controls found in the newer SQL source

- Message reads are limited to conversation members.
- Message inserts require the sender ID to equal `auth.uid()` and require membership.
- `welcome` and `announcement` message types require a verified institution according to the newer policy.
- Direct updates to conversation membership rows are revoked from authenticated clients.
- New RPCs have PUBLIC/anon EXECUTE revoked and EXECUTE granted to authenticated.

These are source-level observations only; they do not prove deployed state.

## Verification status and release blockers

- Static SQL/client review: completed for the files listed above.
- Live Supabase catalog and ACL verification: not performed.
- Migration replay or database writes: not performed.
- RLS tests with anon/authenticated users: not performed.
- Browser chat and realtime integration tests: not performed.
- No database changes, merge, or deployment were made.

Before release:
1. Confirm the deployed migration sequence and actual policies/grants.
2. Verify the three legacy RPC definitions and ACLs; decide whether client fallbacks remain.
3. Resolve the public profile field/visibility contract and enforce it server-side.
4. Run staging RLS tests for cross-user reads, role escalation, private conversations, blocked DMs, and institution-only message types.
5. Run browser/realtime integration tests against staging.
