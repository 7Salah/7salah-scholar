# V27 AI Routes, API Cost Exposure, and Configuration Review — 2026-12-17

Branch: `upgrade/v27-progressive-experience`
Reviewed head before this report: `04ca0ecdb18b3624f3680d4f3a2825b76a4e9e06`

## Scope and method

Source-level review of `ai-research.ts`, `src/research-api.ts`, `src/research/usage-analytics.ts`, and API middleware/configuration in `server.ts`.

No live API keys, cloud billing console, production traffic, Firebase project, or deployment configuration was accessed. No external AI API was called. No code, secret, or deployment setting was changed.

## Findings

### High — Direct Gemini-backed AI endpoints have no route-level authentication or visible rate/quota guard

The following routes are registered by `registerAiResearchRoutes`:
- `POST /api/ai/web-grounding`
- `POST /api/ai/research`
- `POST /api/ai/analyze`
- `POST /api/ai/flashcards`
- `POST /api/ai/maps-grounding`

None of these route handlers references `requireAuth`, optional-auth resolution, `checkIpRateLimit`, or the research quota helper. The global `/api` middleware shown in `server.ts` applies CORS and JSON parsing, not authentication or a general rate limit.

These handlers invoke Gemini and/or Google Maps services. Consequently, a caller who can reach the API can submit repeated billable requests without a per-user or per-IP limit enforced in these route handlers. The exact financial exposure depends on provider quotas, billing settings, and any upstream gateway protections, none of which were inspected.

**Recommended remediation:** add a shared server-side limiter before expensive provider calls, keyed by trusted client IP and authenticated UID when available; add per-route cost-aware quotas and concurrency limits; reject oversized inputs before provider invocation; add monitoring and provider budget alerts. Decide which features are guest-accessible before requiring sign-in, so the fix does not unexpectedly break the product's intended guest experience. Do not rely on client-side throttling.

### Positive contrast — Research brief routes already implement explicit limits

`POST /api/research/brief` checks an IP window and consumes a daily search quota using optional authenticated UID plus IP. The rewrite, follow-up, and study-plan routes apply an IP window. These controls are process-local according to the previously reviewed usage analytics implementation; they do not provide a shared distributed limit across multiple server instances.

This distinction should be preserved when adding protection to the direct AI endpoints.

### Medium — PDF size validation exceeds the effective global JSON body limit

- `server.ts` configures the ordinary JSON parser with an 8 MB request-body limit.
- The document-analysis handlers accept a base64 PDF string and contain an 18 MB decoded-file policy (approximately 26 MB base64 length).
- The ordinary parser runs before route registration and rejects requests larger than 8 MB, before the route's advertised 18 MB check can be reached.
- Therefore the effective maximum upload through these JSON routes is substantially below the handler's stated 18 MB PDF limit.

**Recommended remediation:** either align the documented and enforced PDF limit with the 8 MB JSON request limit, or implement a dedicated authenticated streaming/multipart upload path with a carefully bounded parser. Do not simply raise the global JSON limit, as that expands memory/DoS exposure for every ordinary API route. Add integration tests at the boundary.

### Medium / conditional — Server reads a Vite-prefixed Gemini key as a server secret

`getApiKey()` falls back to `process.env.VITE_GEMINI_API_KEY` after server-only key names. Vite-prefixed environment variables are conventionally exposed to client bundles when available during a Vite build. This code alone does not prove that a key is currently configured or bundled, but using a `VITE_` variable for a privileged server API key creates a risk of accidental client exposure.

**Recommended remediation:** use only server-only names such as `GEMINI_API_KEY` or `API_KEY` for backend provider credentials. Search build-time environment configuration and built assets for accidental exposure before rotating or removing any key. Never paste secrets into source or audit reports.

### Medium / conditional — Maps configuration endpoint returns the browser API key

`GET /api/maps/config` returns the configured Google Maps key to every caller and marks the value as a demo key. Browser Maps keys are often intentionally public, so returning a key is not automatically a secret leak. Its safety depends on provider-side application/API restrictions, quotas, and billing controls. Those settings are outside this repository and were not verified.

**Recommended remediation:** verify the key is restricted to the intended website origins and only required APIs, remove demo/test attribution if it is not appropriate for production, and monitor quotas. If the key is unrestricted or has unintended APIs enabled, restrict/rotate it through the provider console.

### Positive control — Research endpoints bound input sizes and use external fetch timeouts

The reviewed research routes clean/limit topic and follow-up text, cap returned message history, and use bounded external fetch timeouts for scholarly source retrieval. These are useful controls, but they do not replace request quotas or authentication decisions.

## Verification status

- Source review: completed for the files listed above.
- Runtime/API abuse tests: not run.
- Provider billing/quota settings: not inspected.
- Environment values and built frontend bundles: not inspected.
- CI/browser integration tests: not run for this docs-only review.
- No code, secrets, provider settings, database, branch merge, or deployment was changed.

## Release gate

Before public release, protect the direct AI endpoints with server-side quotas and concurrency limits, reconcile the PDF upload limit, and verify provider key restrictions. Confirm the intended guest/authenticated access policy before implementing middleware. Keep `main` unchanged until these items have been implemented and tested.
