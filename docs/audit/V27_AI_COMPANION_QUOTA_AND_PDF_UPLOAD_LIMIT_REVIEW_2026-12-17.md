# V27 AI Companion Cost Controls and Document Upload Limit Review

Date: 2026-12-17  
Branch reviewed: `upgrade/v27-progressive-experience`  
Reviewed commit: `5f13df0bdafbba43acb32eef7ea131555e829fe1`  
Scope: source-only review of `server.ts` and `ai-research.ts`. No live deployment, reverse-proxy, provider-console, browser, or staging database access was available.

## Findings

### 1. Authenticated AI companion endpoint has no visible per-user rate or quota guard

`POST /api/sql/companion` is protected by Firebase `requireAuth`, validates a non-empty message and truncates it to 4,000 characters, then loads the user's academic bundle, invokes `generateCompanionReply` (Google Gemini), and writes updated student memory.

In the reviewed handler and helper, no per-user request window, daily AI quota, provider budget check, or distributed limiter is visible. Authentication prevents anonymous use, but does not prevent an authenticated account from generating repeated provider calls. This is a source-level observation; external gateway limits may exist but were not inspected.

**Risk:** unexpected provider spend and service exhaustion through repeated authenticated requests.

**Recommended decision:** define a modest per-account short-window limit and daily allowance, with a shared/distributed enforcement store for multi-instance deployments. Return a clear 429 response and expose safe usage feedback to the client. Add tests for concurrent requests and limit reset behavior. Do not silently rely on process-local memory when multiple server replicas may run.

### 2. AI PDF size validation conflicts with the server JSON parser limit

`server.ts` applies `express.json({ limit: "8mb" })` to ordinary JSON requests. The separate 36mb parser is mounted only for `/api/community/media`.

Meanwhile, `ai-research.ts` accepts base64 PDF fields in `POST /api/ai/analyze` and `POST /api/ai/research`, and the route-level validation allows a base64 string up to 26,000,000 characters (described as an 18MB PDF). The JSON parser runs before these route handlers, so an ordinary JSON request carrying a PDF above the global 8mb body limit will be rejected before the route-level 18MB check can run. Base64 and JSON overhead also mean the effective PDF ceiling is lower than 8MB.

**Impact:** the advertised/implemented 18MB PDF allowance is not reachable through the current ordinary JSON middleware path; larger documents fail early with a parser error rather than the route's documented validation response.

**Recommended decision:** choose one consistent upload contract. Prefer a dedicated authenticated upload route or streaming/multipart upload with a strict byte limit, then pass a server-issued file reference to the AI route. If retaining JSON base64, mount a narrowly scoped parser before the AI routes with a carefully chosen hard limit and request-level abuse controls; do not raise the global JSON limit for every endpoint. Add tests at boundary sizes and verify the actual client encoding.

### 3. Existing AI route exposure and Maps key findings remain open

The five AI provider-backed routes previously identified (`/api/ai/web-grounding`, `/api/ai/research`, `/api/ai/analyze`, `/api/ai/flashcards`, and `/api/ai/maps-grounding`) still have no visible route-level `requireAuth`, IP limiter, or daily quota guard in the reviewed source. Whether they are reachable externally depends on deployment/gateway controls not inspected here.

`GET /api/maps/config` still returns the selected Maps key to the browser and exposes a fixed `isDemoKey: true` flag. Any key delivered to the browser must be treated as public and restricted to intended referrers, APIs, and quotas. The actual deployed key and restrictions are unknown; this review does not claim a live secret was compromised.

See the companion report: `V27_API_MIDDLEWARE_AND_MAPS_KEY_EXPOSURE_REVIEW_2026-12-17.md`.

## Verification limits

- CI on the reviewed commit completed successfully: production build (no deployment), TypeScript check, local API startup, and project verification tests.
- No browser-driven PDF upload test was run.
- No provider quota or billing console was inspected.
- No deployment gateway/reverse-proxy configuration was inspected.
- No production or staging database was modified.
- No authentication, rate-limit, secret, provider, or deployment settings were changed.

## Release blockers / next checks

1. Decide guest access policy for each AI route and enforce it at the route or trusted gateway boundary.
2. Add authenticated companion rate/quota controls and provider-level budgets.
3. Resolve the PDF upload/parser size mismatch using a dedicated, bounded upload path.
4. Verify the deployed gateway, key restrictions, and provider quotas.
5. Add integration tests for unauthorized requests, rate limits, concurrent calls, PDF boundary sizes, and parser error handling.

This report records findings and recommendations only. It does not authorize or perform deployment, database changes, or merging to `main`.

### 4. Automated security-test coverage gap

The current `scripts/verify-security-guards.mjs` contains regression assertions for room/group authorization, profile projections, community ownership, chat directory projections, live voice, and selected API guards. The reviewed script does not include assertions for the five `/api/ai/*` provider-backed routes, `/api/sql/companion` quota enforcement, the `/api/maps/config` browser-key contract, or the ordinary JSON/PDF upload size boundary.

**Impact:** the current green CI run does not detect regressions in these specific areas. The build and existing tests passed, but those results should not be interpreted as proof that the AI route access policy, companion quota, Maps key restrictions, or PDF upload behavior are safe.

**Recommended decision:** once the product owner confirms guest-versus-authenticated access for each AI feature, add focused tests that verify the chosen access policy and rate/quota behavior. Add request-boundary tests that demonstrate how an oversized base64 PDF is rejected and confirm the intended maximum supported document size. Add a test for the Maps config response contract that ensures no unrestricted server credential is returned to the browser.

## CI verification evidence — 2026-12-17

After this review was committed, GitHub Actions workflow **V27 Build Verification (No Deploy)** completed successfully:

- Run: [50151869663](https://github.com/7Salah/7salah-scholar/actions/runs/50151869663)
- Run number: 254
- Commit: `55a30a08d0cac75180228f8d51cc451ff22e6301`
- Successful steps: dependency installation, Supabase build-variable validation, production bundle build (without deployment), TypeScript static check, local API startup, and project verification tests.

This confirms the branch passed the listed CI checks only. It does **not** add assertions for the AI routes, companion quota enforcement, Maps browser-key restrictions, or PDF/body-size boundary described above, and it does not replace staging, live-database, deployment-configuration, or browser integration checks.

## Client-to-server authentication contract follow-up — 2026-12-17

A follow-up inspection of `ai.js` confirms that `getAiHeaders()` attempts to attach a fresh Firebase ID token when available, then attempts a Supabase session access token. If neither token is available (or token retrieval fails), it still returns the ordinary JSON/Accept headers. `postAiJson()` then sends the POST request without requiring an Authorization header.

The five AI route handlers in `ai-research.ts` do not visibly enforce either token type. Therefore, the current client does not enforce sign-in for these requests, and the server does not enforce it at these handlers. This is stronger evidence of an unauthenticated request path than the server-only inspection, but it does not establish the product's intended guest policy or the deployment's external exposure.

**Decision required before remediation:** explicitly choose whether AI features are available to guests. If guests are not intended, require and verify the canonical Firebase identity on the server and align the client flow. If guests are intended, use a bounded guest capability/session with abuse-resistant shared quotas and provider budget controls; do not rely on CORS or a client-side check. Avoid accepting a Supabase access token as interchangeable with a Firebase ID token unless a deliberate trusted identity bridge is implemented and verified.

No authentication policy, rate limit, provider setting, database, or deployment configuration was changed during this review.


## Guest AI trial policy decision — 2026-12-17

The product owner confirmed the intended policy for the AI assistant:

- An unauthenticated guest receives **one trial use**.
- Further use requires signing in to 7Salah Scholar.
- Signed-in usage remains subject to explicit per-account quotas and provider-cost controls.

This is a product-policy decision, not an implemented control. The current reviewed code still defines `GUEST_DAILY_LIMIT = 2` in `src/usage-analytics.ts` for the separate search quota, and the five provider-backed `/api/ai/*` handlers still have no visible authentication or guest-trial enforcement. Do not assume this existing search quota implements the new one-time AI trial.

### Enforcement requirements before enabling the guest trial

1. Enforce the trial on the server before any provider call; never rely on UI state, localStorage, CORS, or a client-supplied counter.
2. Issue a short-lived, signed, server-verifiable guest capability and consume its single-use allowance atomically. Bind it to a server-controlled identifier and apply IP-based abuse throttling as a secondary signal, not as the sole identity.
3. Do not claim person-level one-time enforcement for anonymous users: without account identity or a durable trusted identity mechanism, a guest can potentially obtain another trial by changing browser/device/network state. Document the actual scope as one trial per issued guest capability/browser session unless a stronger identity mechanism is approved.
4. Use a shared durable store with atomic consume semantics across server instances. The current `src/usage-analytics.ts` quota store is process-local/file-backed and is not a safe distributed single-use ledger.
5. Require canonical Firebase ID-token verification for signed-in requests. Do not treat a Supabase access token as a Firebase ID token without a verified identity bridge.
6. Return a clear sign-in-required response after the guest allowance is consumed; add regression tests for first guest use, second guest use, tampered/expired capability, concurrent requests, signed-in access, and provider-call suppression on denied requests.
7. Keep per-account daily/short-window limits and provider budget controls separate from the one-time guest allowance.

### Current implementation status

No route, auth policy, quota, database, provider setting, or deployment configuration was changed for this decision. A production-grade single-use ledger requires a confirmed shared persistence mechanism; none has been validated in the current no-live-DB/no-paid-resources constraints. The implementation remains blocked pending that infrastructure decision and integration tests.


## Deployed Supabase AI function inspection — 2026-12-17

A read-only inspection was subsequently completed against the connected Supabase project `7salah-scholar` (project ref `sgacauoadufbuotreeeh`, status `ACTIVE_HEALTHY`). No SQL, migration, table, function, secret, or deployment changes were made.

### Deployed function behavior

- Deployed Edge Function `ai-api` is ACTIVE at version 4 and has platform `verify_jwt=false`.
- This platform flag does **not** mean the handler is anonymous: its own `authUser(req)` function reads the Bearer token, validates it through Supabase Auth, and optionally validates Firebase ID tokens when `FIREBASE_PROJECT_ID` is configured. The request is rejected with HTTP 401 when neither identity validates.
- Its `research`, `analyze`, and `flashcards` paths therefore currently require a signed-in identity. There is no guest-trial issuance or one-time guest consumption path in the inspected function source.
- Its rate limiter is an in-memory `Map`, allowing up to 30 requests per identity per 10 minutes per running instance. This is not a shared/distributed quota.
- Deployed `scholar-api` version 3 forwards `/api/ai/*` requests to `ai-api` and forwards the original Authorization header. It does not mint guest capabilities or enforce a guest trial.
- Both deployed functions have platform `verify_jwt=false`; custom request authentication is present in `ai-api`, while `scholar-api` routes AI requests to that handler before its general authenticated route logic. Do not infer platform-level JWT verification from the function flag.

### Persistence inspection

- The active project's public table inventory did not show a dedicated guest-trial or AI-usage ledger table.
- The existing `src/usage-analytics.ts` store remains file/process-local and is not a cross-instance atomic ledger.
- The public schema includes `companion_messages`, but its existence alone does not establish that it is a suitable atomic one-time guest ledger. No schema or policy changes were made.

### Consequence for the approved product policy

The current deployed AI Edge Function behavior is stricter than the desired product experience: it blocks guests entirely rather than allowing exactly one trial. The guest trial is therefore **not yet implemented**. A safe implementation needs an explicitly approved durable, atomic persistence design (and server-side guest capability issuance/validation) before any live database migration or Edge Function deployment. Existing signed-in authentication must remain enforced for subsequent use. No credentials, secret values, personal rows, or user content were read as part of this inspection.
