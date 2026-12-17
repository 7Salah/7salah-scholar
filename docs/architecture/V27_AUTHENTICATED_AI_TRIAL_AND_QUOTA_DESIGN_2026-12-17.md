# V27 Authenticated AI Trial and Quota Design — 2026-12-17

## Status

**Branch implementation present; staging/runtime validation incomplete.** The approved policy, PostgreSQL migration, Express quota middleware, route integration, live-voice reservation, and branch copy of the `ai-api` Edge Function are present on `upgrade/v27-progressive-experience`. GitHub Actions run 284 passed build, TypeScript, local API, and project verification checks for the current branch commit. This does not prove PostgreSQL runtime behavior, concurrency safety, provider-failure recovery, or browser UX. The migration has not been applied, the Edge Function has not been deployed, and no provider configuration, `main` branch, or public release has been changed.

## Approved product policy

1. A visitor who is not signed in cannot use the AI companion and does not receive a guest trial.
2. The user must sign in before the AI companion is available.
3. Each eligible signed-in account receives one free introductory AI trial.
4. After that trial is consumed, further use is governed by a clearly communicated, fair account quota.
5. Enforcement must happen on the trusted server and durable shared storage. Client state, localStorage, UI hiding, or a client-supplied UID are never enforcement boundaries.

The phrase “one trial per person” must not be promised as an absolute guarantee. The implementable guarantee is one trial per canonical authenticated account. Account duplication and identity-linking abuse require separate product controls.

## Current inspected baseline

- The deployed `ai-api` function currently rejects requests without a verified supported identity; there is no guest-trial issue/consume path.
- Its current per-UID limiter is an in-memory map (30 requests per 10 minutes per function instance), so it is not a durable cross-instance quota.
- The deployed `scholar-api` proxy forwards `/api/ai/*` to `ai-api` with the original Authorization header.
- The current branch/client and deployed function have differing authentication behavior that must be reconciled before implementation. A Firebase ID token and a Supabase access token must be verified through their respective verification paths; one token type must never be treated as the other.
- This is a source/configuration inspection baseline, not proof of end-to-end behavior under production traffic.

## Target request flow

1. The client obtains a fresh ID/access token from the actual signed-in provider and sends it as a Bearer token.
2. The server verifies the token cryptographically through the matching provider's supported verifier and resolves it to a stable canonical account subject.
3. The server rejects missing, expired, invalid, disabled, or unsupported identities before any model-provider call.
4. The server checks the account's trial and quota state in durable shared storage.
5. For the introductory trial, a database transaction/atomic RPC claims the one-time entitlement for that canonical account. A unique constraint and conditional state transition prevent concurrent requests from claiming it twice.
6. Only after the claim succeeds may the request proceed to validation, budget checks, and the AI provider.
7. Subsequent requests use an atomic quota reservation/consumption operation with server-defined limits and explicit reset windows.
8. The response reports remaining quota from server state. Client counters are display-only.

## Suggested durable data model

Use a dedicated, narrowly scoped table (names are provisional), rather than reusing chat or message tables.

- `ai_account_entitlements`
  - canonical account subject (unique)
  - entitlement type/version (e.g. introductory trial)
  - status (available, consumed, revoked)
  - consumed_at
  - created_at / updated_at
  - policy version
- `ai_usage_periods`
  - canonical account subject
  - quota period key (e.g. UTC date or defined rolling window)
  - used units / request count
  - updated_at
  - unique(subject, period_key)
- Optional request ledger for idempotency and audit:
  - opaque request ID, subject, feature, reserved units, final status, timestamps
  - no prompt text, uploaded document contents, provider secrets, or unnecessary personal data.

Exact columns, retention, quota units, and reset policy require implementation review and product confirmation before a migration is authored.

## Atomicity and failure handling

- Implement a narrowly scoped SQL RPC or equivalent transactional server operation.
- Enforce uniqueness at the database level; do not rely on read-then-write application logic.
- Use conditional UPDATE/INSERT with transaction semantics so two simultaneous requests cannot both consume the trial.
- Make retries idempotent using a server-generated or validated request idempotency key.
- Reserve quota before the provider call; finalize actual usage after the provider responds.
- Define refund/release behavior for provider failures and timeouts. Never silently grant unlimited retries.
- Fail closed if entitlement/quota storage is unavailable; return a retryable service error without calling the provider.
- Do not log access tokens, raw prompts, PDF contents, or provider credentials.

## Authentication consistency requirements

- Establish the actual supported identity provider(s) for the app.
- Verify each token only with its matching verifier (Firebase ID token with Firebase Admin/JWKS flow; Supabase access token with Supabase Auth verification).
- Normalize verified identities through a documented account-linking strategy before assigning the one-time entitlement. Do not assume equal email addresses imply the same person.
- Ignore client-supplied UID/account identifiers for authorization and quota ownership.
- Keep the guest path removed: no anonymous capability issuance, guest trial token, or unauthenticated provider call.

## Abuse, privacy, and operational controls

- Account quota is the primary product limit; add shared distributed rate limiting as a separate abuse-control layer.
- Use IP signals only as secondary throttling, with privacy-conscious retention and correct trusted-proxy configuration.
- Add provider budget ceilings and feature-specific limits (text, research, analysis, flashcards, PDF bytes/pages, and concurrency).
- Keep PDF upload limits enforced on the server before decoding or forwarding; do not raise a global JSON body limit to accommodate PDFs.
- Ensure usage errors are clear and do not reveal account existence or internal provider configuration.
- Define data retention and deletion behavior for entitlement and usage records as part of account deletion.

## Required tests before release

1. Unauthenticated request is rejected and causes zero provider calls.
2. Authenticated account receives exactly one introductory trial.
3. A second request after consumption is denied or charged against the defined account quota.
4. Parallel requests racing for the same trial result in exactly one successful claim.
5. Replayed idempotency key does not double-consume.
6. Invalid, expired, wrong-provider, and forged tokens are rejected.
7. Firebase and Supabase tokens (if both are supported) resolve only through their own verifier and documented canonical identity mapping.
8. Multi-instance/concurrent quota tests prove shared durable enforcement.
9. Database outage fails closed and never calls the provider.
10. Provider timeout/error follows the documented reservation/refund policy.
11. Account deletion and identity-linking tests preserve the one-trial policy without leaking or orphaning usage records.
12. All AI routes (companion, research, analysis, flashcards, and any future AI route) use the same server-side identity and quota guard.

## Release gates

- Review and approve the concrete quota amounts, reset period, eligible features, and trial definition.
- Review schema/RPC and RLS/ACL with least privilege.
- Add migration and tests on a disposable/staging database first.
- Run integration and concurrency tests against staging, plus browser checks of sign-in and quota UX.
- Inspect deployed function versions and configuration after deployment.
- No production migration, Edge Function deployment, merge to `main`, or public release until the user explicitly approves the reviewed implementation and the release checklist passes.


## Follow-up source review — branch auth integration (2026-12-17)

The branch source review adds an important implementation constraint:

- `auth.ts` / `requireAuth` verifies Firebase ID tokens with Firebase Admin and sets the canonical request UID from the verified token.
- `server.ts` protects `POST /api/sql/companion` with `requireAuth`; its account identity is the verified Firebase UID.
- `ai.js` currently prefers `ScholarAuth.getFreshIdToken()`, but if that is unavailable or returns no token it falls back to the independent Supabase Auth session token. This fallback must be removed from the AI request path unless an explicit, server-verified account-linking bridge is implemented. Do not silently treat the independent Supabase account as the same person as the Firebase account.
- In the checked-in branch, `registerAiResearchRoutes(app)` is registered without a visible auth middleware at registration time. The inspected handlers in `ai-research.ts` for `/api/ai/web-grounding` and `/api/ai/research` do not apply `requireAuth` themselves. The remaining AI handlers in that module require the same full route-by-route review; do not assume that protecting `/api/sql/companion` protects the separate `/api/ai/*` endpoints.
- The deployed Supabase Edge Function `ai-api` is a separate runtime from this checked-in Express source. Its current custom verifier accepts supported verified identities, but that does not automatically secure the Express routes or establish that both identities map to one account.

### Required integration decision

For this rollout, use Firebase as the single canonical sign-in identity for the AI experience, consistent with the app's primary browser sign-in and existing `requireAuth` middleware. If Supabase-only legacy users must continue to access AI, first design and test a verified account-linking bridge; do not use a raw Supabase session token as a fallback identity.

### Expanded route coverage gate

Before any implementation, enumerate and protect every provider-costing AI entry point across both runtimes:

- Express companion: `POST /api/sql/companion`
- Express AI routes: `/api/ai/web-grounding`, `/api/ai/research`, `/api/ai/analyze`, `/api/ai/flashcards`, `/api/ai/maps-grounding` (verify exact handlers and any aliases in source)
- Deployed Edge AI routes and their `scholar-api` proxy equivalents
- Any live voice / websocket AI provider session route

The same canonical Firebase UID and shared durable quota service must govern all covered routes. No route may call a model provider before identity verification and quota reservation succeed. Status/health endpoints may remain public only if they disclose no secrets or sensitive operational details.

### Review limitation

This follow-up was a read-only branch source review. No code, migration, database, secret, provider configuration, Edge Function, or deployment was changed.


## First implementation slice — branch only (2026-12-17)

**Implemented in the development branch; CI/runtime validation pending.**

- Added Firebase `requireAuth` middleware to all five Express AI research POST routes: web grounding, research, analyze, flashcards, and maps grounding.
- Updated the AI browser request helper to require `ScholarAuth.getFreshIdToken()` and removed its fallback to an independent Supabase Auth access token.
- Extended `scripts/verify-security-guards.mjs` with static assertions for all five protected routes and the Firebase-only AI request token path.

### Explicitly not yet implemented

- The one-time authenticated introductory trial.
- Durable, atomic account quota storage and distributed rate limiting.
- Shared quota enforcement across Express, deployed Supabase Edge Functions/proxies, and live voice.
- End-to-end tests with real Firebase tokens, concurrent requests, provider-call spies, staging database, and browser flows.

This slice closes the identified missing Firebase middleware on the five Express research endpoints, but it is not a complete quota implementation and must not be described as release-ready. CI and the full test suite must pass before further rollout.


## Second implementation slice — branch only (2026-12-17)

The approved policy is now concrete: one introductory request per Firebase account, then five completed AI requests per UTC calendar day. A live voice session start counts as one request; audio turns within that session are not separately counted.

Branch-only artifacts and source changes:
- Added a PostgreSQL migration defining entitlement, daily usage, and idempotency/request ledger tables, plus atomic reservation and settlement RPCs.
- Added a fail-closed Express quota middleware that uses the verified Firebase UID and the shared database RPC.
- Mounted the quota middleware on the five Express AI research routes and the SQL companion route.
- Added reservation/settlement around authenticated live voice session startup.
- Added a branch copy of the deployed `ai-api` Edge Function source. The copy accepts Firebase ID tokens only, uses the raw verified Firebase UID as the shared quota subject, and reserves/settles against the same RPCs. Supabase access tokens are no longer accepted by this branch copy.
- Extended static security assertions to check route coverage and quota source artifacts.

Important validation and rollout limits:
- The migration has **not** been applied to any database.
- The Edge Function source has **not** been deployed; the active hosted function remains unchanged.
- The Edge source requires `SUPABASE_SERVICE_ROLE_KEY` as a server-side Edge secret for the privileged RPC calls. Confirm secret availability and least-privilege setup in staging before testing; never expose it to the client.
- Express uses the configured server-side PostgreSQL connection. If it cannot reach the quota schema/RPC, it fails closed with 503.
- Provider failure releases the reservation. A crash between provider completion and settlement may leave a reservation counted; operational reconciliation and stronger idempotency/caching remain required before production.
- Static CI does not prove database atomicity, multi-instance behavior, provider failure recovery, or browser UX. Staging integration tests are still a release gate.
- No production database, secrets, deployed Edge Function, `main`, or public deployment was changed.

## Retry handling follow-up — branch only (2026-12-17)

- The browser now sends one UUID idempotency key for the logical AI operation and reuses it across its built-in transport retry.
- Express and the branch Edge Function validate and forward that same key to the shared quota ledger.
- The quota migration now permits the same key to reserve again only after the earlier reservation was explicitly released. Completed or still-reserved requests remain blocked, preventing a second quota allocation.
- This is reservation-level duplicate protection, **not** full response idempotency: a completed request whose response is lost is not yet replayed from a stored response cache. A duplicate in-flight/completed key is rejected rather than returning the original result.
- A TypeScript CI failure on the initial client-key integration was traced to a narrow UUID type inference mismatch in `src/ai-quota.ts`; the parameter is now explicitly typed as `string`. The follow-up CI run must confirm this fix.
- No database migration has been applied and no Edge Function has been deployed. These SQL changes remain unverified against PostgreSQL until tested on an isolated staging database.
