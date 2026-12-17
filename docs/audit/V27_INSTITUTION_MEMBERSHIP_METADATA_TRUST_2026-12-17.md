# V27 Institution membership metadata trust review — 2026-12-17

Branch: `upgrade/v27-progressive-experience`
Reviewed: `src/institutions-api.ts`, `src/db/schema.ts`, `src/db/users.ts`, and the institution join/detail routes.

## Finding: account identity is server-bound, but member display/academic metadata is client-asserted

The join route correctly requires a verified Firebase ID token and derives `memberKey` from the verified token UID. It does not accept a client-supplied memberKey, which closes the earlier identity-spoofing path.

However, it currently accepts `memberName`, `memberHandle`, `academicLevel`, and `faculty` from `req.body` and writes them directly to `institution_members`. The public institution detail route returns these fields for up to 100 members. The same request may also copy `faculty` and `academicLevel` into the authenticated user's own SQL profile and student-memory record.

Impact:
- A user can choose an arbitrary display name/handle for their own membership card. This is not account takeover, but it can mislead other students or impersonate another person's public display identity.
- A user can claim any academic level or faculty in the institution member list. These fields are not verified by the institution join route and must not be displayed as verified credentials.
- The current schema has no verification/provenance flag on institution member academic metadata.

## Existing positive controls
- Invalid or expired Authorization bearer tokens are rejected.
- Join and leave require a Firebase-authenticated user.
- Membership identity is derived from `fbUser.uid`.
- The unique key is institution + verified member UID.
- Institution administration routes use `requireAdmin`.

## Recommended remediation (not applied)
1. Keep the verified Firebase UID as the only membership identity.
2. Resolve the member's own profile on the server after `getOrCreateUser`; do not treat request-body name/handle/academic fields as trusted.
3. If users may self-declare academic details, store/label them explicitly as self-reported and never imply institutional verification. Prefer deriving display name from the user's own saved profile or Firebase display name.
4. Add a server-controlled verification/provenance field before presenting any academic level/faculty as verified.
5. Keep public member responses to the minimum fields needed by the UI.
6. Add API tests for arbitrary name/handle/level/faculty payloads, token mismatch/expiry, duplicate join, and cross-account membership isolation.

## Additional note
The profile and student-memory upserts in this route are scoped to the authenticated user's own SQL user row. The current issue is metadata integrity, not demonstrated cross-user write access.

## Limitations
Source-only review. No live DB inspection, browser/API integration test, or staging test was performed. No code or database changes were made. This report does not certify the endpoint as production-ready.
