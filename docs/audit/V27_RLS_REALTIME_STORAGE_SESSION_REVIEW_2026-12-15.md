> **حالة النقل (2026-12-21):** نُقلت هذه الوثيقة من PR #1 إلى فرع `integration/pr1-semantic-review` لقيمتها الدائمة. فحص حيّ سابق وتحذير قائم: لا يُطبّق شيء على الإنتاج قبل مقارنة مخزون حيّ ونسخة احتياطية مختبرة الاستعادة. هي تصميم/تحذير مرجعي، لا وصف لما هو منفّذ حاليًا.

# V27 RLS, Realtime, Storage, and Session Access Review

Date: 2026-12-15
Branch: `upgrade/v27-progressive-experience`
Scope: source inspection plus read-only catalog queries against the active Supabase project. No application writes, schema changes, grants, settings, or deployment actions were performed.

## Executive result

The core conversation tables have RLS enabled and the message policies use the modern `conversation_members` identity model. However, several adjacent paths still rely on the legacy `members` table and legacy helpers. The live database also differs from the checked-in chat schema in important policy and function-grant details. A legacy message trigger references a column that is absent from the live `messages` table; this is a high-priority suspected blocker for message inserts and must be repaired only through a separately reviewed migration and controlled validation.

## 1. Live RLS and conversation access

Read-only catalog snapshot confirmed RLS enabled on:
- `conversations`, `conversation_members`, `members`, `messages`, and `call_signals`;
- `lectures`, `lecture_outputs`, `lecture_segments`, `posts`, `academic_resources`, and `institution_verification_requests`;
- `storage.objects`.

None of these inspected tables has FORCE ROW LEVEL SECURITY enabled. This is not, by itself, a defect: privileged service/database roles can intentionally bypass RLS. The important requirement is that browser-facing access remains constrained to the intended roles and policies.

Live conversation policies observed:
- Conversation SELECT: current members, or any authenticated user for public groups.
- Conversation UPDATE: `is_conversation_admin(id)` for both USING and WITH CHECK.
- Conversation-member SELECT: `is_conversation_member(conversation_id)`.
- Conversation-member DELETE: a user may remove their own membership.
- Message SELECT: `is_conversation_member(conversation_id)`.
- Message INSERT: caller must be the message author and a conversation member; live policy further restricts `msg_type` to `text` or `quick_reply` and requires empty metadata.
- Message DELETE: caller must own the message and remain a conversation member.

The live conversation UPDATE policy is named `conv_update_admin`, while the checked-in schema file defines `conv_update_member`. Treat this as migration/live-schema drift; do not overwrite the live policy based only on the repository SQL.

## 2. Legacy membership dependencies remain in adjacent paths

Live function definitions show:
- `is_member(uuid)` checks `public.members`.
- `can_send(uuid)` calls `is_member` and checks DM block relationships through `members`.
- `is_conversation_member(uuid)` checks `public.conversation_members`.
- `is_conversation_admin(uuid)` checks `public.conversation_members`.

The live `chat` Storage policies use `is_member` for reads and `can_send` for uploads. The live `call_signals` SELECT policy uses `is_member`; its INSERT policy uses `can_send` and restricts the conversation to DMs. In contrast, the modern `messages` policies use `is_conversation_member`.

The membership-pair snapshot in the earlier audit showed matching rows in the two membership tables at that time, but there is no synchronization trigger. Therefore, the current equality is not a durable guarantee: future writes can cause access divergence between message rows, chat attachments, and call signaling.

The `call_signals` SELECT policy is granted to the PostgreSQL `public` role, while its helper checks `auth.uid()` against legacy membership. Anonymous requests therefore do not automatically become members, but the broad policy/helper grant and legacy dependency should be normalized as part of the same reviewed authorization cutover.

## 3. Live function grants differ from repository schema intent

The checked-in `supabase-chat-schema.sql` explicitly revokes PUBLIC/anon execution for selected helpers and RPCs before granting authenticated execution.

The live `information_schema.routine_privileges` snapshot nevertheless showed PUBLIC and anon EXECUTE grants for:
- `create_study_group_chat`, `join_public_group_chat`, `start_direct_chat`, and `mark_conversation_read`;
- `is_member`, `can_send`, `is_conversation_member`, and `is_conversation_admin`.

Several RPC bodies check `auth.uid()` and reject a missing user, which is useful defense in depth, but it does not remove the unnecessary anonymous invocation surface. Reconcile the live grants with the intended least-privilege policy only after reviewing all consumers and testing the exact signatures. No grants were changed during this audit.

## 4. High-priority legacy message-trigger mismatch

The live `messages` table has `conversation_id` and does not have a `conv_id` column.

The live trigger catalog shows an AFTER INSERT trigger `msg_touch` calling `touch_conv()`. The live function body reads `NEW.conv_id`. PostgreSQL trigger records expose the table's actual columns, so this reference is incompatible with the inspected table shape and is expected to raise an error during message insertion.

A second live trigger, `trg_touch_conversation_on_message`, calls `touch_conversation_on_message()`, which correctly uses `NEW.conversation_id`. Both AFTER INSERT triggers are installed on `messages`.

The live BEFORE INSERT trigger `messages_reply_guard` also compares `m.conv_id` and `NEW.conv_id` when `reply_to` is populated, despite the live table using `conversation_id`. Reply-message inserts are therefore also expected to fail through this stale column reference.

This is a strong catalog/source-level defect finding, not a result from a production insert test. No test message was written to production. A separate migration should:
1. Correct the reply guard to use `conversation_id`.
2. Remove or replace the obsolete `msg_touch` trigger/function so the duplicate timestamp triggers do not remain.
3. Preserve one verified timestamp/preview trigger using `conversation_id`.
4. Be reviewed, backed up, and validated outside production before any production rollout.

## 5. Storage bucket posture

Live bucket settings:
- `chat`: private, 10 MiB limit; read/upload policies depend on legacy group helpers.
- `academic-library`: private, PDF-only, 25 MiB limit; object SELECT is tied to an approved resource, its owner, or an admin; upload is constrained to the caller's UUID folder; deletion is limited to the caller's own non-approved resource.
- `lectures`: private, 25 MiB limit; read/insert/update/delete policies constrain the first path segment to `auth.uid()`.
- `avatars`: public bucket; SELECT policy permits reads, uploads are constrained to the caller's UUID folder.
- `posts`: public bucket; SELECT policy permits reads, uploads/deletes are constrained to the caller's UUID folder.

The public `avatars` and `posts` buckets make object URLs publicly readable by design, independent of authenticated-only upload policies. Confirm that only intentionally public media is stored there; private academic or personal documents must use private buckets.

## 6. Realtime publication

The live `supabase_realtime` publication includes `messages`, `conversations`, `conversation_members`, and `call_signals`. Realtime access still depends on the corresponding table policies and authorization helpers. The `call_signals` path therefore inherits the legacy-membership inconsistency described above.

## 7. Browser session and sign-out boundary

Source inspection confirms two independent persisted sessions:
- Firebase is the wider application auth context.
- Supabase Auth is separately persisted under `7s_supa_auth` and is still used by chat.

The global profile-settings sign-out handler calls `ScholarAuth.signOut()` (Firebase only). The chat panel has a separate `signOutChatSession()` action. As written, using the global sign-out does not itself clear the separately persisted Supabase chat session. This may be intentional while chat accounts remain independent, but it is a user-visible session-boundary risk if users expect one global sign-out to end all account sessions. Decide the intended product behavior, then add cross-session tests before changing it. No session behavior was changed.

## 8. Required follow-up gates

1. Treat the stale `conv_id` trigger references as a high-priority chat-write blocker until fixed and validated in a safe environment.
2. Align membership authorization for messages, chat Storage, and call signaling through a reviewed compatibility/cutover plan; do not drop the legacy table yet.
3. Reconcile live RPC/helper grants with least-privilege expectations after consumer inventory and staging tests.
4. Reconcile checked-in migration SQL with the live policy snapshot before preparing any migration.
5. Define whether global sign-out must also terminate Supabase chat auth, then test sign-in, sign-out, refresh, expired sessions, and account switching.
6. Verify Storage bucket visibility expectations and ensure private files are not placed in public buckets.
7. Run browser-level tests for private/public conversations, attachments, Realtime subscriptions, calls, message replies, and sign-out boundaries.

## Change and validation record

This is a documentation-only audit report. No runtime source, Supabase rows, schema, RLS policies, function grants, Storage settings, Firebase settings, or deployment targets were changed. Production write tests were intentionally not run. CI status must be checked against the exact report commit; a passing build does not prove production database behavior.


## 9. Full public-schema RLS coverage snapshot

A separate read-only inventory found that every ordinary table in the live `public` schema has RLS enabled; the query returned no public table with RLS disabled.

However, these tables currently have zero RLS policies:
- `act_rules`, `allowed_domains`, `daily_acts`, `mentor_requests`;
- `net_connections`, `net_group_messages`, `net_groups`, `net_posts`, `net_profiles`, `net_room_messages`, `net_rooms`;
- `push_subs`.

The inspected `anon` and `authenticated` roles have broad table-level grants on these tables, but with RLS enabled and no applicable policies, ordinary API-role access is denied by default. This is not evidence of an anonymous data leak. It is nevertheless a configuration/maintainability risk: the tables may be intentionally server-only or abandoned, and broad grants could become effective if policies are later added without a matching privilege review. Inventory every live consumer (browser, Edge Function, Express/server route) and decide whether each table should be server-only, client-accessible under explicit policies, or retired through a separately approved migration. Do not add permissive policies just to make old clients work.

The zero-policy inventory is not a single class of defect:
- `mentor_requests` is intentionally accessed through SECURITY DEFINER RPCs (`request_mentor`, `my_mentor_requests`, `answer_mentor)); live grants observed for these RPCs are limited to authenticated plus postgres/service_role.
- `push_subs` is intentionally accessed through SECURITY DEFINER RPCs (`save_push_sub`, `remove_push_sub)); live grants observed are limited to authenticated plus postgres/service_role, and the functions bind rows to `auth.uid()`.
- `act_rules` and `daily_acts` are read/written inside the SECURITY DEFINER `report_acts` function, which rejects a null `auth.uid()`.
- `allowed_domains` is read inside the SECURITY DEFINER `request_level` function, which rejects a null `auth.uid()`.
- The `net_*` tables have no RLS policies and broad default API-role grants. The current `network.js` client uses authenticated Express endpoints, and the inspected `server.ts` stores connections/profiles in its server-side store rather than referencing these `net_*` tables. They appear legacy or unused by the inspected current path; verify all deployed consumers before deciding whether to revoke grants or retire them.

Thus the absence of policies on the first four groups can be intentional because access is mediated by guarded RPCs. The `net_*` tables remain an unresolved inventory item, not a confirmed data leak. Keep RLS enabled and do not add permissive policies merely to make direct browser queries succeed.

The next audit pass must include every zero-policy table's deployed RPC/server consumers and least-privilege grants before declaring database access coverage complete.


## 10. Follow-up consumer inventory for zero-policy tables

The source review narrows the intent of the zero-policy tables:

- The checked-in `v19c-groups-mentors.sql` explicitly enables RLS on `mentor_requests` with no direct policies and documents RPC-only access. Live `request_mentor`, `my_mentor_requests`, and `answer_mentor` are SECURITY DEFINER; the inspected live grants expose them to authenticated (plus postgres/service_role), not anon. This matches the intended design.
- The legacy `push.js` client calls `save_push_sub` and `remove_push_sub`; these SECURITY DEFINER functions bind subscription rows to `auth.uid()`. Their live grants are authenticated (plus postgres/service_role), not anon. This is an intentional RPC-mediated table path. The legacy script also wraps Supabase Auth sign-out to remove the current push subscription before ending that Supabase session.
- `report_acts` and `request_level` are SECURITY DEFINER RPCs with live grants to authenticated (plus postgres/service_role), not anon. Their bodies explicitly reject null `auth.uid()` before using `act_rules`, `daily_acts`, or `allowed_domains`. These tables are therefore also intentionally mediated rather than directly exposed.
- The current `network.js` client calls authenticated Express endpoints such as `/api/directory/upsert` and `/api/connections`; the inspected `server.ts` stores connection data in its server-side store. A repository-wide source search for the exact `net_*` table names returned no code references in the current branch. These live tables appear to be legacy/orphaned, but confirm no deployed external consumer before revoking grants or dropping anything.

The prior statement that the zero-policy tables are unresolved is therefore refined: the mentor, push, daily-activity, and allowed-domain tables have a documented RPC-only access design; the `net_*` family remains a likely legacy inventory item. No grants, policies, or rows were changed.


## 11. Root-cause trace for the message trigger mismatch

The repository migration history explains how the mismatch can arise:
- `v20-interactive.sql` defines `messages_reply_guard()` using `m.conv_id = NEW.conv_id`.
- `chat.sql` defines the modern `messages.conversation_id` column and a `touch_conv()` trigger function that uses `NEW.conversation_id`.
- `supabase-chat-schema.sql` includes a compatibility step that renames legacy `messages.conv_id` to `conversation_id`, but does not replace the old reply-guard function body or remove the legacy `msg_touch` trigger/function.
- The live catalog confirms the resulting mixed state: the live table has `conversation_id`, while `messages_reply_guard()` and `touch_conv()` still reference `conv_id`; both `msg_touch` and `trg_touch_conversation_on_message` are installed.

This is a migration-order/compatibility defect, not a speculative client-side issue. The modern touch function already updates `last_at` and `last_message_preview` from `conversation_id`, so a remediation should retain that behavior and remove the obsolete duplicate trigger. The reply guard must compare the referenced message's `conversation_id` with `NEW.conversation_id`.

A candidate SQL migration can be drafted for review, but it must not be applied to production until tested against a restored/staging schema and checked for trigger ordering, reply inserts, ordinary inserts, rollback, and Realtime effects. The stopped experimental Supabase project remains off-limits; no paid staging resource should be started without explicit cost approval.


## 12. SECURITY DEFINER function exposure review

A read-only inventory of SECURITY DEFINER functions executable by `PUBLIC` or `anon` found two material privacy concerns and several lower-risk/public-intent helpers.

### High priority: block-relationship oracle

Live `public.x_blocked(a uuid, b uuid)` is SECURITY DEFINER, has no `auth.uid()` guard, accepts arbitrary user UUIDs, and is executable by PUBLIC, anon, and authenticated. It returns whether either user has blocked the other. This permits unauthenticated callers who know/guess UUIDs to probe private block relationships.

The function is used internally by SECURITY DEFINER trigger functions for repost/quote validation and notifications. A likely least-privilege remediation is to revoke direct PUBLIC/anon/authenticated EXECUTE while retaining owner-level invocation through those SECURITY DEFINER callers; verify actual function ownership and test the trigger call paths before applying. Do not modify grants during this audit.

### High priority: over-broad suggested profile payload

Live `public.suggested_users()` is SECURITY DEFINER, returns `SETOF profiles` via `SELECT p.*`, and is executable by PUBLIC, anon, and authenticated. It checks `auth.uid() IS NOT NULL`, so anonymous calls should return no rows, but every authenticated caller receives full profile rows for up to six other users, bypassing ordinary profile-table RLS.

The live `profiles` table includes operational fields such as `is_admin`, `invited_by`, `invited_at`, `welcome_message`, and `quick_replies`, in addition to public profile fields. These should not be exposed merely because a profile is suggested. Replace the broad row return with an explicit, minimal public-field return type and remove PUBLIC/anon execute; preserve only the fields required by the UI. Confirm all consumers before changing the function signature.

### Medium / policy decision: arbitrary-user institution lookup

Live `public.user_institutions(uid uuid)` is SECURITY DEFINER and executable by anon/authenticated. It returns institution names and verification state for any supplied user UUID, without binding `uid` to `auth.uid()`. This may be intended as public academic-profile information, but the product privacy expectation is not documented. Decide whether institution membership is public; otherwise restrict to self or an explicitly public profile. No direct source consumer was found in the inspected branch.

### Lower-risk helpers and intentional public functions

- `list_institutions`, `list_mentors`, and `leaderboard` return limited directory/ranking fields and appear intended for public discovery; verify that each returned field is approved for public display.
- `inst_hidden` and `story_hidden` expose only moderation-threshold booleans. They are used as helper predicates; avoid direct public grants unless needed by a public policy path.
- `is_member`, `is_conversation_member`, `is_conversation_admin`, `can_send`, and `mark_conversation_read` derive authorization from `auth.uid()`; unauthenticated callers should not gain membership from arbitrary supplied IDs, but their direct PUBLIC/anon grants are unnecessary and should be normalized with the rest of the helper grants.
- `create_study_group_chat`, `join_public_group_chat`, and `start_direct_chat` explicitly reject null `auth.uid()`; their anon grants are unnecessary even though the function bodies contain guards.
- `touch_conversation_on_message` is a trigger function and should not be directly callable through public RPC grants.

No grants or function bodies were changed. These findings require a consumer/ownership review and staging tests before a least-privilege migration is prepared.


## 13. Profile-table public SELECT policy

The live `profiles` table has two overlapping SELECT policies (`profiles_select_all` and `read profiles`), both granted to the `public` role with `USING (true)`. Its live column set includes public-facing fields (name, username, bio, field, university, avatars) alongside operational/account fields such as `is_admin`, `invited_by`, `invited_at`, `level_set`, `hide_rank`, `mentor_open`, `account_type`, `institution_verified`, `welcome_message`, and `quick_replies`.

Because RLS policies filter rows rather than columns, this public SELECT policy makes all granted columns selectable to anon and authenticated roles. This is a more direct exposure than the `suggested_users()` return shape alone. The product may intend public profile discovery, but it should not require public access to internal moderation, invitation, or account-control fields.

Recommended design gate:
1. Inventory every direct browser query that selects from `profiles` and the fields it actually needs.
2. Provide a minimal public profile view/RPC with explicit approved columns.
3. Move private/operational fields behind owner/admin-only access.
4. Update client consumers and test directory, profile, chat, mentor, institution, leaderboard, and admin workflows.
5. Only then replace the broad SELECT policies in a reviewed migration.

The two overlapping SELECT policies and two overlapping owner UPDATE policies should be reconciled during the same reviewed policy cleanup, but not dropped before consumer and migration review. No policies or grants were changed.


## 14. Root cause of broad anonymous database grants

A read-only `pg_default_acl` query found default privileges in schema `public` for both object owners `supabase_admin` and `postgres`:
- Future tables: `anon` receives full table privileges (SELECT/INSERT/UPDATE/DELETE and other table privileges).
- Future sequences: `anon` receives sequence privileges.
- Future functions: `anon` receives EXECUTE.

This matches the live catalog snapshot showing broad anon table grants across many existing public tables and PUBLIC/anon EXECUTE on numerous SECURITY DEFINER functions.

Important distinction: the inspected live RLS policy inventory returned no INSERT/UPDATE/DELETE/ALL policy granted to the `public` role. The broad table grants therefore do not, by themselves, bypass RLS for anonymous API requests on the inspected tables; RLS remains enabled. They are still a serious least-privilege and future-regression risk, and the function grants already create the specific helper exposure described above.

Recommended remediation design:
1. Inventory all anon-readable resources and all RPCs that intentionally support anonymous use.
2. Remove broad anon defaults for future tables, sequences, and functions for both object owners.
3. Revoke unnecessary anon table/sequence/function privileges on existing objects.
4. Re-grant only explicitly approved public SELECT tables and narrowly approved public RPCs.
5. Preserve authenticated and service_role behavior and validate every public discovery/auth flow after the change.

Do not apply a blanket revoke without an allowlist: some public directory/catalog features may intentionally be readable without sign-in. No default privileges or object grants were changed.

A separate draft-only script now records the future-object hardening statements:
`docs/audit/DRAFT_V27_DEFAULT_PRIVILEGE_HARDENING.sql`. It revokes anon defaults for future tables, sequences, and functions created by both `supabase_admin` and `postgres`; it does not alter existing object grants. **This draft has not been applied or tested on staging or production.** Review public-resource allowlists and verify both object owners in an isolated restored database before any execution.
