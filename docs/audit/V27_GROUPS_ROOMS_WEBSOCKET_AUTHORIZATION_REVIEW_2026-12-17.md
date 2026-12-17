# V27 Authorization, Groups, Rooms & WebSocket Review — 2026-12-17

## Scope
Source-level review of `server.ts`, `groups.js`, `rooms.js`, and the existing static security-guard script. This review does not access or modify a live database, production environment, or deployment.

## Confirmed issue fixed on this branch

### Group task progress response exposed private challenge internals
- Route: `POST /api/groups/:id/tasks/:taskId/progress`.
- Before the fix, the route returned `res.json({ task })` after updating completion.
- A task can contain `challenge.correctOptionIndex`, `challenge.attemptsBy`, `challenge.createdBy`, and `verifiedProgress`. Returning the entire object disclosed the answer key and internal per-user progress/attempt data to any verified group member who could update progress.
- The response now follows the same redacted contract as the task-list route: challenge answer, challenge author internals, attempt counters, and the verified UID progress map are omitted. Safe summary fields are returned instead.
- A regression assertion was added to `scripts/verify-security-guards.mjs` to prevent restoring the raw task response.
- Code commit: `cc00fb7fb0301e97d9114a56938b320ca5eda4cd`.
- Regression-test commit: `0f2fbadf0814638246101950c0ccc5289af378d6`.

## Controls confirmed in source
- Admin moderation routes reviewed in this scope require a verified Firebase identity and an email accepted by the configured admin allowlist. Admin actions are not authorized by a client-supplied role or ID.
- Group creation derives creator identity from the verified token. Task read/write, progress, challenges, leaderboard, and private-group messages require verified group membership.
- Group message creation derives sender identity and display metadata from the authenticated user, not request-body identity fields.
- Private group messages require verified membership. Private study-room HTTP and WebSocket joins require host status, linked-group membership, or the room invitation code.
- Room deletion checks the authenticated host UID.
- Direct calls are restricted to accepted academic connections; invitation attempts have a per-account process-local throttle.
- WebSocket room signaling, chat, shared material, timer, and media-presence actions check that the sender has joined the relevant room.

## Remaining risks / verification gaps

### WebSocket message size and action throttling
- The WebSocket server is constructed with `new WebSocketServer({ noServer: true })`; no explicit application-level message-size limit is configured at this construction site.
- Room chat accepts arbitrary object-shaped `attachment` data and forwards RTC signaling payloads without a schema/size check in the inspected handler. Room join, chat, study sync, and signaling actions have no per-account rate limiter in these handlers.
- This is an abuse/availability risk, not evidence of an authorization bypass. Before production scaling, add bounded message size, strict payload schemas, and per-user/action throttles, then test with representative SDP/ICE and attachment payloads so valid collaboration remains compatible.

### Public group read semantics
- Public group messages are readable without authentication by design in the current route; private group messages are gated by verified membership. Confirm that public groups are intended to expose their message history to anonymous visitors. If not, require authentication and membership for all group message reads.

### Membership-link requests
- Any authenticated user can request a link to a legacy member record; duplicate requests by the same UID are blocked, and only the creator can review. Approval is deliberately disabled with `409 LEGACY_OWNERSHIP_PROOF_REQUIRED` until independent ownership proof exists. Consider throttling request creation to reduce nuisance requests.

### Operational limitations
- In-memory WebSocket membership, online presence, and rate-limit maps are process-local and are not shared across replicas.
- No live browser, staging integration, load/abuse, or multi-instance tests were run in this review.
- The existing static security script is a source-pattern guard, not a substitute for runtime authorization tests.

## Status
- The identified task-answer disclosure is fixed on the development branch and has a regression assertion.
- CI for the latest commits must pass before treating the code change as verified.
- No database migration, live database write, deployment, or merge to `main` was performed.
