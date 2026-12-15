# V27 Group Authorization Consumer Review

Date: 2026-12-15
Branch: `upgrade/v27-progressive-experience`
Scope: source review only; no runtime code or database changes.

## Confirmed request paths

- `POST /api/groups/:id/join-verified` derives the joining identity from the verified Firebase token (`req.user.uid`). Private groups require the invite code. It adds a Firebase UID as a separate member and does not rewrite legacy member rows.
- `POST /api/groups/join` also derives the identity from `req.user.uid`; the request-body `userId` is not used as the authority. Private groups require a matching invite code.
- Membership-link requests reject a missing legacy member, duplicate account links, duplicate legacy membership links, and duplicate pending requests for the same UID in the group.
- Membership-link request listing and denial are restricted to the verified group creator.
- Membership-link approval currently returns `409 LEGACY_OWNERSHIP_PROOF_REQUIRED` without changing membership. This is an intentional safety stop, not an incomplete approval operation to bypass.
- Task listing/creation, progress, challenges, leaderboard, and private group message writes check `isVerifiedGroupMember(group, uid)`.
- Private group message reads resolve optional Firebase auth and reject invalid tokens; unauthenticated readers are denied for private groups. Public group message reads remain public by design.
- The WebSocket `hello` handshake verifies the Firebase ID token with Firebase Admin and replaces the peer identity with the decoded UID before accepting room operations. Private linked-room admission checks the linked group against that authenticated peer UID or requires the room invitation code.

## Identity and persistence dependencies

- Legacy group membership, membership-link maps/requests, group tasks, group messages, and room links are persisted in the Express network store.
- Group tasks/messages are keyed by the legacy Express group ID, so a canonical UUID cutover must preserve a durable mapping and migrate or alias child records.
- The current group membership bridge is per-group: `verifiedMemberLinks[firebaseUid] -> legacyMemberId`. It must not be mistaken for a global Firebase-to-Supabase profile mapping.
- The Supabase chat identity model remains separate: UUID profile IDs, UUID foreign keys, and `auth.uid()`-based policies. A Firebase UID must not be substituted directly for those UUIDs.

## Safety observations

1. No source-level evidence in this review justifies removing the Express group store or changing the canonical group ID immediately.
2. Do not enable membership-link approval until independent proof of control over the legacy identity exists.
3. Do not infer identity ownership from email, display name, client-supplied IDs, or a group creator's approval alone.
4. Do not change the WebSocket identity flow without integration tests for invalid tokens, reconnects, private room invitations, linked-group members, and non-members.
5. The existing public/private group distinction must be preserved during any API consolidation.

## Remaining validation

- Add automated tests for every request path listed above, including spoofed body IDs and membership-link conflict cases.
- Add WebSocket integration tests proving invalid or missing Firebase tokens cannot join rooms and non-members cannot enter private linked rooms.
- Exercise persisted-store migration against representative snapshots, including groups with messages, tasks, membership links, and linked rooms.
- Verify idempotency and retry behavior before replacing the dual creation path.
- Run a full CI verification on the exact resulting commit after any future code change.

## Result

This review is documentation-only. No source code, Supabase schema/data/grants, Firebase claims, production settings, or deployment targets were changed. The group identity cutover remains blocked pending the validation above.
