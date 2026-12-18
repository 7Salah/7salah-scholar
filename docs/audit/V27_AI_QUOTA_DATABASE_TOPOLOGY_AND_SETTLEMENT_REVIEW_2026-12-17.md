# V27 AI Quota Database Topology and Settlement Review — 2026-12-18

## Scope
Read-only review of the V27 branch and CI evidence. No production database, secrets, provider billing, Edge deployment, merge to main, or public deployment was accessed or changed.

## Confirmed implementation paths
- Express AI routes use `src/ai-quota.ts`, which calls quota RPCs through Supabase REST using server-only `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY`.
- The branch Edge Function uses the same environment variable names and Supabase REST RPC endpoints.
- Both paths target the same quota ledger only if their server-side `SUPABASE_URL` values resolve to the same Supabase project.
- The migration is under `supabase/migrations/`; CI applies it to a temporary PostgreSQL 17 service container only.

## Resolved in branch — shared database client wiring
Express quota reservation and settlement use the same Supabase REST RPC interface as the Edge Function. This avoids using the separate application `DATABASE_URL` as a second quota ledger.

## Release blocker — server-side credentials remain unverified
The Express backend must have `SUPABASE_URL` set to the exact project used by the Edge Function and `SUPABASE_SERVICE_ROLE_KEY` configured as a server-only secret. Actual environment values were not inspected or changed. Missing or mismatched values can cause quota-protected routes to fail closed or create inconsistent accounting across services.

Required before release: verify these two server-side values in the existing backend environment without exposing the service-role key in source control or any `VITE_*` variable. Then exercise both Express and Edge paths against a disposable/staging database using the same Firebase UID.

## Live Voice early-close race — branch fix added, final CI pending
A follow-up review found another branch: when the primary provider connection failed after the socket had already closed, the fallback path returned without releasing the pending reservation. The branch now clears the pending flag and releases the reservation on that path; a static regression assertion covers it.

Commits:
- `f617cf67be9dce21f90a44f8d001176478e7409b` — initial early-close lifecycle fix.
- `4d7b854bf4b22e69513445750e69de94acaa2b96` — initial regression assertions.
- `3f2fc00401ac117a4d68c2024e33dc3fdda4c904` — provider-fallback close-path fix.
- `ca4c77ad5fd482ef4069d94d3edf21de446eab8f` — regression assertion for fallback settlement.

The earlier workflow run 309 (run ID `50238643413`) was cancelled during subsequent pushes before its test steps ran. No successful CI result yet covers these latest commits. A new run is required on the final branch head before treating this fix as verified.

## Previous Live Voice review notes
A review found two lifecycle races in `live-voice.ts`: the WebSocket could close while the quota reservation RPC was pending, before the request ID was retained; or it could close while the provider session was connecting, causing the close handler to attempt a refund before the provider outcome was known. The branch now releases immediately if the socket had already closed when reservation returns, defers settlement while provider connection is in flight, commits once a provider session has actually started, and releases if connection fails. Static regression assertions were added to `scripts/verify-security-guards.mjs`.

Commits:
- `f617cf67be9dce21f90a44f8d001176478e7409b` — lifecycle fix.
- `4d7b854bf4b22e69513445750e69de94acaa2b96` — regression assertions.

These commits have not yet appeared in GitHub Actions workflow-run results at the time of this report refresh. Treat the change as unverified until CI executes and passes.

## Settlement resilience
- Express and Edge settlement paths have bounded three-attempt retries.
- Live Voice distinguishes a session that actually started from a pre-start failure and avoids refunding a started session.
- Static regression assertions cover these paths.

## Release blocker — abandoned reservations
A process crash or prolonged database outage between reservation and settlement can leave a request in `reserved` indefinitely. The schema has no lease/expiry or stale-reservation reconciliation mechanism. Such a reservation can retain a daily unit, block reuse of its idempotency key, or leave the one-time trial reserved.

Do not add a blind age-based refund: a legitimate long-running Live Voice session could still be active. A safe recovery design must define bounded request/session lifetimes, distinguish provider work that started from work that never started, preserve the one-time trial invariant, use the same lock order as reserve/settle, and include concurrency/crash-recovery tests before it is enabled.

## Latest verification evidence
- GitHub Actions run 305 completed successfully on commit `39cb5c55453ec1e72674acf202038b196d78ff74`: https://github.com/7Salah/7salah-scholar/actions/runs/50179097641
- Run 305 passed isolated PostgreSQL quota tests, production bundle build (without deployment), TypeScript, local API integration tests, and project verification checks.
- The project verification reported 117 institutions, successful Arabic/French search, profile API checks, and security route guards.
- Institution membership write tests were skipped because they require a separate test database.
- The anonymous-role permission denial in the PostgreSQL test is expected and confirms the privileged RPC is not executable by anon.
- A separate Cloudflare PR preview comment reports the Worker build for commit `39cb5c5` failed and was not deployed. The GitHub Actions success does not override that failure; its detailed Cloudflare build log has not been reviewed here.
- Pull request #1 remains open and in Draft state. Its description explicitly lists remaining profile/RLS, messaging, guest-session, staging, and integration-test blockers: https://github.com/7Salah/7salah-scholar/pull/1

## Scope clarification
The Live Voice lifecycle fix addresses known close-during-reserve/connect races. It does **not** implement general stale-reservation expiry/reconciliation after process crashes or prolonged outages. That remains an open release blocker. A future recovery policy must not blindly refund long-running sessions; it needs explicit bounded session lifetime/lease semantics and concurrency/crash-recovery tests.

## Release decision
**Not ready for production release.** Resolve the abandoned-reservation policy, verify shared server-side credentials, complete cross-path integration and institution membership write tests, investigate the failed Cloudflare preview build, and close the PR's remaining security blockers. Re-run verification on the final branch head before any production migration or deployment.

No production migration, secrets change, Edge deployment, merge to `main`, or public deployment was performed.
