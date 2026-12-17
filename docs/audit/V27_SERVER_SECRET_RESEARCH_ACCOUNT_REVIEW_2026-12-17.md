# V27 Server Secret Configuration and Research Endpoint Review — 2026-12-17

## Scope
Static source review of `server.ts`, `live-voice.ts`, `src/research-api.ts`, `src/account-routes.ts`, and `firestore.rules` on `upgrade/v27-progressive-experience`.

This is a source review only. No production environment, Firebase project, Supabase database, browser session, or live API was accessed.

## Finding 1 — Client-build Gemini key could be promoted into a server secret

**Before remediation:** `live-voice.ts` had already been changed to read only `GEMINI_API_KEY`, but `server.ts` still copied `VITE_GEMINI_API_KEY` into `GEMINI_API_KEY` during environment loading. `src/research-api.ts` also still read `VITE_GEMINI_API_KEY` directly. This meant the earlier Live Voice hardening did not fully remove the client-build variable as a server credential source.

**Remediation committed on the development branch:**
- Removed `VITE_GEMINI_API_KEY` from the server-side research API key fallback.
- Removed the `VITE_GEMINI_API_KEY` to `GEMINI_API_KEY` promotion in `server.ts`.
- Kept the server-only `GEMINI_API_KEY` and existing generic `API_KEY` fallback.
- Added static regression assertions to `scripts/verify-security-guards.mjs` to prevent reintroducing the Vite-prefixed variable in those server paths.

This does not prove provider-side key restrictions or deployment environment hygiene; those still require configuration review.

## Finding 2 — Research auxiliary endpoints lack authenticated identity and daily quota enforcement

The main `POST /api/research/brief` route performs optional Firebase-token validation, applies an IP rate limit, and consumes the search quota.

The auxiliary routes `POST /api/research/rewrite-level`, `POST /api/research/followup`, and `POST /api/research/study-plan` apply an IP rate limit (30 requests per minute in the current source), but do not resolve or require an authenticated user and do not consume the daily research quota. When the server AI key is configured, these routes can invoke Gemini using client-supplied brief data.

**Risk:** an unauthenticated caller can potentially consume provider resources within the per-process IP limit. The limiter is process-local, so it is not a distributed/global quota across multiple server instances.

**Required follow-up:** choose whether these routes should require a verified Firebase identity, consume a per-user quota, and/or accept only server-issued brief identifiers. Do not implement a client-identity-only workaround; ownership must be server-verifiable. Add integration tests after the policy is chosen.

## Finding 3 — Account deletion response can report success after partial cleanup

The `DELETE /api/account/me` route removes analytics data and attempts to delete the SQL user row, but suppresses SQL deletion errors and still returns `{ ok: true }`. This route does not itself delete the Firebase Authentication identity or demonstrate complete cleanup of Firestore and waitlist records.

This is a partial-deletion/reporting risk, not proof that every deployment currently leaves data behind. A complete fix needs a defined deletion workflow, provider-side identity deletion, bounded/retried cleanup, and an explicit partial-failure state. No change was made because the necessary cross-system deletion contract and live environment are not available for safe verification.

## Finding 4 — Firestore saved-brief schema mismatch remains

The Firestore rules' `isValidSavedBrief` allowlist does not include `completedStudySteps`, while the client save flow has previously been identified as writing that field. Such writes can be rejected by the rules. This needs a client/rules contract test and should be resolved together, not by weakening the allowlist broadly.

## Verification status

- Source inspection: completed for the files listed above.
- Static regression assertions: added for the Gemini key-source boundary.
- GitHub Actions run `50114188823` was created for the new code commit but was cancelled during dependency installation; build, TypeScript, and project tests were skipped. Therefore the new change is **not yet CI-verified**.
- Browser, Firebase emulator, live Firebase Auth, Firestore, Supabase RLS/catalog, staging API, and production configuration tests: not performed.
- No database migration or live-data mutation was performed.
- No merge or deployment was performed.

## Release blockers / decisions

1. Resolve the policy and quota design for the three research auxiliary endpoints.
2. Implement and test complete account deletion semantics, including truthful partial-failure reporting.
3. Align the saved-brief client payload with Firestore rules and add emulator tests.
4. Review deployment secrets and provider-side API-key restrictions.
5. Complete staging integration and browser tests before release approval.
