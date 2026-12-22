> **حالة النقل (2026-12-21):** نُقلت هذه الوثيقة من PR #1 إلى فرع `integration/pr1-semantic-review` لقيمتها الدائمة. جرد خادم وتخزين مع تحذير قائم: مخزن الشبكة ملفيّ وحدود المعدل في الذاكرة، لا يصلحان لعدة نسخ خادم. هي تصميم/تحذير مرجعي، لا وصف لما هو منفّذ حاليًا.

# V27 Backend and Persistence Inventory — 2026-12-18

## Scope and safety boundary

Branch reviewed: `upgrade/v27-progressive-experience`
Reviewed head: `a7ca111d59b066854b417c28f9a6b22b5eb5ecab`

This is a source-level inventory of the route registration and persistence mechanisms in the files listed below. It is not a complete handler-by-handler security audit, runtime integration test, production data inventory, or deployment verification.

No production database, Firebase project, storage bucket, secrets, hosting configuration, or deployed service was modified. No migration was applied. No merge to `main` or deployment was performed.

## 1. Express HTTP API inventory

The reviewed source registers these route families:

| Area | Route family / representative endpoints | Current source |
|---|---|---|
| Health and maps | `GET /api/health`, `GET /api/maps/config` | `server.ts` |
| SQL-backed student data | `/api/sql/me`, `/api/sql/profile`, `/api/sql/memory`, `/api/sql/companion`, `/api/sql/rooms` | `server.ts`, `src/db/users.ts` |
| Directory and connections | `/api/directory`, `/api/connections` | `server.ts` |
| Study rooms | `/api/rooms` and room detail/create/delete routes | `server.ts` |
| Community | posts, views, likes, comments, influencers, media upload | `server.ts` |
| Groups | group CRUD/join, membership-link requests, tasks, progress, challenges, leaderboard, messages | `server.ts` |
| Account and waitlist | auth email check, quota, account sync/deletion, waitlist status/join/price | `src/account-routes.ts` |
| Feedback and reports | feedback submission, broken-link reports, admin metrics | `src/account-routes.ts` |
| Research assistant | brief, rewrite-level, follow-up, study-plan | `src/research-api.ts` |
| AI services | status, web grounding, research, analyze, flashcards, maps grounding | `ai-research.ts` |
| Institutions | institution listing/details/geo/facets/join and admin management/media/import | `src/institutions-api.ts` |

The exact route registrations remain in the source files; this table groups them by product area rather than asserting that every handler has passed runtime testing.

## 2. Persistence inventory

### A. File-backed network store in `server.ts`

The server loads and persists `.data/academic-network.json`. The store contains:

- `profiles`
- `connections`
- `rooms`
- `roomMessages`
- `roomShared`
- `posts`
- `groups`
- `groupMessages`
- `groupTasks`
- `mediaUploadUsage`

Writes use a delayed process-local save timer and a temporary file followed by rename. This is not a safe shared persistence layer for multiple server instances, and data durability depends on the host providing persistent writable disk. It must not be treated as a reliable production database.

### B. File-backed usage and analytics in `src/usage-analytics.ts`

The module loads and persists `.data/7salah-usage.json`. It contains:

- user activity and active-day history;
- per-day quota counters;
- topic-search history;
- waitlist entries;
- feedback;
- broken-link reports.

The same module also keeps IP rate-limit buckets in process memory. The file-backed records and in-memory rate limits need separate migration/operational designs. The research API calls this module for search quota and IP limiting. This search quota is distinct from the agreed authenticated AI quota ledger and must not be silently merged with it.

### C. SQL-backed data

`src/db/schema.ts` defines Drizzle/PostgreSQL tables, including users, profiles, student memory, study rooms, and institutions. `src/db/users.ts` uses these tables for account/profile/memory and SQL study-room operations.

This demonstrates that the codebase already has a PostgreSQL persistence path, but does not prove every Express feature has been migrated to it or that the runtime database URL points to the intended Supabase project.

### D. Filesystem uploads and static data

The Express server uses local upload directories for community and institution media. Institution routes also reference compiled/geographic data files. Local media writes require persistent storage, backup, authorization, and cleanup policies; GitHub Pages cannot provide these server-side filesystem semantics.

## 3. WebSocket and live-session inventory

The server uses the `ws` package and maintains online peers and room membership in process-local maps. Observed message types include:

- authenticated `hello`;
- room join/leave and media presence;
- RTC offer/answer/ICE;
- room chat and study synchronization;
- room timer;
- direct-call invite/accept/decline and call signaling/media/bye.

The current in-memory presence and room maps are not shared across replicas. WebSocket signaling therefore needs a persistent always-on WebSocket-capable service or a deliberate redesign around a supported realtime service. GitHub Pages cannot host this server.

Live voice is registered separately through `live-voice.ts` and also requires a server-side session endpoint.

## 4. Migration priorities and target disposition

| Priority | Current dependency | Required disposition before retiring Express/local disk |
|---|---|---|
| P0 | Network store: profiles, connections, posts, groups, tasks, room/group messages | Design normalized SQL tables, constraints, indexes, ownership rules, RLS/service-role boundaries, and compatibility APIs |
| P0 | Usage JSON: activity, search quota, waitlist, feedback, reports | Design separate durable tables and atomic quota/rate-limit operations; preserve retention and account-deletion behavior |
| P0 | Community/institution uploads | Choose durable object storage and define signed upload/download, MIME/signature validation, quotas, deletion, and backup |
| P0 | WebSocket room and call signaling | Keep on a WebSocket-capable service or redesign; define cross-instance presence, authorization, rate limits, reconnect and cleanup |
| P1 | SQL student profile/memory/rooms | Verify existing schema, migrations, auth identity mapping, RLS and production project alignment |
| P1 | Research and AI endpoints | Decide Edge Function versus server route per dependency; retain Firebase token verification, server-only secrets and quota reserve/settle/refund semantics |
| P1 | Institution admin media/import | Move file writes to durable storage; preserve verified admin authorization and auditability |
| P1 | Account deletion | Implement a resumable cross-system deletion workflow with pagination, retries and completion tracking before claiming full deletion |

## 5. Existing review findings that remain release gates

The repository already contains focused source reviews documenting:
- Firestore saved-brief rules mismatch and incomplete/non-atomic account deletion;
- process-local WebSocket membership/presence and missing per-action throttles;
- the need for runtime tests of WebSocket payload limits and signaling compatibility;
- local filesystem persistence dependencies for uploaded media;
- the AI quota reservation crash-recovery gap (stale `reserved` allocations have no lease/expiry/reconciliation path).

These findings are not resolved merely by choosing GitHub Pages. They require their own fixes and tests.

## 6. Recommended architecture

- GitHub Pages: static Vite frontend only.
- Supabase PostgreSQL: durable relational application data and atomic quota ledgers, with reviewed RLS and narrowly scoped service-role operations.
- Supabase Edge Functions: only request/response functions compatible with the Edge runtime and its limits.
- Separate always-on WebSocket-capable backend: only if the existing real-time room/call features are retained in their current architecture.
- Durable object storage: community/institution uploads.
- Firebase Authentication: retain as the identity provider until a separately reviewed identity migration is approved.

A no-cost target cannot be guaranteed until expected traffic, storage, realtime usage, and provider free-tier limits are checked. Do not disable the current backend or Cloudflare integration until its actual production role is established and every dependent route has a tested replacement.

## 7. Next safe implementation sequence

1. Produce a table-level target schema and route-to-table mapping for the JSON-backed network and usage stores.
2. Add migration scripts and automated tests on an isolated local/CI PostgreSQL instance only; do not point tests at production.
3. Add compatibility reads/writes behind feature flags and test data parity before cutover.
4. Design storage and WebSocket hosting separately; do not replace them with GitHub Pages.
5. Verify account deletion, quotas, authorization, upload lifecycle, and multi-instance behavior.
6. Only after all release gates pass, prepare a deployment plan for explicit approval.

## Source files reviewed

- `server.ts`
- `src/usage-analytics.ts`
- `src/db/index.ts`
- `src/db/schema.ts`
- `src/db/users.ts`
- `src/research-api.ts`
- `src/account-routes.ts`
- `src/institutions-api.ts`
- `ai-research.ts`
- `live-voice.ts`
- `docs/audit/V27_GROUPS_ROOMS_WEBSOCKET_AUTHORIZATION_REVIEW_2026-12-17.md`
- `docs/audit/V27_FIRESTORE_ACCOUNT_UPLOAD_WEBSOCKET_REVIEW_2026-12-17.md`
- `docs/audit/V27_WEBSOCKET_IDENTITY_PAYLOAD_SECURITY_REVIEW_2026-12-17.md`
