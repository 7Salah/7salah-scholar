# V27 API Middleware and Maps Key Exposure Review — 2026-12-17

## Scope
Source-only review of `server.ts`, `ai-research.ts`, `src/research-api.ts`, `maps.js`, and `.env.example` on `upgrade/v27-progressive-experience`. No deployed reverse proxy, API gateway, provider console, or live environment variables were available. This report does not claim a live exploit or actual provider charges.

## Confirmed source findings

### 1. AI research endpoints are mounted without visible route-level auth or quotas
`server.ts` calls `registerAiResearchRoutes(app)` after the JSON parser. The router registers:
- `POST /api/ai/web-grounding`
- `POST /api/ai/research`
- `POST /api/ai/analyze`
- `POST /api/ai/flashcards`
- `POST /api/ai/maps-grounding`

The `ai-research.ts` module imports only Express types and Google GenAI at the top; these handlers do not show `requireAuth`, `checkIpRateLimit`, or a daily quota guard. There is no general authentication middleware in the reviewed `server.ts` setup before the route registration. The app has CORS middleware and body parsing, but CORS is not authentication and does not prevent non-browser clients from calling endpoints.

The source therefore leaves these provider-backed endpoints without an evident application-level caller identity or abuse budget. Whether an upstream gateway, hosting firewall, or provider quota constrains them in production remains unverified. Do not infer actual abuse or charges from this source review alone.

### 2. Other research routes have controls, but their limits are process-local
In `src/research-api.ts`, `POST /api/research/brief` applies an IP limit of 20 requests per 60 seconds and calls `tryConsumeSearchQuota`. The auxiliary rewrite/follow-up/study-plan routes apply an IP limit of 30 requests per 60 seconds. These are useful source-level controls, but the underlying in-memory limiter/quota state is not a distributed cross-instance control. Multiple server instances or restarts may weaken aggregate enforcement.

### 3. Maps configuration endpoint returns a key to the caller
`server.ts` exposes `GET /api/maps/config` and returns the selected value as JSON `apiKey`. Its source fallback order includes:
`GOOGLE_MAPS_API_KEY`, `VITE_GOOGLE_MAPS_API_KEY`, `GOOGLE_MAPS_PLATFORM_API_KEY`, and `MAPS_API_KEY`.

`maps.js` fetches this endpoint in the browser and uses the returned key to initialize the Maps experience. Consequently, whichever key is configured here is public to every caller by design. It must be a dedicated browser key with strict HTTP-referrer restrictions, API restrictions, quotas, and billing alerts; a server-only credential must never be placed in any of these variables. The source does not establish the actual production key type or its restrictions.

The endpoint also returns `isDemoKey: true` unconditionally. That flag is not a reliable indication of the key's real status and should be corrected or removed after confirming the product's intended configuration.

### 4. Request body limit is 8 MB for ordinary JSON
`server.ts` applies `express.json({ limit: "8mb" })` to ordinary endpoints, while community media has a separate authenticated 36 MB parser. This is more restrictive than earlier draft assumptions of a 30 MB global parser. Effective limits may still be further constrained by an upstream proxy. PDF/base64 request sizing should be tested against the 8 MB JSON ceiling and the decoded file limit.

## Recommended remediation gates

1. Decide explicitly whether the five `/api/ai/*` endpoints are guest-accessible. If not, require Firebase auth and derive user identity server-side. If guest access is required, use short-lived server-issued guest capabilities with strict per-IP and per-capability budgets.
2. Add bounded request sizes and per-route limits for every provider-backed operation; enforce both per-user and per-IP budgets. Use a shared/distributed limiter or provider-side quotas where deployment topology requires it.
3. Add provider spending/quota alerts and strict model/provider quotas. Never trust client-supplied identity, quota counters, or cost estimates.
4. Treat the Maps key as public. Verify the deployed key is a dedicated browser key restricted to the exact production origins and only the required APIs. Rotate it if a server credential was exposed. Remove the unconditional `isDemoKey` claim or derive it from explicit non-secret configuration.
5. Add regression tests for unauthenticated calls, invalid tokens, rate-limit exhaustion, payload limits, and maps-config key policy.
6. Verify the actual hosting/reverse-proxy/API gateway route exposure and provider restrictions before declaring this risk closed.

## Not changed
No authentication policy, rate limits, secrets, provider settings, live database, or deployment configuration were changed. These require confirmation of guest product policy and deployed topology.

## Verification context
The no-deploy GitHub Actions workflow on commit `922c1fbfd28be69e43f0b05399253bb3efea6f12` completed successfully, including production build, TypeScript check, local API startup, and project verification tests. This is not a substitute for staging/browser tests or live provider and gateway inspection.
