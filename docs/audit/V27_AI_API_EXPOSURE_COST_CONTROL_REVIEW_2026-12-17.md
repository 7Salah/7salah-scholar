# V27 AI API Exposure and Cost-Control Review

Date: 2026-12-17  
Branch: `upgrade/v27-progressive-experience`  
Scope: source review and one narrow server-secret hardening change. No live provider account, production deployment, or paid quota was accessed.

## 1. Confirmed server-side API key fallback issue and fix

Reviewed `ai-research.ts`. Its `getApiKey()` previously accepted `VITE_GEMINI_API_KEY` as a server-side fallback. A Vite-prefixed variable is intended for client-build exposure and must not be treated as a server-only secret.

Fixed:
- `ai-research.ts` now reads only `GEMINI_API_KEY` or `API_KEY`.
- `scripts/verify-security-guards.mjs` now asserts that `ai-research.ts` does not reference `VITE_GEMINI_API_KEY`.

Commits:
- Code fix: `b1f5285b23a74970de38ce2e5bcf0d09c82e0787`
- Regression guard: `922c1fbfd28be69e43f0b05399253bb3efea6f12`

This is a source-level fix. CI for the latest commit must complete before treating the regression guard as verified.

## 2. AI endpoints lack visible per-route authentication and cost throttling

Reviewed route handlers registered by `registerAiResearchRoutes(app)` in `ai-research.ts`:
- `POST /api/ai/web-grounding`
- `POST /api/ai/research`
- `POST /api/ai/analyze`
- `POST /api/ai/flashcards`
- `POST /api/ai/maps-grounding`

The handlers shown do not attach `requireAuth`, do not resolve an authenticated user, and do not call the shared `checkIpRateLimit` or daily quota helpers. They can invoke Gemini and/or Google Places from caller-supplied requests. The route registration is direct through `registerAiResearchRoutes(app)`; no route-specific auth middleware was found in the reviewed registration.

The research brief route in `src/research-api.ts` has its own quota/rate-control path, but that does not protect these separate AI routes.

Impact: if these endpoints are publicly reachable in deployment, unauthenticated repeated requests may consume provider quota and create unexpected costs. Deployment reachability, API gateway controls, and provider quotas were not inspected, so this report does not claim exploitation or actual charges.

### Required remediation
1. Decide which AI capabilities are guest-accessible and which require a verified Firebase identity.
2. Add server-side per-IP and per-UID throttles, with shared/distributed storage for multi-instance deployment.
3. Apply daily usage quotas and request-size/token limits consistently across every provider-backed route.
4. Bound concurrent provider requests and add provider timeout/circuit-breaker behavior.
5. Add integration tests for unauthenticated access, rate-limit exhaustion, oversized inputs, and quota failures in disposable staging.
6. Confirm API gateway and provider key restrictions in deployment settings.

No route middleware or quota behavior was changed in this review because guest-access policy and production topology have not been established.

## 3. Request body limit and payload considerations

The reviewed server config has a general JSON body parser limit of `30mb` in the current server source, while the AI research handlers accept large document context and a PDF base64 ceiling. Base64 and JSON expansion mean payload limits must be assessed together at the route parser and provider boundary.

Required: use a smaller route-specific body parser for text-only AI endpoints and a separately bounded authenticated upload/document path. Verify actual mounted parser order and reverse-proxy limits in staging before changing global limits.

## 4. Readiness impact

- AI API cost abuse controls: **blocker** until authentication/guest policy and server-side quotas are enforced or verified at a trusted gateway.
- Server key fallback: **fixed in source**, CI pending verification.
- Production reachability and provider settings: **unknown**.
- No live provider keys, quota settings, or production environment were inspected.
- No paid services were invoked.
