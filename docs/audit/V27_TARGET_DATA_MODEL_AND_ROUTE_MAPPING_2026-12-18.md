> **حالة النقل (2026-12-21):** نُقلت هذه الوثيقة من PR #1 إلى فرع `integration/pr1-semantic-review` لقيمتها الدائمة. نموذج بيانات مستهدف لم يُنفّذ بعد؛ مرجع تصميم عند بناء تصنيف الغرف والإشراف. هي تصميم/تحذير مرجعي، لا وصف لما هو منفّذ حاليًا.

# V27 Target Data Model and Route Mapping — 2026-12-18

## Status and boundaries

Design proposal only. Branch: `upgrade/v27-progressive-experience`.
Base reviewed: `a7ca111d59b066854b417c28f9a6b22b5eb5ecab`.
Inventory report: `docs/audit/V27_BACKEND_AND_PERSISTENCE_INVENTORY_2026-12-18.md`.

No schema migration was created or applied. No production or Supabase data was read or changed. No Firebase/Storage secrets, Edge Functions, hosting settings, or deployed services were changed. This document is not approval to perform a cutover.

## 1. Existing relational foundation

`src/db/schema.ts` already defines:
- `users` keyed by internal integer ID with unique Firebase `uid`;
- `profiles` and `student_memory`, each one-to-one with users;
- `institutions` and `institution_members`;
- SQL `rooms` with host, visibility, status and scheduling fields.

Do not create duplicate profile, memory, institution, or user tables without first reconciling this schema. The existing `rooms` table is not a drop-in match for the richer legacy `NetworkStore.rooms` shape; it lacks venue, linked-item and legacy peer identity fields. A compatibility mapping and explicit data reconciliation are required.

## 2. Proposed normalized tables

Names below are proposals, not existing production objects.

### Identity and relationships

| Proposed table | Important columns / constraints | Replaces |
|---|---|---|
| `scholar_connections` | id UUID PK; requester_uid FK/logical reference to `users.uid`; recipient_uid; status CHECK pending/accepted/declined; created_at, updated_at; unique requester/recipient pair | `NetworkStore.connections` |
| `scholar_profiles` | Prefer extending existing `profiles` only after reconciling fields: handle unique, avatar/cover references, research field, verification and moderation state | `NetworkStore.profiles` |
| `institution_members` | Existing table; verify member_key semantics and role constraints before use | Institution membership |

### Rooms and collaboration

| Proposed table | Important columns / constraints | Replaces |
|---|---|---|
| `study_rooms` | Prefer extending existing `rooms`: legacy public ID/code, description, host UID mapping, visibility/status CHECKs, focus/duration, scheduled_at timestamptz, venue jsonb, linked_item jsonb | `NetworkStore.rooms` plus existing SQL room functionality |
| `study_room_messages` | id UUID PK; room_id FK; sender_uid; body; attachment jsonb; created_at; bounded body/attachment validation | `roomMessages` |
| `study_room_shared_state` | room_id PK/FK; state jsonb; updated_by_uid; updated_at; optimistic version | `roomShared` |
| `study_room_members` (optional durable membership) | room_id, uid, joined_at, role; unique(room_id, uid); do not persist transient mic/camera state as authoritative identity | Selected membership state only |

### Community

| Proposed table | Important columns / constraints | Replaces |
|---|---|---|
| `community_posts` | id UUID PK; author_uid; kind CHECK; title/body; field; DOI/video URL; media references; pinned; created_at; moderation status | `NetworkStore.posts` |
| `community_post_likes` | post_id, user_uid, created_at; unique(post_id,user_uid) | Embedded `likes[]` |
| `community_post_views` | post_id, viewer_uid or privacy-preserving dedup key, viewed_at; explicit retention and anti-abuse rules | Embedded views/viewers |
| `community_comments` | id UUID PK; post_id FK; author_uid; body; mentions jsonb or normalized mention rows; created_at | Embedded `comments[]` |

### Groups, tasks and messaging

| Proposed table | Important columns / constraints | Replaces |
|---|---|---|
| `academic_groups` | id UUID PK; creator_uid; title/field/level/university; description; visibility CHECK; invite-code hash (not plaintext); linked room ID; created_at/last_activity_at | `NetworkStore.groups` |
| `academic_group_members` | group_id, uid or explicitly modeled legacy member mapping; role; joined_at; unique(group_id, uid); ownership-proof status | Embedded `members[]` and verified link map |
| `group_membership_link_requests` | id UUID PK; group_id; requester_uid; legacy_member_id; status; requested_at/reviewed_at/reviewer_uid; unique pending request policy | Embedded membershipLinkRequests |
| `academic_group_messages` | id UUID PK; group_id; sender_uid; body; created_at | `groupMessages` |
| `academic_group_tasks` | id UUID PK; group_id; creator_uid; title/subject/due_at; challenge prompt/options; never expose correct answer in ordinary read policies; created_at/updated_at | `groupTasks` |
| `academic_group_task_progress` | task_id, uid, completion/progress, attempts, updated_at; unique(task_id,uid); server-authoritative scoring | Embedded completedBy/verifiedProgress/attemptsBy |

### Usage, feedback and waitlist

Keep this domain separate from the authenticated AI request ledger already designed for the agreed AI allowance.

| Proposed table | Important columns / constraints | Replaces |
|---|---|---|
| `search_quota_periods` | actor key (verified UID or privacy-preserving guest/IP key), UTC date, used count; unique(actor,date); atomic increment RPC | `dailyQuota` |
| `user_activity_days` | uid, activity_date; unique(uid,date); last_seen_at; derive totals where possible | `usageStore.users.activeDays` |
| `search_topic_events` | day, normalized topic, display topic, language, guest flag, created_at; 30-day retention; no UID unless justified | `searches[]` |
| `waitlist_entries` | id UUID; nullable uid; normalized email or keyed hash; language; price_choice CHECK; timestamps; unique normalized identity policy | `waitlist` |
| `product_feedback` | id UUID; topic, language, rating CHECK, bounded comment, created_at | `feedback[]` |
| `link_reports` | id UUID; topic/source title/source URL/reason CHECK/note/language/created_at; URL validation | `linkReports[]` |
| `media_upload_usage` | uid, UTC date, object count/bytes; unique(uid,date); atomic quota updates | `mediaUploadUsage` |

IP rate limiting should use a distributed atomic limiter or gateway control, not a process-local Map. Avoid storing raw IP addresses longer than operationally necessary; define hashing, rotation and retention before implementation.

## 3. Route-to-data mapping

| Existing route family | Target data | Access model to implement and test |
|---|---|---|
| `GET/POST /api/directory`, `/api/directory/:idOrHandle`, `POST /api/directory/upsert` | Existing `users` + `profiles` or reconciled `scholar_profiles` | Public fields allowlisted; upsert only own verified UID; moderation fields server-only |
| `/api/connections*` | `scholar_connections` | Participants read; requester creates/cancels; recipient responds; no client-selected sender UID |
| `/api/rooms*`, `/api/sql/rooms*` | Existing `rooms` extended + `study_room_messages` + shared state | Public/private rules; host-only delete/update; invitation/group membership checked server-side |
| `/api/community/posts*`, likes, comments, views | Community post tables | Author/moderator writes; unique likes; view abuse protection; comment ownership/moderation |
| `/api/groups*` | Group, membership, task, progress, message tables | Verified membership enforced server-side; private reads gated; challenge answer excluded from member read responses |
| `/api/account/quota` and research routes | Search quota and analytics tables | Atomic UTC quota reservation; guest/IP abuse limits; distinct from AI quota ledger |
| `/api/waitlist*`, `/api/feedback`, `/api/report-link` | Waitlist, feedback, report tables | Input validation, rate limits, admin-only aggregate/report views |
| `/api/institutions*` | Existing `institutions`, `institution_members`, durable object storage | Public read allowlist; verified admin writes; upload authorization and audit trail |
| `/api/admin/*` | Relevant domain tables | Server-verified admin allowlist; never trust client role claims |

AI endpoints and `live-voice.ts` remain governed by the separate AI quota and live-session review. Do not replace those controls as part of this schema proposal.

## 4. WebSocket and uploads are separate architecture decisions

### WebSocket

The current server uses process-local `onlinePeers`, `roomMembers`, and invite-throttle maps. SQL persistence alone does not make live signaling multi-instance safe.

Before changing hosting, choose one of:
1. a continuously running WebSocket-capable service with shared presence/pub-sub and distributed rate limits; or
2. a deliberate realtime redesign using a supported managed realtime service, with feature parity and authorization tests.

Persist durable chat and room shared state in SQL. Keep ephemeral media presence and RTC signaling transient, authenticated, size-limited, schema-validated, and rate-limited. Do not persist raw audio/video payloads in PostgreSQL.

### Uploads

Replace local `uploads/` writes with durable object storage only after choosing a provider and verifying its free-tier limits, privacy settings, signed URL support, deletion behavior, and backup/export path. Enforce file size, MIME sniffing, ownership, content scanning where available, and per-account quotas. Do not assume GitHub Pages or a local server directory is durable storage.

## 5. Data migration and cutover protocol

1. Define a versioned schema migration with foreign keys, CHECK constraints, indexes, and RLS policies.
2. Build deterministic import tooling that validates every record and emits counts, rejects, and checksums without printing personal data.
3. Test imports against synthetic fixtures and an isolated CI PostgreSQL database. Never use production as a test target.
4. Add a compatibility layer with read/write feature flags; initially keep legacy storage as source of truth.
5. Run shadow reads and compare normalized results; do not dual-write without idempotency and reconciliation.
6. Perform a separately approved backup and one-time import before cutover.
7. Switch one domain at a time; monitor errors and data parity; keep a documented rollback window.
8. Retire JSON writes only after verified backup, parity, and explicit release approval.

## 6. Mandatory tests before any production cutover

- Authorization matrix for anonymous, authenticated non-member, group member, room host, post author, moderator and admin.
- Cross-account IDOR tests for every read/write/delete route.
- Concurrent connection requests, likes, quota increments, task completion and message creation.
- Group private-message visibility and challenge-answer redaction.
- Room invitation and membership enforcement over both HTTP and WebSocket.
- WebSocket payload schema/size limits, per-action throttles, reconnect/cleanup, and two-instance presence.
- Upload ownership, MIME mismatch, oversized file, quota race, deletion and inaccessible private media.
- Account deletion across SQL, Firebase-linked data, storage and analytics with resumable retries.
- Search quota UTC rollover and guest/IP behavior; AI quota remains separately tested.
- Import/export parity, backup restore and rollback rehearsal.

## 7. No-cost constraint

Do not promise a permanently free production architecture. Free tiers have quotas and can change. Before selecting a realtime or object-storage provider, compare current free limits with expected concurrent users, message volume, upload volume and retention. No new provider, paid resource, Supabase branch, production secret, migration, or deployment is authorized by this proposal.

## 8. Immediate next engineering task

Implement only a CI/local test harness and schema proposal review first. The first code migration should be limited to one low-risk domain after tests exist; do not attempt a single large rewrite of all social features.

## 9. CI verification checkpoint — 2026-12-18

The mapping document commit `4fd132457acf75a31ebd87a7d300fb77c5dde841` was verified by GitHub Actions run `50265861583` (workflow: `V27 Build Verification (No Deploy)`). The run completed successfully.

Verified workflow steps:
- PostgreSQL 17 service container started for isolated CI use.
- Supabase public build variables were checked for presence and valid HTTPS Supabase host; values were not printed.
- `scripts/test-ai-quota-postgres.mjs` ran against the isolated CI database and passed.
- Production frontend bundle build completed without deployment.
- TypeScript static check completed.
- Local API health check and project verification tests completed.

Scope limitations:
- The PostgreSQL integration test applies and tests the AI quota migration only. It does not validate the proposed social/community/room schema in this document.
- The API check is a local CI process, not a production deployment or end-to-end test against live external services.
- This workflow does not apply migrations to Supabase production, inspect production records, or validate live WebSocket multi-instance behavior, durable uploads, backup/restore, or full account deletion.
- The successful run is evidence for this exact commit and workflow, not a release approval.

Next gate:
1. Review and resolve the stale-reservation recovery design in the AI quota ledger before release.
2. Design a versioned schema migration for one selected low-risk domain, with synthetic fixtures and isolated PostgreSQL tests in CI.
3. Add route authorization and cross-account IDOR tests for that domain before implementing cutover.
4. Keep production migrations, secrets, hosting changes, merge to `main`, and deployment blocked pending separate explicit approval.

## 10. AI quota reservation recovery — safety decision

An unresolved reserved AI request may remain after a process crash before the HTTP/WebSocket lifecycle can settle it. Automatically refunding every old reservation is unsafe: the provider may already have completed the operation while the server lost the settlement response. This is especially important for Live Voice, where the unit is committed once the provider session starts.

Recovery policy:
- Do not automatically expire/refund reservations based only on age.
- Treat an old reserved row as an unresolved outcome, not proof that the provider failed.
- Use the durable firebase_uid + request_id pair to inspect server/provider logs and reconcile the known outcome through the existing service-role-only settle_ai_request RPC: success commits; confirmed failure releases/refunds.
- If provider outcome cannot be established, keep the reservation counted and escalate for manual review rather than granting a potentially duplicate free request.
- Keep service-role credentials server-only; never expose a reconciliation endpoint to clients.
- Before release, add operational monitoring for aged reservations and a documented operator runbook with bounded access, audit logging, and privacy-safe logs.

A PostgreSQL integration test now checks that a reservation remains available for settlement from a fresh database client and that the idempotency key remains blocked after successful settlement. This verifies durable recovery capability; it does not simulate a real process kill or prove provider outcome reconciliation end-to-end.

## 11. First migration candidate review — waitlist (not implemented)

The waitlist is a bounded domain with a small route surface (`GET /api/waitlist/status`, `POST /api/waitlist`, `PATCH /api/waitlist/price`) and is a plausible first persistence pilot. It is not approved for cutover yet because it stores email addresses and permits optional/guest access.

### Existing behavior and risks found in source review
- Entries are keyed by authenticated Firebase UID when available, otherwise by a hash of normalized email; the record still stores the normalized email.
- A UID-based join can attach an existing email entry to the signed-in UID.
- The status route accepts an email query parameter when the caller is not signed in and returns whether an entry exists, its price choice, and creation date. This creates an email-enumeration/privacy risk because the caller does not prove control of that email.
- The account deletion route purges the waitlist record by UID and/or the account email from the JSON store.
- The current rate limiter is process-local and is not a substitute for proof-of-email ownership or database constraints.

### Required design before migration
1. Decide a guest-safe status flow: require a verified Firebase identity matching the stored email, or introduce a one-time email verification mechanism. Do not expose status by arbitrary email lookup.
2. Define uniqueness and linking rules for normalized email and nullable Firebase UID, including the case where a guest later signs in.
3. Define account deletion behavior and ensure it removes or anonymizes the waitlist row according to the product's retention policy.
4. Apply least-privilege database access: no client-side direct table access; server-only writes/reads, with RLS denying public/anon access.
5. Add synthetic PostgreSQL tests for duplicate guest joins, duplicate UID joins, guest-to-account linking, email collision, price-choice validation, unauthorized reads, account deletion, and concurrent joins.
6. Run route-level tests for missing/invalid Firebase tokens, verified matching identity, rate limits, and attempts to query another person's email.
7. Only after those checks pass, add a compatibility layer and compare SQL results with the current JSON behavior before any approved cutover.

Decision: waitlist is selected only as the first domain to design and test in isolation. No waitlist table, migration, route change, production query, or data import has been created or executed.

## 12. Waitlist privacy guard implementation (branch-only)

Implemented in `src/account-routes.ts`:
- `GET /api/waitlist/status` now requires a Firebase-authenticated user with `email_verified === true`; it looks up only the verified token email and UID. Arbitrary `?email=` lookup has been removed.
- `PATCH /api/waitlist/price` now requires the same verified identity and uses only the verified token email/UID; caller-supplied email is ignored.
- Guest waitlist joining remains available without a signed-in identity. A signed-in but unverified account is rejected from account-linked joining to avoid binding a UID to an unverified email.
- A guest who later verifies the same email can be linked by the existing UID/email matching logic when joining; status and price updates are then tied to the verified identity.

Added `scripts/verify-waitlist-security.mjs` and included it in `npm test` as a source-level privacy regression guard. This is not a full HTTP/Firebase emulator test; it verifies route authorization and rejects arbitrary email lookup in the relevant route code.

No SQL waitlist migration, live database access, import, production mutation, deployment, or merge was performed. The next validation gate is the V27 CI workflow (build, TypeScript, existing verification, and the new waitlist privacy guard). If it passes, the next step is an isolated PostgreSQL waitlist schema and integration-test design; it still must not be applied to production without a separate approval.
