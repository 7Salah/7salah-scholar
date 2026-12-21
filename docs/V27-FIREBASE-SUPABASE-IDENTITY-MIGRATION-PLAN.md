> **حالة النقل (2026-12-21):** نُقلت هذه الوثيقة من PR #1 إلى فرع `integration/pr1-semantic-review` لقيمتها الدائمة. خطة هوية لم تُحسم بتنفيذ بعد: سؤال تهيئة حسابات Supabase وربط profiles.id ما زال مفتوحًا. هي تصميم/تحذير مرجعي، لا وصف لما هو منفّذ حاليًا.

# V27 Firebase–Supabase Identity Unification Plan

Status: design only — not applied to the live Supabase project.
Target branch: `upgrade/v27-progressive-experience`
Current verified V27 head at preparation time: `dc9621d179b02b8a24febfd6f59a21ae7acebeea`

## Goal

Let a student who is already signed in to 7Salah with Firebase use chat without a second email/password or magic-link sign-in, while preserving existing conversations, messages, institution profiles, and moderation state.

## Current verified constraints

- The app's primary browser identity is Firebase Auth. The existing Firebase client exposes `getCurrentFirebaseUser()` and `getFreshIdToken()`.
- The Firebase project ID in the checked-in app configuration is `omega-fire-8c62s`.
- The existing Supabase client persists an independent Supabase Auth session under `7s_supa_auth`; it does not currently pass a Firebase token using Supabase's `accessToken` callback.
- `ChatTab` still imports and presents Supabase email/password, sign-up, and magic-link flows.
- The chat schema uses UUID profile IDs and UUID foreign keys for conversation members, messages, institution IDs, and ownership. Policies/RPCs use `auth.uid()`.
- Supabase's Firebase third-party-auth integration supplies the Firebase UID as JWT `sub`. Supabase documents that `auth.uid()` attempts a UUID cast and is not suitable for a non-UUID Firebase UID. Therefore simply adding an `accessToken` callback would break the current UUID-based authorization assumptions.
- Existing chat SQL is in the repository but has not been applied or verified against the live Supabase database in this task.

## Recommended architecture to validate

Use Firebase as the only user-facing sign-in, Supabase third-party JWT validation for direct database/realtime access, and a server-controlled identity map to retain the existing UUID chat data model.

1. Configure Firebase as a third-party auth provider in the correct Supabase project, after confirming the project and environment.
2. Add the required Firebase custom claim `role: "authenticated"` using trusted Firebase Admin server code only. Never set this claim from browser code or user-editable profile fields.
3. Add a private mapping table, conceptually `firebase_uid text PRIMARY KEY -> profile_id uuid UNIQUE REFERENCES public.profiles(id)`. The mapping must not be readable or writable by anon/authenticated clients.
4. Add a narrowly scoped `SECURITY DEFINER` helper such as `current_chat_profile_id()` that reads the verified JWT `sub`, resolves it through the private mapping table, and returns the existing UUID profile ID. Pin `search_path`; revoke execution from PUBLIC/anon; grant only the required role.
5. Replace chat authorization uses of `auth.uid()` with that helper in a reviewed migration. This includes RLS policies, RPCs, defaults, and any trigger/function logic that assumes a UUID caller. Keep database foreign keys and existing UUID message/conversation IDs unchanged.
6. Provision mappings only on the server after verifying the Firebase ID token with Firebase Admin. The browser must never choose or submit an arbitrary `profile_id` to claim.
7. Link existing chat accounts through an explicit proof-of-control flow that verifies both the active Firebase identity and the existing Supabase account session/re-authentication. Never link on matching email alone.
8. Keep the old Supabase sign-in path available during a controlled transition, then remove the second sign-in UI only after account mapping, RLS, realtime, storage, and rollback tests pass.

## Important unresolved provisioning question

Before supporting students who have never had a Supabase chat profile, inspect the live `public.profiles` table constraints and its relationship to `auth.users`. If `profiles.id` is constrained to `auth.users.id`, a service-role insert into `profiles` alone will fail. Decide explicitly whether to:
- create a server-managed shadow Supabase Auth identity (no second user-facing password/session), or
- perform a carefully scoped schema migration that removes the auth.users coupling and provisions profile UUIDs independently.

Do not choose either path until the live schema and existing data have been inspected and backed up. Do not create shadow accounts based only on email matching.

## Required migration review

- Inventory every `auth.uid()` use in chat SQL, policies, RPCs, defaults, and triggers.
- Inventory grants, RLS policies, SECURITY DEFINER functions, and Realtime publication membership.
- Confirm whether Storage policies or buckets are used for chat attachments; include them if present.
- Confirm all foreign keys and indexes touching `profiles.id`.
- Confirm profile provisioning and institution verification remain server/admin controlled.
- Ensure no Firebase UID can map to more than one chat profile and no chat profile can map to more than one Firebase UID.
- Preserve legacy Supabase Auth users and their existing chat rows during rollout.
- Add tests for unauthenticated access, mismatched UID/profile attempts, unlinked Firebase users, linked users, revoked users, private conversations, public groups, institution-only message types, and realtime subscriptions.


## Live schema inspection (read-only, 2026-12-15)

The linked Supabase project `7salah-scholar` was reachable and reported `ACTIVE_HEALTHY`. The following facts were verified directly from its live catalog; these are observations only, not schema changes:

- `public.profiles.id` is a non-null UUID with default `auth.uid()`, and has a foreign key to `auth.users(id)` (`profiles_id_fkey`).
- `public.conversation_members.user_id` is a non-null UUID referencing `public.profiles(id)`; its conversation reference is also UUID-based.
- `public.messages.user_id` is a non-null UUID with default `auth.uid()`; `conversation_id` is UUID. Message rows therefore cannot simply switch their user IDs to Firebase UID strings.
- `public.conversations.created_by` is UUID with default `auth.uid()`.
- Live RLS policies for profiles, conversation membership, conversations, and messages use `auth.uid()` directly or call membership/admin helpers that operate within the current Supabase UUID identity. For example, message insert requires `user_id = auth.uid()` and conversation membership; member update/delete policies compare `user_id` to `auth.uid()`.
- The existing profile table includes institution/account fields and academic profile fields. These must remain intact through any identity transition.

This confirms the provisioning constraint described above: an independent Firebase UID cannot be used as `profiles.id` without redesigning the auth.users relationship and all dependent UUID authorization. The identity-map approach must preserve current profile UUIDs and adapt the authorization helper/policies carefully.

## Additional staging requirements from live inspection

- Capture the exact live DDL for `profiles`, `conversations`, `conversation_members`, and `messages`, including all foreign keys, indexes, triggers, and functions before drafting migration SQL.
- Inventory every other public table that references `profiles.id`, not just chat tables; the initial schema listing showed additional profile-linked tables.
- Export current RLS policies and function definitions for the membership/admin helpers before replacing any policy.
- Validate existing account counts and mappings in a secure staging copy; do not infer ownership from email or display names.
- Treat the live database's current policies and constraints as the source of truth; repository SQL alone is not sufficient.


## Additional live trigger/function finding (read-only, 2026-12-15)

A read-only catalog inspection found active triggers on the live chat tables and legacy function bodies that appear inconsistent with the current `public.messages` column names:

- The live `public.messages` table exposes `conversation_id`; the inspected trigger functions `messages_reply_guard()` and `touch_conv()` refer to `NEW.conv_id`, and the reply guard also queries `m.conv_id`.
- Active triggers attach `messages_reply_guard()` before message insert and `touch_conv()` after message insert. A second after-insert trigger, `touch_conversation_on_message()`, uses `conversation_id`.
- Therefore the legacy `conv_id` references are a likely runtime defect: a normal insert may fail in `touch_conv()`, and reply inserts may also fail in `messages_reply_guard()`. This was inferred from catalog definitions only; no message was sent and no write-path test was performed.
- The profile privilege guard and conversation-member update guard are also active and must be preserved/reviewed.
- `is_conversation_member(uuid)` and `is_conversation_admin(uuid)` are SECURITY DEFINER helpers that compare membership against `auth.uid()`; these are central identity migration points.

This is a separate live-schema correctness issue and must be investigated/fixed in a separately reviewed migration before relying on production chat or combining it with identity migration. Do not silently fold an untested trigger fix into the identity migration.

## Rollout gates

1. Read-only inspection of the live Supabase schema and project settings.
2. Backup/export and a staging Supabase project with representative legacy rows.
3. Migration SQL reviewed and tested on staging only.
4. Firebase custom-claim provisioning tested server-side.
5. RLS/RPC/realtime/storage integration tests pass using real Firebase-issued tokens.
6. A tested rollback plan exists.
7. Only then request explicit approval before applying anything to production.

## Not done

- No SQL has been executed against Supabase.
- No Firebase custom claims have been changed.
- No Supabase project settings have been changed.
- No chat accounts or messages have been linked, migrated, or deleted.
- No changes have been made to `main`, and no deployment has been triggered.
