# V27 Chat Settings Boundary Review — 2026-12-17

Branch: `upgrade/v27-progressive-experience`

## Scope
Read-only review of `src/lib/supabaseChat.ts` and `src/tabs/ChatTab.tsx`. No application code, database objects, policies, or production settings were changed.

## Findings

1. `PROFILE_DIRECTORY_COLS` is the public directory projection and excludes `welcome_message` and `quick_replies`.
2. `PROFILE_SELECT_COLS` adds both institution settings to the directory fields.
3. `fetchMyChatProfile(userId)` uses `PROFILE_SELECT_COLS` for the signed-in user's own profile. This is an owner/self-profile read and is functionally distinct from reading another institution's settings.
4. `fetchMyConversations(userId)` first obtains the user's conversation IDs from `conversation_members` (with a legacy `members` fallback), then embeds `profiles(${PROFILE_SELECT_COLS})` for membership rows in those conversations.
5. Conversation-level `welcome_message` is already selected from the related `conversations` row and mapped to `ChatConversation.welcomeMessage`. If it is empty, the mapper falls back to the institution partner profile's `welcomeMessage`.
6. The chat UI derives structured quick-reply buttons from `activePartner.quickReplies` and renders them only for institution threads. Removing `quick_replies` from the nested profile projection without replacing this data path would remove that feature.
7. The directory query does not need institution welcome/quick-reply settings and already excludes them.

## Security and compatibility implications

- The current nested member/profile query is scoped to conversation IDs obtained for the signed-in user, but the actual effective authorization depends on the live RLS policies on both `conversation_members` (or legacy `members`) and `profiles`. Repository code alone cannot prove the live policy behavior.
- A client-side filter or a narrower SELECT list is not an authorization boundary.
- The existing legacy-members fallback means a replacement authorization design must explicitly account for whether legacy conversations remain supported.
- Keep the existing UI behavior until an authorized replacement data path has been implemented and tested.

## Recommended target design (not implemented)

1. Keep public directory profile data separate from institution settings.
2. Keep self-profile settings in a clearly named owner-only read path.
3. Fetch institution quick replies through a narrowly scoped server-side RPC or equivalent protected endpoint. It must derive the caller from the authenticated database session, verify that the caller is a member of the requested conversation, verify that the conversation is an institution conversation, and return only the required settings for that institution.
4. Prefer the conversation's own `welcome_message` as the source of truth. If the profile fallback remains necessary for legacy data, retrieve it through the same authorized conversation-scoped path.
5. Do not expose a function that accepts an arbitrary profile UUID and returns settings without validating the caller's membership and authorization.
6. Before rollout, test authenticated conversation members, non-members, anonymous callers, legacy conversations, empty settings, and revoked membership. Verify the current RLS policies and function ownership/EXECUTE grants in staging first.

## Status

- Code review: completed for the identified read paths.
- Code changes: none.
- Database/RLS validation: not performed; no staging database was available in this review.
- Integration/browser tests: not performed.
- Release readiness: this item remains open until the protected settings path and its authorization tests are implemented.
