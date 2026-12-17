# V27 Chat SQL generation compatibility check — 2026-12-17

Branch: `upgrade/v27-progressive-experience`
Reviewed: `chat.sql`, `moderation.sql`, `v19c-groups-mentors.sql`, and current chat/group call sites.
Source-only review; no SQL executed and no database changed.

## Confirmed repository-level incompatibility

The chat schema script defines the newer conversation model:
- `conversation_members.conversation_id`
- `messages.conversation_id`
- message insert policy checks `is_conversation_member(conversation_id)`
- `touch_conv()` updates the parent conversation through `NEW.conversation_id`

The moderation script still targets the legacy model:
- `can_send(cid)` calls `is_member(cid)`
- joins `members.conv_id`
- replaces the message insert policy using `can_send(conv_id)`
- `start_dm(other)` reads and writes `members.conv_id`

The group/mentor script also writes group creators to legacy `members`, while the newer chat schema authorizes membership through `conversation_members`.

These scripts therefore describe incompatible generations unless a separate compatibility layer, legacy columns, views, or synchronization triggers exist. The reviewed scripts do not establish such a complete compatibility layer. The currently recorded live-schema audit also found `messages.conversation_id` rather than `conv_id` and a trigger mismatch in a separate deployed function; confirm the exact deployed catalog before applying any fix.

## Consequences to verify in staging

1. Applying `moderation.sql` after the newer chat schema may fail when creating the policy that references `messages.conv_id`, if that column is absent.
2. Even if both membership tables exist, a group creator inserted only into `members` may not satisfy policies/functions that consult `conversation_members`.
3. Direct messages created through `start_dm` may be invisible or inaccessible to newer chat reads if membership is not mirrored.
4. Storage and call-signal policies that use legacy `is_member` / `can_send` may authorize a different membership set from message RLS.
5. Replacing only one function or policy risks breaking the older UI paths that still call the legacy RPC family.

## Safe remediation sequence

1. Capture a staging schema snapshot and inventory columns, constraints, triggers, policies, table grants, function owners, SECURITY DEFINER flags, search_path, and effective EXECUTE ACLs.
2. Select one canonical membership model and define a transactional compatibility/migration plan; do not drop `members` or legacy columns before every caller and policy is migrated.
3. Version the RPC rollout where return types or client contracts differ; update client callers in the same staged release.
4. Test direct-message creation, group creation, discovery, join, membership visibility, send/read, block enforcement in both directions, unread counts, leave, storage access, and call signaling for anon and authenticated roles.
5. Only then prepare a reviewed migration with rollback and explicit postconditions.

## Limitations

This report does not assert that every deployed path currently fails. It documents incompatible source generations and known live-schema observations that require reconciliation. No production SQL, staging SQL, browser test, or end-to-end test was performed. No merge or deployment is authorized.
