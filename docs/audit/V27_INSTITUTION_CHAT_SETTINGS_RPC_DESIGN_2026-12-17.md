> **حالة النقل (2026-12-21):** نُقلت هذه الوثيقة من PR #1 إلى فرع `integration/pr1-semantic-review` لقيمتها الدائمة. تصميم عقد RPC لم يُنفّذ بعد؛ يُحتاج عند إعدادات الغرف الرسمية. هي تصميم/تحذير مرجعي، لا وصف لما هو منفّذ حاليًا.

# V27 Institution Chat Settings RPC Design — 2026-12-17

Branch: `upgrade/v27-progressive-experience`
Status: design only; no application code or SQL executed.

## Goal

Remove `welcome_message` and `quick_replies` from nested/general profile hydration while preserving the institution chat UI. The client must request settings by conversation ID, never by an arbitrary institution profile ID.

## Current code path

In `src/lib/supabaseChat.ts`:
- `PROFILE_DIRECTORY_COLS` contains ordinary directory fields plus institution classification/status fields.
- `PROFILE_SELECT_COLS` appends `welcome_message,quick_replies`.
- `fetchMyChatProfile(userId)` currently uses `PROFILE_SELECT_COLS` for the signed-in chat profile.
- `fetchMyConversations(userId)` hydrates each conversation's peer through `profiles(${PROFILE_SELECT_COLS})`.
- Conversation-level `welcome_message` is already selected from `conversations` and mapped to `ChatConversation.welcomeMessage`.
- The profile mapper reads `quick_replies` and the institution profile's legacy `welcome_message`.
- A compatibility fallback can query legacy `members` when `conversation_members` is unavailable.

The target change must preserve ordinary profile cards and the existing authorized chat experience while removing institution settings from broad profile reads.

## Proposed RPC contract

Preferred API name: `public.get_institution_chat_settings(p_conversation_id uuid)`.

Return a single row with only:
- `conversation_id uuid`
- `institution_id uuid`
- `welcome_message text`
- `quick_replies jsonb`

Return no row (or a uniform authorization error) when the caller is not authorized. Avoid error messages that disclose whether an arbitrary conversation or institution exists.

### Required server-side authorization

The eventual implementation must:

1. Derive the caller only from `auth.uid()`; do not accept a caller/user ID parameter.
2. Reject a null authenticated identity.
3. Locate the requested conversation and require `kind = 'institution'`.
4. Require a membership row for the caller in the canonical `conversation_members` table.
5. Bind the institution profile through `conversations.institution_id`; do not accept a separate profile ID from the client.
6. Require the referenced profile to be an institution account. Whether `institution_verified = true` is required for historical/unverified institution conversations must be decided from current product rules and existing data before coding.
7. Return only the two settings fields plus the identifiers needed to associate the response with the requested conversation.
8. Apply strict input/output bounds: welcome text at most 500 characters; quick replies must be a JSON array, normalized/limited to at most six non-empty strings, each with an agreed maximum length.
9. Ensure a removed member loses access immediately on the next request.
10. Use a fixed `search_path`, schema-qualified table/function names, and a carefully reviewed function owner. If SECURITY DEFINER is required to cross the broad profile RLS policy, explicitly review owner privileges and avoid dynamic SQL.
11. Revoke EXECUTE from `PUBLIC` and `anon`; grant only to `authenticated`. Verify effective ACLs, not only migration statements.

The function must not become a generic `get_profile_settings(profile_id)` endpoint.

## Legacy membership compatibility

The client currently has a fallback from `conversation_members` to `members`. Do not silently remove it before inventorying legacy rows and callers.

Preferred migration path:
1. Snapshot both membership tables and compare conversation/user pairs and role values.
2. Reconcile missing rows into `conversation_members` using a reviewed, idempotent migration.
3. Confirm all active conversations, including legacy institution conversations, are represented in `conversation_members`.
4. Test the new RPC against migrated legacy conversations.
5. Only then remove the client fallback in a separately reviewed change.

Do not write an RPC that conditionally queries an unknown legacy schema using guessed column names. If legacy-only conversations must remain supported, define and test a deliberate compatibility function against the exact deployed table definition.

## Client integration plan (not implemented)

1. Split the current constants into:
   - `PROFILE_DIRECTORY_COLS`: ordinary/public profile card fields only.
   - `PROFILE_OWNER_COLS`: explicit self-profile fields, only for the authenticated user's own profile.
   - No general/nested profile projection containing `welcome_message` or `quick_replies`.
2. Change conversation peer hydration to use only directory/public fields.
3. For each institution conversation, call the RPC with that conversation's ID. Batch calls or a single set-based RPC may be considered later for performance, but each result must enforce the same membership boundary.
4. Map returned settings only onto the matching institution conversation/partner in memory. Ignore responses whose `conversation_id` does not match the requested conversation.
5. Prefer `conversations.welcome_message` as the welcome banner source. Use the RPC's profile welcome message only as an explicitly approved legacy fallback.
6. Keep quick-reply buttons hidden until the authorized RPC response is loaded. Do not use cached settings after logout or after switching chat accounts; clear sensitive in-memory/SWR entries on chat sign-out and account change.
7. Do not weaken UI behavior by deleting the fields before the replacement RPC is deployed and verified.

## Related profile read inventory on the development branch

The reviewed branch now uses explicit projections in:
- `discover.js`: public researcher card/search projection.
- `rank.js`: owner profile reads.
- `social.js`: owner profile read and social-card lookup.
- `src/lib/supabaseChat.ts`: directory projection is explicit, but self-profile and nested conversation peer hydration still need separation.

This is not yet a complete repository-wide proof that no wildcard or sensitive read remains. Continue a targeted scan of every `profiles` consumer and every RPC returning profile rows before any global SELECT grant/policy change.

## Required test matrix

- anon: cannot invoke RPC and cannot read institution settings from `profiles` REST.
- authenticated non-member: cannot retrieve settings for another conversation.
- authenticated member of institution conversation: receives only that conversation's settings.
- authenticated member of ordinary DM/group: gets no institution settings.
- institution account itself: own profile settings follow the owner-only path; membership rules remain explicit.
- revoked member: denied immediately after membership deletion.
- changed `institution_id`: settings follow only the current conversation binding.
- missing/null settings and malformed quick-reply JSON: safe empty UI state.
- legacy conversation after migration: authorized members retain welcome/quick-reply behavior.
- logout/account switch: old settings are not displayed or reused.
- direct REST, RPC, PostgREST schema cache, browser UI, and RLS integration tests all pass.

## Migration/release gates

- Capture current deployed policies, grants, column privileges, function definitions/owners/ACLs, and both membership schemas from a staging clone.
- Confirm `profiles` table-level and column-level SELECT grants before any broad revoke.
- Deploy the new RPC before changing client reads.
- Verify the RPC tests and UI against staging.
- Only then remove `welcome_message,quick_replies` from the nested projection and later plan the broad profile policy replacement.
- Preserve a rollback path and avoid production SQL until staging evidence is complete.

## Non-actions

- No SQL or RPC created.
- No client code changed.
- No database was started or billed.
- No production changes, merge, or deployment.
