# 7Salah Scholar V27 — Security and Platform Audit (2026-12-15)

Status: STATIC REVIEW IN PROGRESS — NOT A PRODUCTION CERTIFICATION.

Scope reviewed:
- Express API routes in `server.ts`
- Firebase token middleware and optional-auth resolver
- Supabase client/chat service and ChatTab integration
- V27 build/deploy workflow definitions
- Existing group challenge/leaderboard protections
- Live Supabase catalog/function definitions via read-only queries

No production rows, schema, RLS policies, auth settings, or storage objects were changed.
No paid resources were created. No merge or deployment was performed.

## Findings requiring remediation before public launch

### P0 — Unauthenticated destructive actions and private-content access

1. `DELETE /api/rooms/:id` accepts a missing `peerId`; ownership is only rejected when a non-empty peerId is supplied. A caller can omit it and the handler deletes the room and its stored messages/material.
2. `DELETE /api/community/posts/:id` accepts a missing `userId`; the ownership check is conditional on a non-empty value. A caller can omit it and delete any post.
3. `GET /api/groups/:id/messages` and `POST /api/groups/:id/messages` do not verify group membership or authentication. Private group messages are therefore not protected by these handlers.
4. `GET /api/rooms/:idOrCode` returns room messages and shared material without checking whether a room is private or whether the caller is authorized.

Recommended fix: derive identity only from a verified Firebase token; require authentication for mutations; compare the verified UID to the stored owner/member; enforce private-group and private-room membership on every read/write path. Keep guest read-only access only where explicitly intended.

### P1 — Client-supplied identity trusted by write routes

The following handlers accept body/query IDs rather than deriving identity from a verified token:
- `POST /api/directory/upsert`
- `POST /api/community/posts`
- `POST /api/community/media`
- `POST /api/community/posts/:id/like`
- `POST /api/community/posts/:id/comments`
- `POST /api/connections/request`
- `POST /api/connections/respond`
- `POST /api/rooms`
- `POST /api/groups/:id/messages`

Examples of impact:
- Directory upsert can update public profile fields for an arbitrary supplied profile ID, even though privilege/verification flags are partly protected.
- Connection response authorization depends on a caller-supplied peerId.
- Room creation accepts caller-supplied hostId, while deletion can omit peerId.
- Community actions can be attributed to another supplied user ID.

Recommended fix: require Firebase auth for account-bound actions, bind the authenticated UID to the record, and add server-side rate limits and payload-size controls. Keep anonymous/guest content only with a distinct server-issued guest identity and explicit moderation rules.

### P1 — Chat identity is not unified

`ChatTab` receives the Firebase user but uses a separate Supabase Auth session for sign-in, sign-up, and magic links. This creates the extra chat account flow the product requirements aim to avoid.

The linked Supabase schema also has `profiles.id` as UUID with a foreign key to `auth.users.id`, while Firebase UIDs are strings. RLS and membership helpers depend on `auth.uid()`. A client-only JWT callback change is unsafe without a reviewed identity-mapping/schema/RLS migration.

Recommended fix: design and test a server-verified identity bridge while preserving existing Supabase UUID profiles and chat history. Do not match accounts by email alone. Do not apply an identity migration to production without explicit approval and a tested rollback plan.

### P1 — Supabase message trigger mismatch

Read-only inspection confirmed:
- `public.messages` uses `conversation_id`, not `conv_id`.
- `messages_reply_guard()` references `NEW.conv_id` and `m.conv_id`.
- `touch_conv()` references `NEW.conv_id`.
- The legacy `msg_touch` trigger duplicates the canonical `trg_touch_conversation_on_message` trigger.

A review-only SQL draft is stored at:
`docs/sql-review/20261215_fix_chat_message_trigger_columns.sql`

It is intentionally outside `supabase/migrations/` so it cannot be picked up as an ordinary migration by mistake. It has NOT been applied. The legacy function itself is not dropped.

### P2 — Additional hardening

- `POST /api/community/media` accepts uploads without authentication and trusts a supplied userId for ban checks; this enables anonymous storage consumption.
- `GET /api/connections` scopes results using a caller-supplied peerId.
- `GET /api/rooms` uses a caller-supplied peerId to reveal non-public rooms.
- Global JSON parser limit is 30 MB; media routes allow large base64 payloads. Add per-route limits, authenticated quotas, and file-content validation.
- CORS accepts any subdomain ending in `.github.io` and several hosting suffixes. Review exact production origins and avoid broad origin trust unless required.
- Public user-generated text/media and externally supplied media URLs need consistent moderation and URL safety review.

## Existing controls observed

- Firebase ID token verification is implemented in `requireAuth` and `resolveOptionalAuth`.
- Admin moderation routes use a verified-email allowlist check.
- The individual group challenge endpoints require Firebase authentication and verified group membership; challenge answers are rate-limited per account to five attempts and award points only once.
- Private group task endpoints require verified authentication/membership.
- Supabase browser config rejects service-role and secret keys.
- V27 has a build-check workflow that builds, runs TypeScript, starts the local API, and runs the current project verification script. It does not deploy.

## Test coverage limitation

The package's `npm test` script currently runs only `scripts/verify-universities.mjs`. The workflow's build and TypeScript checks are useful but do not exercise the security cases above, real Supabase Realtime/RLS, Firebase/Supabase account linking, media uploads, or room/group authorization end-to-end.

## Recommended next sequence

1. Fix P0 authorization gaps first, with regression tests.
2. Fix P1 identity-trust issues and add server-side rate limits.
3. Complete the Firebase-to-Supabase identity design without altering production data.
4. Review and test the chat-trigger SQL draft in a safe non-production environment when a free test environment is available; do not create paid resources.
5. Expand tests to cover private-group/room read/write denial, ownership checks, admin controls, and chat realtime.
6. Only after a clean audit and explicit approval, consider merging V27 to main and deploying.

This document records code-review findings, not proof of exploitation. No live attack tests were performed.

## V27 remediation update — 2026-12-15

The following route-level changes have now been committed to the V27 development branch (pending CI verification):

1. `DELETE /api/rooms/:id` requires Firebase authentication and compares the verified UID to the stored host ID. The client-supplied `peerId` bypass is removed.
2. `DELETE /api/community/posts/:id` requires Firebase authentication and compares the verified UID to the post author. The client-supplied `userId` bypass is removed.
3. `GET /api/groups/:id/messages` rejects invalid tokens and requires verified membership for private groups.
4. `POST /api/groups/:id/messages` requires Firebase authentication and verified group membership; sender identity and display fields come from the verified token rather than the request body.
5. `GET /api/rooms/:idOrCode` requires a valid Firebase session for private rooms and the exact private invite code; direct access by internal room ID is rejected.
6. `POST /api/rooms` and `POST /api/groups` require Firebase authentication and derive the room host/group creator ID from the verified UID.

A static regression guard was added at `scripts/verify-security-guards.mjs` and included in `npm test`. It checks that these route-level guards remain present. These are source-level checks, not end-to-end authorization tests.

Compatibility note: owners of legacy records whose stored IDs are not Firebase UIDs may need a safe account-linking path before they can delete old content. Do not weaken the new ownership checks to restore legacy behavior.

Remaining work includes server-side media signature validation and upload quotas, narrowing the CORS origin allowlist, abuse/rate controls for direct calls, and dedicated browser-level tests for WebSocket, private-room invitations, and SQL-backed rooms. Real Firebase/Supabase account-linking, RLS, Realtime, and production trigger behavior remain unverified.

These changes have not been deployed, and no production database changes were made.

## Additional remediation — 2026-12-15

The next development-branch pass added Firebase-authenticated ownership checks to:
- Directory profile upsert (profile ID is taken from the verified token; caller-supplied mismatches are rejected).
- Community post creation, media upload, likes, and comments (actor identity is the verified Firebase UID).
- Connection listing, request creation, and response (users can read only their own connections; only the recipient can accept or decline).
- Study-room listing (private rooms are visible only to their authenticated host; public rooms remain public).

The legacy global network client now attaches a fresh Firebase ID token when available. React publishing, media upload, liking/commenting, and connection request paths also attach tokens. Guest publishing and social mutations now require sign-in.

Validation completed on development-branch head `7dd69fd3f7940a0060fc7fcb13520c8fe9478be5`: GitHub Actions `V27 Build Verification (No Deploy)` succeeded. The run completed the production bundle build, TypeScript check, local API startup, and `npm test` including `verify-security-guards.mjs`. The institution write checks were skipped because PostgreSQL was not configured in CI. This does not replace browser-level or live Firebase/Supabase authorization tests. No production database changes or deployment were performed.


## WebSocket authorization review — 2026-12-15

The legacy real-time WebSocket path was also hardened:
- Initial `hello` must include a Firebase ID token verified by Firebase Admin.
- The server derives peer identity from the verified UID and loads profile attributes from the server-side profile record; client-supplied peer IDs and profile claims are not trusted.
- Unauthenticated sockets cannot send room, chat, signaling, or call messages.
- Unknown rooms are rejected; private-room joining requires the host identity or the exact invite code.
- Chat, study sync, timers, and WebRTC room signaling require active room membership.

The legacy WebSocket client now sends a fresh Firebase token in its initial hello and only flushes queued messages after the server acknowledges authentication. These protections have source-level regression assertions; real browser/WebSocket integration tests remain outstanding.

Community post view tracking now derives the viewer from a verified Firebase UID when available, or a server-generated hash of request IP and user-agent for anonymous reads. Client-supplied `viewerId` is ignored, preventing arbitrary identity spoofing in view counts.

Private room WebSocket joins now carry the same invite code used for the HTTP room lookup, while the socket server checks that code against the room record. SQL-backed open rooms are resolved by their public room code, preserving their live-room join path.

Public-group membership and task mutations were tightened as well: joining, reading task lists, creating tasks, and updating task progress now require Firebase authentication and verified membership. Client-supplied legacy user IDs are no longer accepted for those writes, and the React community UI no longer falls back to anonymous group joins.

## Additional hardening — 2026-12-15 (V27)

The latest V27 pass also:
- Replaced broad hosting-suffix CORS acceptance with exact configured origins. The default is `https://7salah.github.io`; additional production origins must be explicitly listed in `CORS_ORIGINS`. HTTP localhost origins are accepted only outside production.
- Added server-side file-signature checks for JPEG, PNG, WebP, GIF, MP4/QuickTime, and WebM uploads. A declared MIME type alone is no longer sufficient.
- Extended `scripts/verify-security-guards.mjs` with regression checks for the exact-origin CORS policy and media-signature validation.

Validation completed on V27 head `d2e555db1ca17454ad948f16fd792bb434cf7201`: GitHub Actions run [49548044351](https://github.com/7Salah/7salah-scholar/actions/runs/49548044351) succeeded, including dependency installation, production build, TypeScript check, local API startup, and project verification tests.

Still outstanding: distributed upload quotas/rate limits, tighter per-route request-body sizing, moderation and storage lifecycle controls, browser-level room/WebSocket tests, and a tested Firebase-to-Supabase identity bridge. No live database changes, merge, or deployment were performed.

## Media upload hardening follow-up — 2026-12-15

The V27 development branch now applies the following additional controls in server.ts:

- API CORS/preflight handling runs before JSON parsing.
- The general JSON request-body limit is reduced from 30 MB to 8 MB.
- The media endpoint has an isolated 36 MB JSON parser so a 25 MB decoded video can fit its base64 envelope without granting the larger limit to every API route.
- Firebase authentication runs before the larger media body parser, avoiding unauthenticated requests consuming the media parser's larger body budget.
- Authenticated media uploads are capped at 20 files and 100 MiB per Firebase UID per UTC day. The per-user counters are stored in the existing server-side network store and persisted with its normal save mechanism.
- Static regression checks now assert the parser order, authentication-before-large-body parsing, and quota enforcement.

This is a source-level control and still requires a successful workflow run on the exact final commit plus deployment-environment verification. The quota is enforced by this server's persisted network store; it is not a distributed rate limiter for multiple independent API replicas.

## Remaining release blockers

1. Firebase-to-Supabase identity unification remains design-only. Chat still offers a separate Supabase Auth flow. The UUID profile schema and auth.uid()-based RLS mean a client-only token swap is unsafe.
2. The reviewed chat-trigger SQL repair remains unapplied and untested in a staging project. Production database changes are explicitly out of scope without a backup, staging validation, rollback plan, and separate approval.
3. Browser-level tests for private room invitations, WebSocket membership, Supabase RLS/Realtime, and chat account linking remain outstanding.
4. Broader API abuse controls and storage lifecycle/moderation policies need a deployment-specific design; the media daily quota does not replace a distributed rate limiter.
5. The latest V27 commits need a final CI result on their exact head SHA. The most recent successful full workflow observed before the final parser-order adjustment was on an earlier commit.

## Administrator bootstrap and SQL reference follow-up — 2026-12-15

A further P0 issue was found in the institutions administrator bootstrap route: when ADMIN_PASSCODE was unset and no SQL administrator existed, any authenticated account could claim the first administrator role. The V27 branch now blocks that path unless the caller has a verified email accepted by the configured/built-in admin allowlist. A configured ADMIN_PASSCODE remains an alternative bootstrap gate. The security regression script now asserts the allowlist guard and the already-claimed check. The .env.example warning was updated to match the actual behavior.

The legacy chat.sql reference was also synchronized with main's current conversation_id / conversation_members schema so it no longer documents the older conv_id-only layout. The V27 supabase-chat-schema.sql was deliberately retained because it contains additional column-level restrictions, protected institution-only message types, and explicit function EXECUTE grants that are not present in the main copy. No SQL was applied to Supabase.

CI verification on V27 head 8f00ffb04950cdd9c38a48a182fbcfa076ee46be completed successfully: dependency installation, Supabase build-variable validation, production build, TypeScript check, local API startup, and npm test (including the security route guards) all passed.

Still not verified: the deployed API host's live health/database status, real browser behavior against Firebase/Supabase, the staging execution of the chat trigger repair, and a tested Firebase-to-Supabase identity bridge. These remain release gates.

## Private group room access and direct-call invitation throttle — 2026-12-15

The V27 branch now allows a Firebase-authenticated user who is a verified member of a private academic group to retrieve and join that group's linked private study room without a second, separate room code. The check is applied in both the room-detail API route and the WebSocket room-join handler. Standalone private rooms continue to require their room invitation code; the room host remains permitted.

Direct 1:1 call invitations now have a per-verified-account process-local throttle: up to five invitation events per ten-minute window, with a client-visible rate-limit notice. Self-directed calls are rejected. This is a basic abuse barrier only; it is not a distributed rate limiter and does not replace broader call authorization, block/report controls, or production abuse monitoring.

Verification on commit 8f7967f8b2e47b4f5684c80f2af38f3253ed2f23: GitHub Actions run 49565471228 (V27 Build Verification — No Deploy) completed successfully. Production bundle build, TypeScript static check, local API startup, and project verification tests passed. The workflow did not deploy.

Still not verified: real-browser tests of private group membership through Firebase/WebSocket, multi-replica rate-limit behavior, Supabase group/conversation identity linkage, Supabase RLS/Realtime behavior, production API health, and staging execution of the chat-trigger repair. The separate Supabase conversation and server-side group creation paths still require a deliberate identity/linkage design before release certification.


## Newly confirmed release blocker — dual study-group creation paths (2026-12-15)

A focused review of `groups.js`, `server.ts`, `99-repair-missing-features.sql`, and `src/lib/supabaseChat.ts` confirmed that group creation currently writes two independent records:

- `SC.sb.rpc("create_study_group", ...)` creates a Supabase `conversations` row and a Supabase `members` membership row, returning the conversation UUID.
- The same client then separately calls `POST /api/groups`; the Express handler independently generates a `grp_...` group ID and a separate room ID. The client ignores this API response and opens the Supabase conversation using the RPC UUID. The API request failure is swallowed with `.catch(() => {})`.
- Server-side community tasks, verified membership, group messages, and linked-room access use the Express group ID, while the chat UI uses the Supabase conversation ID. No durable, authoritative mapping or atomic creation/join flow is established by these paths.

This can leave a Supabase chat conversation without a corresponding API group, or create two records that the application cannot reliably associate. Membership changes can likewise diverge between Supabase `members`/`conversation_members` and the server's `store.groups[].members`.

**Release status: NOT FIXED.** Do not attempt to repair this by matching group titles, emails, or client-supplied legacy IDs. A safe resolution requires an explicit canonical group/conversation identifier, a server-verified Firebase-to-Supabase identity bridge (or a documented separate membership bridge), idempotent creation/join semantics, and failure compensation/reconciliation. Existing group and chat history must be preserved. No Supabase schema or production data was changed during this review.

CI run 49565823590 (run 154) passed on commit 854e0fe9f1bd2334a9779975136e8e56652a375f. That run verifies build, TypeScript, local API startup, and the current source-level/project tests; it does not exercise the dual-write failure or identity mismatch end-to-end.


## Direct-call authorization hardening — 2026-12-15

Direct 1:1 WebSocket signaling now requires an accepted academic connection between the verified sender UID and target UID for every direct-call message type (invite, accept, decline, offer, answer, ICE, media state, and bye). Unconnected/self targets are rejected and the client receives a localized notice. The existing five-invitations-per-ten-minute per-process throttle remains in place. This reduces unsolicited signaling but is not a distributed abuse-control system and does not replace user block/report features or browser-level tests.

Source-level regression assertions were added for the accepted-connection check and client notice. CI on the exact commit is pending; no production deployment or database change was made.
