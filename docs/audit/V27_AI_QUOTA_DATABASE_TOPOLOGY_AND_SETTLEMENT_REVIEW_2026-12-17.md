# V27 AI Quota Database Topology and Settlement Review — 2026-12-17

## Scope
Read-only review of the branch AI quota wiring after the PostgreSQL CI run, plus branch-only settlement retry hardening. No production database, secrets, provider billing, Edge deployment, or public deployment was accessed or changed.

## Confirmed implementation paths
- Express AI routes use `src/ai-quota.ts`, which now calls the quota RPCs through Supabase REST using server-only `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY`.
- The branch Edge Function uses the same environment variable names and Supabase REST RPC endpoints.
- Both paths therefore target the same Supabase project when their server-side `SUPABASE_URL` values match.
- The migration is under `supabase/migrations/`.
- The CI test applies the migration to a temporary PostgreSQL 17 service container only.

## Resolved in branch — shared database client wiring
The initial Express implementation used the general `DATABASE_URL` pool, while the Edge Function used Supabase REST. The repository example configuration identifies the server PostgreSQL database as separate from the client Supabase project, so that design did not establish one shared quota ledger.

The branch now routes Express quota reservation and settlement through the same Supabase REST RPC interface as the Edge Function. This removes dependence on the separate application `DATABASE_URL` for quota accounting.

## Remaining release blocker — server-side credentials are not verified
The Express backend must have `SUPABASE_URL` set to the exact same Supabase project used by the Edge Function, and `SUPABASE_SERVICE_ROLE_KEY` configured as a server-only secret. These values were not inspected or changed. If either value is missing or points to another project, quota-protected Express routes fail closed with 503 or account usage becomes inconsistent.

**Required before release:** configure/verify those two server-side values in the existing backend environment, without placing the service-role key in source control or any `VITE_*` variable. Then run integration tests through both Express and Edge paths against a disposable/staging database using the same Firebase UID.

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
- No new CI run is currently visible for the settlement and shared-database wiring commits through `0ebc6f6e2c847f27f7063317f150aef4dca8241a`.
- No production migration, secrets change, Edge deployment, merge to `main`, or public deployment occurred.

## Release decision
**Not ready for production release.** Resolve the canonical database target, stale reservation recovery, and run the complete verification workflow on the latest branch head before considering any production migration or deployment.
