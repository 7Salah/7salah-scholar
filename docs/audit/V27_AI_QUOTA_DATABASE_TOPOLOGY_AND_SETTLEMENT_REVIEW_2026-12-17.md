# V27 AI Quota Database Topology and Settlement Review — 2026-12-17

## Scope
Read-only review of the branch AI quota wiring after the PostgreSQL CI run, plus branch-only settlement retry hardening. No production database, secrets, provider billing, Edge deployment, or public deployment was accessed or changed.

## Confirmed implementation paths
- Express AI routes use `src/ai-quota.ts`, which obtains a PostgreSQL pool through `src/db/index.ts` and calls `public.reserve_ai_request` / `public.settle_ai_request`.
- The pool connects using server-side `DATABASE_URL` or `SQL_HOST`.
- The quota migration is under `supabase/migrations/`.
- The branch Edge Function uses `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` to call the same RPC names through Supabase REST.
- The CI test applies the migration to a temporary PostgreSQL 17 service container only.

## Release blocker — shared database target is not established
The checked-in `.env.example` describes the server PostgreSQL database as separate from the client Supabase project. Therefore, the migration being present in the Supabase migrations directory does not establish that the database reached by the Express `DATABASE_URL` contains these tables and RPCs.

The Edge Function and Express server may consequently reach different PostgreSQL databases. If so, they do not share one entitlement/usage ledger, and Express requests may fail closed with 503 if its configured database lacks the migration or the required RPC privileges. The actual production `DATABASE_URL` and Edge secrets were not inspected, so the exact runtime target remains unverified.

**Required before release:** choose one canonical quota database and prove that Express and the deployed Edge Function call that same database with least-privilege server-side credentials. Then run integration tests through both paths against a disposable/staging database using the same Firebase UID. Do not configure or reveal secrets in source control.

## Settlement resilience
- Added three bounded retries for transient PostgreSQL settlement failures in the Express quota helper.
- Live Voice now distinguishes a session that actually started from a pre-start failure, retries settlement through the shared helper, and avoids refunding a started session.
- Added a bounded retry helper to the branch Edge Function. A settlement outage after a successful provider response leaves the reservation counted rather than incorrectly refunding it.
- Added static regression assertions for these settlement paths.

These latest edits have not yet been validated by a new GitHub Actions run. The previous successful run (294) predates these edits.

## Remaining operational risk — abandoned reservations
A process crash or prolonged database outage between reservation and settlement can leave a request in `reserved` indefinitely. The current schema has no lease/expiry or stale-reservation reconciliation mechanism. Such a reservation can keep a daily unit allocated, block reuse of its idempotency key, or leave the one-time trial reserved. Add and test a safe reconciliation policy before treating refunds as fully reliable.

## Verification status
- Previous CI run 294: passed on commit `477bbc1e099b1294936b2c41385767b69db6f42c`.
- Temporary PostgreSQL 17 migration/integration tests passed on that earlier commit.
- Settlement retry hardening commits: `6a57daf02d71722f187eb0d75a6f1d2ede3a71fb`, `1b8b57c4f4a626279b96779ed865be1c2130c0d9`, `e67a3c4e1a4e91f41de25ce55036c2a21fa33ed3`, `a4a96b249518c47892f80d0aac61e5999ad2cd23`.
- No new CI run is currently visible for those latest commits.
- No production migration, secrets change, Edge deployment, merge to `main`, or public deployment occurred.

## Release decision
**Not ready for production release.** Resolve the canonical database target, stale reservation recovery, and run the complete verification workflow on the latest branch head before considering any production migration or deployment.
