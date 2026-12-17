# V27 Institution Directory Public Profile Privacy Review — 2026-12-17

## Scope
Static source review of `src/institutions-api.ts` on the development branch. No production database, browser session, or live API was accessed. No runtime behavior is claimed.

## Finding: institution profile endpoint publishes membership and academic-profile fields

### Evidence
- `GET /api/institutions/:idOrSlug` is registered without an authentication middleware. It optionally validates a supplied Firebase bearer token, but requests without an authorization header continue.
- When the SQL database is available, the handler selects up to 100 `institutionMembers` rows and returns them as `members`, including `memberName`, `memberHandle`, `academicLevel`, `faculty`, `role`, and `createdAt`.
- The same public response selects up to 60 `profiles` rows and returns `name`, `field`, `faculty`, `academicLevel`, `academicTitle`, and `university` under `scholars.sqlProfiles`.
- The response also includes network-bridge profile records matching institution names. The source shown here does not establish that every such profile has separately opted into appearing on a public institution page.

### Risk / product decision
A visitor who is not signed in can receive a roster containing identifiable member names/handles and academic attributes, including membership timestamps. This may be intended as a public community directory, but the code reviewed does not demonstrate per-user visibility consent or a privacy setting controlling these fields. Self-reported membership metadata can also be published to other visitors.

Do not silently remove the roster or change the institution-page experience without a product decision. Before release, decide whether membership is public by default, whether members can opt out, and which academic attributes (especially academic level, faculty, academic title, and join date) are appropriate to expose. Prefer an explicit server-enforced visibility preference and a minimal public projection; keep private fields out of unauthenticated responses.

## Positive controls observed
- Invalid/expired bearer tokens are rejected when an Authorization header is supplied.
- Institution join and leave operations require a verified Firebase-authenticated account.
- Admin write routes use `requireAdmin` middleware.
- Media path resolution checks that resolved paths remain inside the institution media directory.

## Verification status
- Static source inspection only.
- No live database query, unauthenticated HTTP request, browser test, or user-consent flow test was run.
- No code behavior was changed in this review.
- This report is documentation only and does not authorize merging or deployment.
