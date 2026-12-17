# V27 Waitlist Privacy and Account Deletion Review — 2026-12-17

## Scope
Reviewed `src/account-routes.ts` and the waitlist storage helpers in `src/usage-analytics.ts`. This was a source-only review. No production database, analytics store, Firebase Auth account, or deployment was accessed or changed.

## Confirmed findings

### 1. Waitlist status can be queried by an unverified email address
- `GET /api/waitlist/status` accepts an optional Firebase token, but when no authenticated user is present it accepts `req.query.email`.
- `getWaitlistStatus(null, email)` searches stored waitlist records by normalized email.
- The response reveals whether the email joined, its selected price preference, and the join timestamp.
- IP rate limiting reduces request volume but does not establish ownership of the email address.
- Risk: email-based membership and preference disclosure (enumeration/privacy issue).

### 2. Waitlist price preference can be changed by supplying an email address
- `PATCH /api/waitlist/price` accepts an optional token and falls back to `req.body.email`.
- `updateWaitlistPriceChoice({ uid: null, email, priceChoice })` locates the entry by email and changes its stored preference.
- A valid email format is not proof of mailbox ownership; the endpoint does not require a verified Firebase email or a one-time capability token.
- Risk: unauthorized modification of another person's waitlist preference.

### 3. Guest waitlist registration has no ownership proof
- `POST /api/waitlist` permits guest registration using a submitted email address.
- This may be an intentional low-friction product choice, but the system needs a verified-email or capability-token step before exposing or modifying that record later.
- Do not simply disable guest registration without a product decision; doing so changes the registration experience.

### 4. Account deletion reports success despite incomplete cleanup
- `DELETE /api/account/me` removes analytics data and attempts to delete the SQL user row.
- SQL deletion errors are swallowed, and the endpoint still returns `{ ok: true }`.
- This route does not delete the Firebase Authentication identity and does not prove that related Firestore, storage, community, or institution data were removed.
- Risk: user receives a success response while personal data and/or the sign-in identity may remain.
- The operation needs a server-side deletion workflow with explicit per-system outcomes, retryable cleanup, and a truthful partial-failure state. Firebase identity deletion should occur only after the required data-cleanup stages have been handled safely.

## Recommended remediation order
1. Stop unauthenticated email-based waitlist status lookup and price mutation, or introduce an opaque, high-entropy, expiring capability token delivered to the email owner.
2. For signed-in waitlist operations, require a verified Firebase email and bind the operation to the authenticated UID/email relationship.
3. Decide whether guest waitlist joining remains supported; if yes, add an email verification step before status/preferences become accessible.
4. Redesign account deletion as an auditable, retryable workflow. Do not return full success while any required cleanup step failed or remains unverified.
5. Add regression tests for email enumeration, unauthorized preference changes, unverified email claims, deletion partial failure, and retry behavior.

## Compatibility and verification notes
- No code changes were made in this review because the safe waitlist remedy depends on a product decision about guest registration and email verification, and account deletion requires a coordinated cross-system design rather than a local route patch.
- No live data was queried, changed, or deleted.
- The latest CI run at review time passed build, TypeScript, local API startup, and project verification tests; it does not exercise these email-ownership cases against a staging identity provider or database.
- Browser, Firebase emulator, staging database, and end-to-end deletion tests remain outstanding.

## Release status
- Findings are documented on `upgrade/v27-progressive-experience` only.
- No merge to `main` and no deployment were performed.
