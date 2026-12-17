# V27 Admin and Study-Room Identity Integrity Review — 2026-12-17

## Scope
Source review of the verified-admin routes and study-room creation path in `server.ts`, plus static security regression guards. No production database, deployment, or live account was accessed or changed.

## Confirmed issues fixed on this branch

### 1. Study-room host display identity accepted from request body
- `POST /api/rooms` correctly required Firebase authentication and derived `hostId` from the verified token, but previously accepted `hostName` and `hostHandle` from the client.
- This allowed a user to create a room whose visible host label impersonated another person, even though the underlying host UID remained correct.
- The route now derives the host display name and handle from the server-side profile, with verified-token claims as fallback.
- Static regression assertions verify that body-supplied host labels are not used.
- Fix commit: `82ead3cbd86137b911315a0c1a24c2dd30a2ca2b`.
- Test commit: `a93e2ef469124f5fcf90115ff95b05a79a80dfa3`.

### 2. Public username could trigger verified badge assignment
- The admin overview helper previously marked any profile whose public username matched a hard-coded handle as verified, independently of the authenticated admin UID.
- This was a profile-integrity flaw: control of that public handle could cause a verified badge to be assigned when an admin opened the overview. It did not grant admin API access.
- The hard-coded handle lookup was removed. The helper now only updates the profile belonging to the already authenticated, allowlisted admin UID.
- Static regression assertion added to prevent reintroducing handle-based verification.
- Fix commit: `9df0cd2defe5a4cdada8ffe0b5a89ff94c5969b4`.
- Test commit: `7aa5a882d6ad16f3d3c9f16467f734c6f769649b`.

## Admin route controls reviewed
- Admin overview and moderation endpoints use `requireVerifiedAdmin`, which first verifies the Firebase ID token and then requires an email accepted by `isConfiguredAdminEmail` with `email_verified === true`.
- User moderation resolves the target profile server-side and does not accept a client role as authority.
- The route prevents suspending the current administrator and the reserved administrator profile.
- Post moderation resolves the target post by server-side ID.
- Admin overview returns broad profile, room, group, and post data only to the verified-admin route; access control is therefore a critical boundary and should be exercised with positive and negative integration tests.

## Remaining verification gaps
- The room host display fix and verified-badge fix have static regression assertions, but require the latest CI run to pass.
- Admin allowlist environment configuration and Firebase claims were not inspected in a deployed environment.
- No browser, staging, multi-user authorization, or production test was run.
- In-memory application state remains process-local; this review did not assess multi-instance persistence.

## Status
- Fixes are committed to `upgrade/v27-progressive-experience` only.
- No database migration or live write was performed.
- No deployment or merge to `main` was performed.
