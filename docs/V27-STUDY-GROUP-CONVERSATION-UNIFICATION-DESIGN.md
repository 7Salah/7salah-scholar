> **حالة النقل (2026-12-21):** نُقلت هذه الوثيقة من PR #1 إلى فرع `integration/pr1-semantic-review` لقيمتها الدائمة. تصميم لم يُنفّذ بعد: توحيد هوية مجموعة الدراسة والمحادثة ما زال مفتوحًا، والإنشاء المزدوج قائم. هي تصميم/تحذير مرجعي، لا وصف لما هو منفّذ حاليًا.

# V27 Study Group / Conversation Identity Unification Design

Status: PROPOSAL ONLY — no application code, Supabase schema, production data, or deployment changed by this document.
Target branch: `upgrade/v27-progressive-experience`
Prepared against branch head: `643331b8183a47ad5df2632a995d37cb81667469`

## 1. Problem statement

The current group-creation path can create two independent records for one user action:

1. `SC.sb.rpc("create_study_group", ...)` creates a Supabase `conversations` row and a Supabase membership row, returning a conversation UUID.
2. The browser separately calls `POST /api/groups`; the Express handler creates a second server-side group with a `grp_...` identifier and a separate room identifier.
3. The client ignores the API result and opens the Supabase conversation. The API failure is swallowed in this branch.
4. Chat messages and chat membership use Supabase conversation IDs, while server-side group features and linked-room authorization use the Express group ID.

This permits orphaned or mismatched group/chat records and divergent membership state.

## 2. Recommended target architecture

### Canonical identifier

Use the existing Supabase `public.conversations.id` UUID as the canonical identifier for a study group.

- A study group is a `conversations` row with `kind = 'group'`.
- The canonical group ID and chat conversation ID are the same UUID.
- `conversation_members` is the authoritative membership relation.
- Existing `messages.conversation_id` values and message history remain unchanged.
- A linked study room may retain its own room ID, but its relation to a group must be stored as a foreign-key-like `group_conversation_id` reference to the canonical UUID. Room access must resolve membership through that canonical group.

Rationale: the chat UI, messages, realtime subscriptions, and existing conversation foreign keys already use the conversation UUID. Making a second server-generated group ID canonical would preserve unnecessary dual identity and require rewriting or aliasing more chat paths.

### Authoritative persistence boundary

Supabase becomes the single source of truth for durable study-group metadata and membership. Express remains the trusted API boundary for Firebase-authenticated requests and for features that need server-side validation, but it must not independently create a second durable group/member record in its process-local `store.groups` collection.

The server must:
- Verify the Firebase ID token and derive the Firebase UID from the verified token, never from request-body identity fields.
- Resolve the Firebase UID to the already-linked Supabase profile UUID using a server-controlled mapping.
- Call a narrowly scoped database RPC for group creation/join and related membership mutations.
- Use the returned canonical conversation UUID for all downstream group routes.
- Query the authoritative membership source before returning private group data or allowing linked-room entry.

Do not use a browser-supplied `profile_id`, email, group title, or legacy group ID as proof of identity or membership.

### Identity bridge dependency

This design depends on the separate Firebase-to-Supabase identity plan. The current schema ties `profiles.id` to `auth.users.id` and RLS helpers use `auth.uid()`; a raw Firebase UID cannot safely replace those UUID identities. The identity bridge must be completed and validated first, or a documented trusted server-side membership bridge must be designed. Do not bypass RLS or expose the service-role key to the browser.

## 3. Transactional, idempotent create flow

1. Browser submits group details to `POST /api/groups` with a client-generated idempotency key (random opaque token; not an identity claim).
2. Express verifies Firebase authentication, validates/normalizes the payload, derives the Firebase UID, and resolves the mapped profile UUID.
3. Express calls one database RPC, passing the verified profile UUID, normalized group fields, and idempotency key.
4. Within one Postgres transaction, the RPC:
   - checks that the idempotency key has not already been used by this verified creator;
   - creates the `conversations` row;
   - creates the creator's `conversation_members` row;
   - records the idempotency result;
   - returns the canonical conversation UUID.
5. Express returns that UUID and the normalized group data. The client opens that exact ID.
6. If the response is lost, retrying with the same key returns the original result rather than creating another group.

The RPC must enforce creator/member authorization and field constraints itself. The browser must not call a second independent create path. Remove the current best-effort `.catch(() => {})` dual-write behavior only as part of a tested migration that preserves old clients safely.

## 4. Join and membership flow

- Public join and private invite acceptance must be server-verified and idempotent.
- Private invitations should be opaque, revocable, expiring tokens stored hashed; validate the token on the server and then create the membership in the same database transaction.
- Duplicate join requests return the existing membership result.
- Leaving/removing a member updates the single authoritative membership relation.
- Every API read/write, WebSocket room join, and linked-room access check must use the same canonical group UUID and authoritative membership check.
- A client-supplied `creatorId`, `userId`, or `memberId` must never grant access.

## 5. Legacy compatibility and data preservation

Before migration, take a consistent backup/export and inventory all existing group, conversation, membership, message, room, task, and invitation records.

Create an explicit mapping table for legacy Express IDs, conceptually:

- `legacy_group_id` (unique text)
- `conversation_id` (UUID referencing `conversations.id`)
- migration status / timestamps / provenance

Do not match by title, email, display name, or fuzzy similarity.

Migration procedure:
1. Export and classify every legacy server group and Supabase group conversation.
2. Match only with reliable existing references (for example, a stored conversation UUID in a server group record or a previously persisted explicit link).
3. For unmatched records, quarantine for manual/admin reconciliation; do not guess.
4. Preserve existing conversation UUIDs, messages, memberships, and room IDs.
5. Backfill canonical references and verify counts, foreign keys, and membership consistency.
6. Keep a temporary read-only legacy-ID resolver for old deep links and clients.
7. Do not delete legacy records until post-cutover reconciliation and a separately approved retention window.

If no reliable link exists for a pair, preserve both records and their histories; do not merge them based only on similar titles or creators.

## 6. Failure handling and compensation

- The create RPC is one transaction, so conversation, creator membership, and idempotency record either all commit or all roll back.
- Express must return a clear failure if the RPC fails; it must not open a partially created group.
- If ancillary room creation is a separate system, record an explicit pending state and retry/reconcile it by canonical group UUID. Do not report the linked room as ready until the room link is confirmed.
- Add a reconciliation report for orphan conversations, orphan legacy groups, dangling room links, and membership-count mismatches.
- Reconciliation must be observable and safe to rerun; it must not delete or merge data automatically.

## 7. Rollout sequence and gates

**Phase A — Read-only inventory**
- Inspect exact live DDL, RLS, grants, RPC definitions, triggers, foreign keys, indexes, and Realtime configuration.
- Inventory every server group consumer: messages, tasks, rooms, invitations, moderation, search, and notifications.
- Export counts and representative anonymized relationships. No writes.

**Phase B — Staging design**
- Build migration SQL and RPCs in a separate staging project with representative legacy data.
- Validate identity mapping and RLS using real Firebase-issued tokens.
- Add migration dry-run and reconciliation output before any data mutation.

**Phase C — Compatibility implementation**
- Add canonical ID handling and dual-read compatibility behind a feature flag on the development branch.
- Route all create/join operations through one server endpoint and one transactional RPC.
- Convert all group API and WebSocket checks to the canonical ID and authoritative membership.
- Add structured telemetry for legacy resolver hits and failed authorization.

**Phase D — Staging cutover**
- Run backup/restore rehearsal, migration dry-run, migration, count checks, and rollback rehearsal.
- Run API, browser, realtime, and WebSocket integration tests.
- Keep legacy resolution enabled until old-client usage reaches an agreed safe threshold.

**Phase E — Production approval**
- Requires a fresh backup, staging sign-off, documented rollback, maintenance window, and separate explicit user approval.
- No production SQL or deployment is authorized by this proposal.

## 8. Required tests

### API / database
- Create public and private groups; verify exactly one conversation and one creator membership.
- Retry create with the same idempotency key; verify the same UUID and no duplicate rows.
- Reuse a key under a different creator; reject it.
- Simulate RPC failure/timeout; verify no partial group and safe retry.
- Join public group twice; verify one membership.
- Accept valid private invite; reject invalid, expired, revoked, and already-consumed invite as specified.
- Verify non-member cannot read private group metadata, messages, tasks, or materials.
- Verify removed member immediately loses access.
- Verify client-supplied identity fields cannot impersonate another user.

### Rooms / realtime / browser
- Group member can enter the linked room without a second unrelated room code only when policy permits.
- Non-member is denied through both HTTP and WebSocket paths.
- Private independent rooms still require their own invitation.
- Membership revocation blocks subsequent room joins and private reads.
- Chat messages and realtime events continue to use the same existing conversation UUID.
- Mobile browser test covers create, open, refresh, join, leave, and reconnect.

### Migration / rollback
- Every legacy record is mapped, explicitly quarantined, or documented as intentionally separate.
- Conversation/message/member counts reconcile before and after.
- No message history, creator ownership, or moderation state is lost.
- Rollback restores the prior routing mode without deleting newly created or legacy history.

## 9. Cost and safety constraints

- This proposal requires no paid resource and performs no live write.
- Do not restart the paused experimental Supabase project or provision paid infrastructure.
- Do not apply SQL to the production `7salah-scholar` project during design or development review.
- Never expose Supabase service-role credentials in browser code or chat.
- Staging validation must use an available no-cost environment or remain explicitly NOT RUN.

## 10. Current decision

Recommended canonical ID: existing Supabase `conversations.id` UUID.

Recommended source of truth: Supabase conversation + membership tables, accessed through verified server-side Firebase identity and transactional RPCs.

Current status: NOT IMPLEMENTED. The dual-create defect remains a release blocker until the identity bridge, schema/RLS design, migration, compatibility layer, and required tests are completed and approved.


## 11. Follow-up route and consumer inventory (static source review)

Reviewed at branch head after the proposal commit. This is source inspection only; no runtime behavior was exercised.

### Confirmed Express-side dependencies

- `POST /api/groups` creates a separate `room_...` record and a separate `grp_...` group record, seeds the creator as a member, stores the group in `store.groups`, calls `scheduleSave()`, and returns both records.
- `GET /api/groups` lists from `store.groups`; private visibility is filtered using the Express group creator and verified-member link state.
- `POST /api/groups/:id/join-verified` mutates the Express group member list and persists it through `scheduleSave()`.
- Membership-link request/approval routes mutate `verifiedMemberLinks` and `membershipLinkRequests` on the Express group record. This legacy-account linking workflow must be preserved or explicitly replaced; it must not be silently discarded during canonicalization.
- Group task routes use the Express group ID to locate `store.groupTasks[group.id]`; progress and challenge routes also update that task store.
- Group message routes use `store.groupMessages[group.id]`. Private message reads require verified Express membership; writes require verified membership.
- The group record stores `roomId`; linked-room access must preserve this relationship while changing the group identifier.
- The Express group record is persisted through the app's network-store mechanism (`scheduleSave()`), so migration must inventory persisted snapshots and backup/restore behavior, not only live Supabase rows.

### Confirmed client-side split

- In `groups.js`, when Supabase RPC creation succeeds, the client opens the returned Supabase conversation UUID. It separately attempts `POST /api/groups` and suppresses that request's failure.
- In the fallback branch, the client opens the Express `grp_...` ID returned by `POST /api/groups`.
- Therefore the active identifier can vary depending on which branch succeeds. This is more serious than a simple unused duplicate: downstream group features may receive different ID formats depending on the creation path.
- `src/lib/supabaseChat.ts` contains a separate `createStudyGroupConversation()` path that invokes `create_study_group_chat` (with a legacy `create_group` fallback), and a `joinPublicStudyGroup()` path that invokes `join_public_group_chat` (with `join_group` fallback). These RPCs must be inventoried against the live catalog and all callers before consolidation.

### Required migration additions

Before choosing the exact schema/RPC implementation:
1. Inventory every caller of `createStudyGroupConversation`, `joinPublicStudyGroup`, `create_study_group`, `create_study_group_chat`, and `create_group`.
2. Inventory all `store.groupMessages`, `store.groupTasks`, membership-link request/link records, and room links in persisted network-store snapshots.
3. Establish whether group messages/tasks are user-visible independent histories or can be safely moved into Supabase without changing retention, ordering, permissions, and moderation semantics.
4. Add explicit migration tables for legacy Express group IDs and their child records. Keep their old IDs as stable legacy references until all API consumers have cut over.
5. Do not assume the existing Supabase `create_study_group` RPC name in the earlier audit is the only active path; source currently also references `create_study_group_chat` and compatibility fallback `create_group`. Resolve this naming/version discrepancy using live function definitions and deployed client versions before writing migration SQL.

### Updated release assessment

The proposed Supabase conversation UUID canonicalization remains a design recommendation, not an implementation decision approved against all consumers. The Express group feature set has additional durable data (tasks, group messages, legacy member links, and linked rooms) that must be accounted for. No code or database migration should be attempted until this inventory is complete and the target data ownership for those records is explicitly settled.


## 12. WebSocket and linked-room authorization dependency

A further static review of the `room:join` WebSocket handler confirms:

- The socket handler resolves a room from the process-local `store.rooms` collection (or a separate SQL-room lookup).
- It finds the linked group by searching `store.groups` for `group.roomId === room.id`.
- Private linked-room admission then calls `isVerifiedGroupMember(linkedGroup, peer.peerId)`; otherwise the user must be the room host or supply the room's invitation code.
- The HTTP room-detail path has a corresponding lookup through `store.groups` and membership check.

Consequences for canonicalization:
- It is not sufficient to update REST group endpoints or chat creation. Both HTTP room-detail and WebSocket `room:join` must resolve the same canonical group ID and authoritative membership source.
- The room-to-group relation must survive room ID translation and SQL-backed room resolution. A missing/ambiguous group link must fail closed for private rooms.
- Tests must verify member access and non-member denial independently through HTTP and WebSocket, including after membership revocation and after server restart.
- WebSocket tests must also verify that an authorized group member cannot gain access by submitting a client-supplied group ID or legacy peer ID; membership is resolved from the authenticated socket UID and server-owned room/group relation.

This remains untested in a real browser/runtime environment. The current source review does not establish that WebSocket room admission is free of race conditions or that persisted store state is consistent across multiple server replicas.


## 13. Persisted network-store and deployment durability inventory

Reviewed the branch versions of `server.ts`, `src/usage-analytics.ts`, `render.yaml`, and `.gitignore`. This is static repository inspection only; the active Render service settings, mounted volumes, live files, and backup snapshots were not accessible or changed.

### Network-store persistence

- `server.ts` resolves `DATA_DIR` from the environment, falling back to `<server directory>/.data`.
- `STORE_PATH` is `DATA_DIR/academic-network.json`; uploaded files are stored under `DATA_DIR/uploads`.
- `loadStore()` reads and parses the JSON file at process startup. If the file is absent or reading/parsing throws, it silently starts from `emptyStore()`. There is no automatic restore or quarantine path in this loader.
- `scheduleSave()` coalesces writes behind one process-local 150 ms timer, serializes the whole in-memory store to `academic-network.json.tmp`, then renames the temporary file over the target. Errors are logged; this does not provide a durable transaction, cross-process lock, replica coordination, or backup.
- The network store contains profiles, connections, rooms, room messages/shared state, posts, groups, group messages, group tasks, and media-upload usage. Therefore group membership links, task progress/challenges, messages, and room relationships are part of the same persisted JSON snapshot and must be included in any export/restore rehearsal.
- `.gitignore` excludes both `.data` and `.backups`. No committed backup/restore implementation or backup inventory was established by this review.

### Other files under DATA_DIR

- `src/usage-analytics.ts` independently persists `7salah-usage.json` under the same `DATA_DIR`, using its own process-local 150 ms debounce and temporary-file rename.
- `render.yaml` sets the service plan to `free` and documents `DATA_DIR` as an optional environment variable pointing to a mounted Render Persistent Disk. It does not declare a persistent disk resource in the manifest. The actual deployed environment variable, disk mount, and any external backup policy remain **NOT VERIFIED**.
- The repository therefore proves where the application expects durable data, but does not prove that the deployed service currently mounts persistent storage. Do not infer that existing production snapshots are safe to discard or migrate.

### Migration and operational implications

1. Obtain a read-only inventory of the active service's `DATA_DIR` value, mounted-volume configuration, file sizes/timestamps, and backup/restore points before any cutover. Do not expose file contents or secrets in chat.
2. Produce a consistent export of `academic-network.json`, `7salah-usage.json`, and the uploads directory, with checksums and a tested restore destination. Preserve the original snapshot unchanged.
3. Test malformed/missing-file startup behavior and interrupted-write recovery in an isolated environment; the current loader's empty-store fallback must not be mistaken for successful recovery.
4. Decide explicitly whether the network store remains a temporary compatibility source, is imported into durable relational tables, or is retained read-only during rollout. Do not delete or rewrite the JSON snapshot as part of a database migration.
5. The current file store is process-local and whole-file based. A multi-replica deployment would require a separate consistency design; the current implementation does not establish safe shared writes across replicas.

## 14. RPC caller and SQL-generation inventory

Reviewed the branch versions of `groups.js`, `universities.js`, `src/tabs/ChatTab.tsx`, `src/lib/supabaseChat.ts`, `supabase-chat-schema.sql`, `v19c-groups-mentors.sql`, and `99-repair-missing-features.sql`. This is source inspection, not a query of the live Supabase function catalog.

### Client call paths found

- `src/tabs/ChatTab.tsx` calls `createStudyGroupConversation()` for React chat-group creation and `joinPublicStudyGroup()` for joining a public group. This was the only caller found for those two exported helpers in the repository search.
- `src/lib/supabaseChat.ts` calls `create_study_group_chat(group_title, is_public_group)`; if the error text looks like the function is missing, it falls back to `create_group(ttl, pub)`.
- The same helper calls `join_public_group_chat(cid)`; if that function appears missing, it falls back to `join_group(cid)`.
- The legacy `groups.js` UI calls `create_study_group(ttl, subj, lvl, univ, pub)`. On success it also makes a best-effort `POST /api/groups` whose failure is suppressed, then opens the Supabase UUID. If that RPC path fails, it creates/opens an Express group through `POST /api/groups`.
- In `groups.js`, public Supabase group discovery joins through `join_group(cid)`; the Express discovery and private invite paths use `POST /api/groups/join`.
- `universities.js` also joins Supabase-backed groups through `join_group(cid)`, while legacy groups use `POST /api/groups/join`.

### SQL definitions found in the repository

- `supabase-chat-schema.sql` defines `create_study_group_chat(text, boolean)` and `join_public_group_chat(uuid)`. These operate on `conversation_members(conversation_id, user_id, role)`.
- `v19c-groups-mentors.sql` defines `create_study_group(text, text, text, text, boolean)` using `public.members(conv_id, user_id, role)`.
- `99-repair-missing-features.sql` also defines `create_study_group` using the legacy `members.conv_id` relation.
- The reviewed SQL files did not define the client fallback functions `create_group` or `join_group`. This does **not** prove those functions are absent from the live database or from every historical SQL file; it proves only that their definitions were not found in the specific schema files reviewed here.

### Confirmed schema-generation mismatch

The repository contains at least two group-RPC generations: the legacy `members.conv_id` implementation and the newer chat-schema `conversation_members.conversation_id` implementation. Their parameter names and membership relations differ. A successful source-level match of function names is therefore insufficient: the deployed RPC definitions, argument signatures, table relations, grants, RLS behavior, and dependent triggers must be inspected from the live catalog before consolidation.

### Required next inventory gates

1. Enumerate every SQL file and migration history that defines or replaces `create_study_group`, `create_study_group_chat`, `create_group`, `join_group`, and `join_public_group_chat`.
2. Capture the live function signatures and definitions, plus the live table/column identities for both `members` and `conversation_members`, without modifying them.
3. Verify which frontend entry points are active in the deployed application: legacy `groups.js`, React `ChatTab`, and university directory group joins.
4. Map each RPC result ID to its downstream consumers and verify that no path can silently switch between Supabase conversation UUIDs and Express `grp_...` IDs.
5. Keep migration SQL and application cutover blocked until the active function generation, Firebase/Supabase identity bridge, legacy data export, and rollback plan are all reconciled.

### Updated status

The persistence and RPC inventories are now documented from repository source. Live Render storage configuration, actual production JSON snapshots/backups, the live Supabase function catalog, and browser/runtime behavior remain **NOT VERIFIED**. No application code, SQL, production data, paid resource, merge, or deployment was changed by this review.


### Additional core-schema cross-check: `chat.sql`

The branch's `chat.sql` was also inspected after the first inventory update. It defines the newer `conversation_members(conversation_id, user_id, role)` relation and `messages.conversation_id`, and its `touch_conv()` trigger reads `NEW.conversation_id`. It does not define any of the group creation/join RPCs listed above. This reinforces that `chat.sql` is a core chat-schema source, while group RPC definitions are split across separate schema/repair files. The checked-in SQL files are not evidence of which exact definitions are currently deployed.


## 15. Live production Supabase read-only verification (2026-12-15)

The following checks were run against the active `7salah-scholar` Supabase project using SELECT/catalog reads only. The paused `dafaa` project was not accessed. No DDL, DML, migration, restart, or paid resource was invoked.

### Live RPC catalog

All five client-referenced group RPCs exist in `public`:

| Function | Live signature | Membership table used |
|---|---|---|
| `create_study_group` | `(ttl text, subj text, lvl text, univ text, pub boolean)` | `members(conv_id, user_id, role)` |
| `create_group` | `(ttl text, pub boolean)` | `members(conv_id, user_id, role)` |
| `join_group` | `(cid uuid)` | `members(conv_id, user_id)` |
| `create_study_group_chat` | `(group_title text, is_public_group boolean)` | `conversation_members(conversation_id, user_id, role)` |
| `join_public_group_chat` | `(cid uuid)` | `conversation_members(conversation_id, user_id, role)` |

All five are `SECURITY DEFINER`. The legacy `create_study_group` enforces a daily group-creation limit of three; `create_group` and `create_study_group_chat` do not implement that same limit. The old and new creation functions also populate different metadata and membership relations.

### Live table and membership findings

- `members` and `conversation_members` are separate ordinary tables, not aliases or views. Both have RLS enabled; neither has FORCE ROW LEVEL SECURITY enabled.
- The live `is_member(uuid)` helper checks only `members`. The live `is_conversation_member(uuid)` and `is_conversation_admin(uuid)` helpers check only `conversation_members`.
- The live trigger inventory showed no trigger on `members` that mirrors changes into `conversation_members`, and no trigger on `conversation_members` that mirrors changes into `members`. The only trigger on `conversation_members` is an update guard. Therefore the two membership stores do not automatically synchronize through a table trigger.
- At the time of this read-only check, the database contained one group conversation and two membership pairs in each table. The two sets contained the same two conversation/user pairs (zero legacy-only and zero conversation-only pairs). This is a point-in-time aggregate only; it does not prove future writes remain synchronized.
- The modern message membership helper checks only `conversation_members`. A group created through an old RPC that writes only `members` is therefore not guaranteed to satisfy the modern chat message RLS membership check. The currently matching aggregate rows do not remove this structural risk.

### Live function execution grants

- `create_group`, `create_study_group`, and `join_group` are executable by `authenticated` (and service role) but not by `anon`.
- `create_study_group_chat` and `join_public_group_chat` currently have EXECUTE granted to `PUBLIC` and `anon`, as well as `authenticated` and service role. Their bodies reject a null `auth.uid()`, but the broad EXECUTE grants still differ from the checked-in `supabase-chat-schema.sql` revokes and should be reviewed. No grant was changed during this audit.
- RLS is enabled on `conversations`, `members`, `conversation_members`, and `messages`. The live policies use separate helpers for the two membership tables; they do not create a cross-table authorization bridge.

### Live trigger and migration-history findings

- The live `messages` table currently has both `msg_touch -> touch_conv()` and `trg_touch_conversation_on_message -> touch_conversation_on_message()` AFTER INSERT triggers, alongside `messages_reply_guard` BEFORE INSERT. This confirms the duplicate message-touch trigger noted earlier. The draft repair SQL remains unapplied.
- The live `conversation_members` table has `trg_guard_conversation_member_update`; no membership synchronization trigger was found.
- The Supabase migration-history listing returned 16 recorded migrations, with the latest listed version `20261128215056` (`seed_algerian_universities`). It did not show an explicitly named group-chat RPC migration. This does not prove no SQL was applied manually or through another deployment path; the live catalog remains authoritative for current definitions.

### Updated release blockers

1. The legacy and modern group RPCs write to separate membership tables, while the modern chat membership helper reads only `conversation_members`.
2. There is no automatic membership synchronization trigger. The present matching counts are not a safe migration strategy.
3. The two modern `SECURITY DEFINER` RPCs have broader EXECUTE grants than the checked-in schema expects.
4. The legacy creation functions do not share the same daily limit or metadata behavior.
5. Before any cutover, design one authoritative membership path, verify both old and new clients against it, review function grants, and test RLS with authenticated and anonymous sessions in an isolated no-cost staging environment. Do not repair production as part of this design-only pass.

Live checks were read-only. Production data and schema remain unchanged.
