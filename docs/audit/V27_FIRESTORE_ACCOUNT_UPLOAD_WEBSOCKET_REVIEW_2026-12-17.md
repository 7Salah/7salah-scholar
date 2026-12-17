# V27 Firestore, Account Deletion, Upload, and WebSocket Review — 2026-12-17

Branch: `upgrade/v27-progressive-experience`
Reviewed head before this report: `5ea19d96e0f296d8e50995847fb382b6d83669ee`

## Scope and method

Source-level review of `firestore.rules`, `src/research/firestoreService.ts`, `src/lib/firebase.ts`, `src/profile/components/AccountSettingsTab.tsx`, `src/account-routes.ts`, `src/middleware/auth.ts`, `src/institutions-api.ts`, and relevant middleware, upload, WebSocket, and admin sections in `server.ts`.

No production database, Firebase project, storage bucket, or deployment was accessed or modified. No browser or emulator tests were run. Findings below are source-level unless stated otherwise.

## Findings

### High — Firestore rules reject a field written by the saved-brief service

- `saveUserBriefToFirestore` writes `completedStudySteps` on both create and update.
- `firestore.rules:isValidSavedBrief` does not include `completedStudySteps` in its `keys().hasOnly(...)` allowlist and does not validate its type/size.
- Result: writes containing this field are rejected by the current rules, even though the service intentionally persists it.
- Safe remediation: add `completedStudySteps` to the allowed optional fields and require it to be a list with a bounded size (the client currently caps it at 100). Validate element types if the chosen rules implementation can do so reliably.
- Required verification: Firebase Emulator Suite rules tests for create/update with valid values, oversized lists, invalid field types, and cross-user access. Do not deploy a rules change based only on source inspection.

### High — Account deletion is not complete or reliably atomic

- `DELETE /api/account/me` removes analytics and quota/waitlist data, then attempts to delete the SQL user row while suppressing SQL errors. It returns success without deleting the Firebase Authentication user.
- The client then invokes `deleteAllUserFirestoreData`; the function queries at most 200 documents per each of `briefs`, `feedback`, and `linkReports`, and commits a single batch per collection.
- The client subsequently deletes the parent `users/{uid}` document. Firestore parent-document deletion does not cascade to subcollection documents; any documents beyond the query limit remain.
- If a Firestore operation fails, `handleFirestoreError` throws. The profile settings flow catches that error and avoids the success toast/sign-out, but server-side deletion has already occurred. This creates a partial-deletion state.
- Safe remediation: design a server-owned, resumable deletion workflow with explicit per-system completion state, paginated/batched Firestore cleanup, SQL error handling, recent-authentication checks, and Firebase Auth deletion only after all required cleanup succeeds. Define retry/recovery behavior before changing the endpoint.

### Medium — Firestore account deletion and rules need lifecycle tests

- The rules require a signed-in, email-verified owner for the relevant user and waitlist paths. The client deletion flow relies on the current user's Firestore permissions.
- The current deletion function deletes the parent user document after processing known subcollections, but it does not inventory arbitrary future subcollections.
- Add a deletion inventory test whenever a new user-owned collection/subcollection is introduced. Keep server Admin SDK cleanup and client rules-governed cleanup responsibilities explicit.

### Positive control — Community media upload is authenticated

- The `/api/community/media` JSON parser is mounted with `requireAuth` before the handler.
- The handler uses `req.user.uid`, not a caller-supplied user ID, for ban checks and per-user upload accounting.
- It checks allowed media MIME labels, file signatures, decoded size limits, and daily per-user count/byte quotas.
- The quotas and usage map are process-local; they are not a distributed abuse control for multi-instance deployments.

### Positive control / operational dependency — Institution media upload

- `POST /api/admin/institutions/:id/media` is protected by `requireAdmin`, which verifies the Firebase ID token and checks the SQL-backed admin status.
- The handler accepts only PNG/JPEG/WebP, enforces a 5 MB limit, validates image signatures, and checks resolved paths before writing.
- The route writes to local filesystem storage and updates SQL metadata. Production correctness therefore depends on persistent writable storage and coordinated backup/cleanup; this was not verified against the deployment environment.

### Medium — WebSocket room membership is connection-scoped, not a substitute for persistent authorization

- The WebSocket connection requires an initial Firebase-token-authenticated `hello` before processing room operations.
- Private room joins check host identity, linked-group membership, or the room code; public rooms are joinable by authenticated peers.
- Subsequent room chat, study sync, timer, and RTC relay actions require the peer to be present in the in-memory room membership map.
- This is a reasonable connection-scoped gate for the current in-memory design, but room membership and rate limits are process-local. It is not durable or shared across replicas. Review again before horizontal scaling or moving room state to a separate service.

## Verification status

- Source review: completed for the files listed above.
- Static CI: prior successful CI run #203 applies to code commit `5569cca5e386a2b20d504b3923ded4922f8cc5f8`; it does not prove these Firestore rules work against a live Firebase project.
- Firestore emulator/rules tests: not run.
- Browser/integration tests: not run.
- Live database and Firebase Auth state: not inspected.
- Deployment/storage persistence: not verified.
- No code, database, rules deployment, branch merge, or production deployment was performed in this review.

## Release gate

Do not approve production release or account-deletion claims until the Firestore field mismatch is covered by emulator tests and the account-deletion workflow has a tested, resumable cross-system design. Keep the current branch separate from `main`.
