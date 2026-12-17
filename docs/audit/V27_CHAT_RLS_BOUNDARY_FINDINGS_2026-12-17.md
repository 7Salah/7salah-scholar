# V27 Chat RLS Boundary Findings — 2026-12-17

Branch: `upgrade/v27-progressive-experience`

## Scope and evidence

Read-only review of:
- `schema.sql`
- `chat.sql`
- `supabase-chat-schema.sql`
- `docs/audit/V27_PROFILE_RLS_REMEDIATION_PLAN_2026-12-17.md`
- `src/lib/supabaseChat.ts` and `src/tabs/ChatTab.tsx`

No SQL was executed. No live database, policy, grant, or application code was changed.

## Findings

### 1. Conversation tables have membership-oriented RLS in the newer schema

`supabase-chat-schema.sql` enables RLS on `conversations`, `conversation_members`, and `messages`. Its SELECT policies use `public.is_conversation_member(...)`; public groups are additionally readable under the conversations policy. The helper is SECURITY DEFINER, checks `auth.uid()` against `conversation_members`, and the script revokes EXECUTE from PUBLIC and anon before granting it to authenticated.

This is the intended boundary for conversation rows, membership rows, and messages, subject to confirming the deployed definitions and ACLs.

### 2. The chat schema does not establish a matching private SELECT policy for profiles

The newer chat schema alters profile columns and protects selected profile updates, but it does not define a conversation-scoped SELECT policy on `public.profiles`.

The original `schema.sql` defines a broad profile SELECT policy:

```sql
create policy "read" on profiles for select using(true);
```

The prior read-only live database audit, recorded in `V27_PROFILE_RLS_REMEDIATION_PLAN_2026-12-17.md`, found two overlapping SELECT policies on `public.profiles` with `USING (true)` and role `public`. If SELECT grants cover the table, these permissive policies allow row visibility to anon and authenticated callers; RLS does not provide column-level secrecy.

### 3. Conversation membership does not currently protect institution profile settings

The client embeds `profiles(PROFILE_SELECT_COLS)` while hydrating conversation members. That projection includes `welcome_message` and `quick_replies`.

Although the related membership query is intended to be conversation-scoped, the separate broad profile SELECT policy means those columns are not protected merely by the conversation-membership policy. The public directory correctly omits these settings, but a client projection is not a server-side authorization boundary.

### 4. Legacy schema drift needs explicit treatment

`chat.sql` uses the legacy `members` table and legacy helper conventions, while `supabase-chat-schema.sql` uses `conversation_members`. The newer schema migrates legacy rows if the table exists, but the application retains a fallback to `members`. Any eventual migration must inventory both tables, their policies, grants, and actual callers before retiring the fallback.

## Security conclusion

**The conversation RLS design and profile confidentiality design are separate controls.** The repository's newer conversation policies do not neutralize broad SELECT access on `profiles`. Therefore, institution settings cannot be considered conversation-private until the broad profile read surface is replaced with reviewed public/owner/conversation-scoped access paths and tested against the deployed grants and policies.

## Required safe target

1. Public profile cards must use a fixed allowlist that excludes operational, privacy, moderation, invitation, and institution messaging settings.
2. Owner profile reads must be explicitly owner-scoped and must not become a general profile lookup.
3. Institution settings must be returned only by a conversation-authorized server-side function or equivalent protected path. It must derive the caller from `auth.uid()`, verify membership in the requested conversation, verify that the conversation is an institution conversation, and bind the settings to that conversation's institution profile.
4. Do not create a function that accepts an arbitrary profile UUID and returns its settings without membership validation.
5. The conversation's own `welcome_message` should be the preferred source of truth. Any legacy profile fallback must use the same authorization check.
6. Preserve the existing quick-reply UI until its replacement data path is implemented and integration-tested.
7. Inspect deployed `pg_policies`, table/column grants, function owners and ACLs, and both membership tables before preparing any migration. Do not apply a blanket revoke or drop broad policies based only on repository SQL.

## Required test matrix before closure

- Anonymous caller: cannot read institution settings through direct `profiles` REST queries or RPCs.
- Authenticated non-member: cannot read settings for another institution conversation.
- Authenticated member: can read only the settings for the institution conversation they belong to.
- Authenticated owner/institution account: can read its own permitted settings.
- Revoked member: loses access after membership removal.
- Public directory: still returns public profile cards without institution settings.
- Legacy conversation: behavior is explicitly tested while the legacy fallback remains.
- UI: welcome banner and quick-reply buttons work for authorized members and are absent where unauthorized.

## Status

- Repository policy review: completed.
- Prior live-audit evidence: broad profile SELECT policies were recorded; this is not a fresh live catalog capture.
- Current deployed grants/policies: not re-queried in this step.
- Code changes: none.
- SQL changes: none.
- Staging/integration/browser tests: not performed.
- Release gate: remains open. Do not describe profile confidentiality or chat settings as fully secured yet.
