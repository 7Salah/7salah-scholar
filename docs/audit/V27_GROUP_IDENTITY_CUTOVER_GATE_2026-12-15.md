# Group Identity Cutover Gate — V27
Date: 2026-12-15
Branch: `upgrade/v27-progressive-experience`

## Decision from the follow-up source review

No runtime code was changed in this pass. The current group creation paths are coupled to different features, and deleting the Express mirror call or switching the legacy creator to Supabase-only would break existing linked-room, task, invitation, or legacy-message behavior before those consumers are migrated.

## Confirmed create paths

### Modern ChatTab
- Calls `createStudyGroupConversation()`.
- Calls `create_study_group_chat(text, boolean)`.
- Falls back to `create_group(text, boolean)` only when the modern RPC is missing.
- Opens the returned Supabase conversation UUID.

### Legacy academic group modal (`groups.js`)
- Calls `create_study_group(ttl, subj, lvl, univ, pub)`.
- On success, best-effort calls Express `POST /api/groups` and suppresses its failure.
- Opens the Supabase UUID, while the Express request independently creates a `grp_...` group and `room_...` room.
- If Supabase creation fails, it falls back to Express-only creation and opens the `grp_...` ID.

This means the same legacy create action can create two independent group records, while later requests may refer to either ID depending on which path succeeded.

## Why a one-line removal is not a safe fix

The Express group ID is consumed by existing group tasks, group messages, invitation/membership-link flows, and linked study-room HTTP/WebSocket authorization. Removing the Express mirror would leave those legacy features without their expected group record. Conversely, removing the Supabase create path would prevent the modern chat system from seeing the group and would leave separate creation surfaces.

The correct fix is a coordinated cutover: a single server-verified, transactional, idempotent create operation returns one canonical Supabase conversation UUID, while legacy group/room/task/message records are linked by an explicit mapping and all consumers are migrated to that canonical identity.

## Required implementation sequence

1. Complete and review Firebase UID → existing Supabase profile UUID mapping; never infer a link from email or display name.
2. Add a private, unique legacy-group-to-conversation mapping with provenance and migration status.
3. Implement one authenticated server endpoint and one database transaction/RPC with an idempotency key; retries must return the same canonical UUID.
4. Update every consumer of `grp_...` and `room_...` IDs: HTTP routes, WebSocket room join, group tasks, group messages, invitations, private rooms, and both group creation UIs.
5. Preserve old IDs and records during a compatibility window; quarantine ambiguous records rather than guessing.
6. Test create retry, lost-response retry, simultaneous create, public/private join, invitation revocation, member removal, task/message history, private room access, and non-member denial.
7. Only after those tests pass, remove the best-effort dual-write path and obsolete RPC fallbacks.

## Test and environment boundary

The configured CI verifies build, TypeScript, and source-level guards, but does not provide a staging Supabase database or browser-level tests against real Firebase-issued tokens. The previously stopped experimental Supabase project must not be started merely to create staging because that could incur usage. Production remains read-only until a no-cost safe test environment and explicit approval are available.

## Result

- No application runtime code changed in this pass.
- No Supabase DDL/DML/grants/policies changed.
- No production data was migrated or deleted.
- No merge or deployment occurred.
- The next safe implementation milestone is the identity mapping and canonical-ID compatibility layer, not removal of the current dual-write call in isolation.
