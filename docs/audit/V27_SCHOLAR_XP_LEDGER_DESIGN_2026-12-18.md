> **حالة النقل (2026-12-21):** نُقلت هذه الوثيقة من PR #1 إلى فرع `integration/pr1-semantic-review` لقيمتها الدائمة. تصميم دفتر XP غير موصول بعد؛ مسودة SQL المرافقة لم تُنقل وتُعاد توليدها ترحيلًا رسميًا مختبرًا عند التنفيذ. هي تصميم/تحذير مرجعي، لا وصف لما هو منفّذ حاليًا.

# V27 Scholar XP Ledger — Design and Verification

**Status:** candidate schema + isolated PostgreSQL tests; not a production migration.

## Why this change is needed

The current product has two different XP paths:
- server-computed community XP derived from the legacy JSON-backed network store;
- client-side XP persisted in browser storage under the key 7s_game.

The browser path is not authoritative, is not cross-device, and must not be copied into a trusted balance. The existing server calculation also does not cover all study activities. This design creates a durable ledger without pretending those missing activity sources are already verified.

## Candidate data model

| Table | Purpose |
|---|---|
| scholar_xp_events | Unique source-event claim with an awarded/rejected outcome; prevents replay even after a cap denial. |
| scholar_xp_daily_activity | Per-user, per-UTC-day counts and earned points by activity type. |
| scholar_xp_daily_totals | Per-user daily aggregate and serialization row for atomic cap enforcement. |
| scholar_xp_balances | Durable total XP balance for fast profile reads. |

The candidate SQL is in docs/audit/sql/scholar_xp_ledger_candidate.sql. It is deliberately outside supabase/migrations; the Supabase CLI migration-generation step is still required before a formal migration is committed.

## Award rules in this candidate

| Verified server event | Points | Daily event cap |
|---|---:|---:|
| Research saved | 5 | 6 |
| Quiz completed | 15 | 6 |
| Study deck completed | 8 | 3 |
| Community post created | 10 | 3 |
| Community comment created | 3 | 10 |
| Study room created | 15 | 2 |
| Study session completed | 10 | 4 |
| Review completed | 1 | 100 |
| Challenge completed | 20 | 3 |

Hard ceiling: **150 XP per UTC day**. Rewards are all-or-nothing; an event that would exceed the ceiling earns zero. The server supplies a stable source ID; the database enforces uniqueness by Firebase UID, event type, source type, and source ID.

The candidate preserves the existing quiz point/cap rule (15 XP, six per day) and review rule (1 XP, 100 per day); the other event mappings are candidate server-side rules and must be approved against product behavior before rollout. The allowlist and point values live inside PostgreSQL, not in client payloads. The RPC does not accept points or a client timestamp. The Firebase UID must come from the already-verified server authentication middleware. Only service_role may execute the RPC; its secret must remain server-side.

## Atomicity and access control

- A per-user/day row is locked FOR UPDATE before cap checks and writes.
- The daily activity counter and daily total are changed in the same database transaction as the ledger insert and balance update.
- A repeated source event returns duplicate_event without changing the balance, including a duplicate that races across a UTC-day boundary. Cap-denied source events are retained as rejected claims, so retrying the same source on a later day cannot earn points. Cap-denied source events are retained as rejected claims, so retrying the same source on a later day cannot earn points.
- RLS is enabled on all four tables. anon, authenticated, and PUBLIC receive no table or function privileges. The server's service role receives only the operations needed by the RPC.
- Functions use invoker privileges and an empty search_path; all application tables are schema-qualified.
- No browser or guest award endpoint is part of this design.

## Integration boundary — not yet wired

This candidate must not be connected to UI award calls until each event is emitted after its source operation is verified by the server. In particular:
- quiz/deck/review/challenge events need server-verifiable completion records;
- research events need a durable server-owned research record or stable source ID;
- community posts/comments/rooms currently use the legacy network store, so a durable source record and migration path are needed before awarding from those routes;
- study-session completion needs a server-owned session state and anti-replay completion transition.

Do not award XP from a client-provided event type, points, source ID without validating the underlying record, or any browser storage value.

## Test plan

scripts/test-scholar-xp-postgres.mjs applies this candidate only to the disposable PostgreSQL service in GitHub Actions. It checks:
1. one valid award and durable summary;
2. duplicate event idempotency;
3. per-activity daily cap;
4. hard 150 XP UTC-day cap;
5. simultaneous duplicate submissions;
6. simultaneous attempts near the daily cap;
7. source/event allowlist enforcement;
8. denial of table reads and RPC execution by anon.

The workflow uses a fresh PostgreSQL 17 service container and does not receive production database credentials.

## Release gates

1. Isolated PostgreSQL XP tests pass.
2. Formal migration is generated with the installed Supabase CLI and reviewed; no manual production SQL execution.
3. Add server-side event adapters one domain at a time, each backed by a durable source record and integration tests.
4. Compare ledger summaries with verified source records in shadow mode; do not import legacy browser XP.
5. Verify Firebase UID mapping, service-role project alignment, RLS/advisors, backup and rollback procedure.
6. Only after explicit approval: stage migration on a disposable/staging database, test parity, and plan production cutover.

**No production database was read or modified. No migration was applied. No release or deployment was performed.**
