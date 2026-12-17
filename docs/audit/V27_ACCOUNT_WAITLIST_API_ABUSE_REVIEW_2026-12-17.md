# V27 Account, waitlist and API abuse review — 2026-12-17

Branch: `upgrade/v27-progressive-experience`
Reviewed: `src/account-routes.ts`, `src/usage-analytics.ts`, `src/research/components/PremiumWaitlistPage.tsx`, `src/research/api.ts`, `src/research/firestoreService.ts`, `src/profile/components/AccountSettingsTab.tsx`, `src/server.ts`, and `src/middleware/auth.ts`.

Source-level review only. No code or database changes.

## High priority — unauthenticated waitlist records can be queried and modified by email

The guest waitlist flow intentionally accepts an email without requiring Firebase sign-in. However:
- `GET /api/waitlist/status?email=...` accepts an unauthenticated caller-supplied email and returns whether a record exists, its price choice, and its creation timestamp.
- `PATCH /api/waitlist/price` accepts an unauthenticated caller-supplied email and changes the matching record's price choice.
- `POST /api/waitlist` can create a guest record for any syntactically valid, non-disposable email without proving control of that mailbox.
- `findWaitlistEntry` searches by normalized email when no UID is supplied.

This allows email-based record enumeration and modification, and lets an unauthenticated person reserve another person's address in the guest waitlist. The returned data is limited, but the ownership boundary is missing.

### Recommended remediation
Preserve guest signup only with a mailbox-verification or one-time capability flow. Bind subsequent status/updates to a high-entropy, short-lived or revocable capability token, not the email address. For signed-in users, derive identity from the verified Firebase token and ignore request-body email. Do not simply remove guest support without coordinating the UI and migration path.

## High priority — account deletion flow does not delete the Firebase Authentication account

The account settings UI calls `DELETE /api/account/me`, then attempts to delete selected Firestore records, signs the user out, and displays the account-deleted success state.

The server endpoint:
- purges analytics, daily quota, and matching waitlist records;
- attempts to delete the SQL `users` row but suppresses SQL errors;
- does not call Firebase Admin `deleteUser(uid)`.

Therefore the Firebase Authentication identity remains and can sign in again. The current operation is a partial data cleanup/sign-out, not complete account deletion.

The Firestore cleanup is also bounded: it queries up to 200 documents per selected subcollection and filters by `userId == uid`; errors are caught per collection. This may leave additional or differently shaped records. A complete deletion workflow needs a server-owned inventory of all user data, pagination/batched deletion, auditable completion status, and Firebase Auth deletion after cleanup succeeds. Require recent reauthentication for sensitive deletion and make partial failure visible rather than reporting success.

## Medium priority — IP rate limiting trusts the raw first X-Forwarded-For value

`server.ts` configures Express with `trust proxy = 1`, while `extractClientIp` independently reads the first value in the raw `X-Forwarded-For` header. If the upstream proxy preserves client-supplied XFF values instead of overwriting/sanitizing them, callers may choose the IP key used by the in-memory limiter and rotate it to evade limits.

Use Express's trusted `req.ip` (after verifying the deployment proxy topology) rather than parsing the raw header independently. Confirm the hosting proxy behavior before changing this.

## Medium priority — rate limiting is process-local and volatile

The IP sliding-window limiter uses an in-memory Map, and daily quotas/analytics are stored in process memory with persistence handled separately. Limits may reset on restart and are not shared between multiple server instances. This is not necessarily a bug for a single-instance low-traffic deployment, but it is not a reliable distributed abuse-control boundary. Document the single-instance assumption or move enforcement to a shared durable store before scaling.

## Positive controls observed
- Optional auth rejects malformed/expired bearer tokens rather than silently treating them as guests.
- Authenticated waitlist requests derive UID and email from the verified Firebase token.
- Account deletion endpoint requires a valid Firebase ID token.
- CORS origins are allowlisted in production.
- Ordinary JSON body parsing has a bounded 8 MB limit; the larger media route has a separate parser and auth middleware.

## Required verification before remediation release
1. Add API tests for guest waitlist email enumeration, cross-email price mutation, unverified enrollment, and authenticated account ownership.
2. Design and test a guest email verification/capability flow before changing the existing waitlist contract.
3. Test complete deletion with more than 200 records per subcollection, partial Firestore failure, SQL failure, Firebase Auth deletion, and re-login denial.
4. Verify reverse-proxy XFF behavior in the actual hosting environment; test forged and rotated headers.
5. Test rate-limit behavior across restart and multiple instances if the service is scaled.

## Limitations
No live production API tests, Firebase Auth deletion tests, Firestore rules inspection, deployment proxy inspection, or staging integration tests were run. No code, data, or deployment was changed. These findings do not certify readiness.
