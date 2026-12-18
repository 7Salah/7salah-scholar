# V27 Account Deletion Audit — 2026-12-18

## Scope and safety

Source-level review of the V27 development branch only. No production Firebase project, Firestore data, SQL database, Storage bucket, or user account was accessed or modified. No account was deleted. No deployment or merge was performed.

Branch: `upgrade/v27-progressive-experience`  
Reviewed head: `6a9cd6a89d4ac569ea5ed92429aabd91e720fd0b`

## Findings

### 1. Firestore ownership inventory

The repository's active Firestore client data access is concentrated in `src/research/firestoreService.ts`. The known user-owned paths are:

- `users/{uid}`
- `users/{uid}/briefs/{briefId}`
- `users/{uid}/feedback/{feedbackId}`
- `users/{uid}/linkReports/{reportId}`
- `waitlist/{uid}`

The deletion helper queries the three known subcollections by `userId == uid` in batches of 200 until each query is empty, deletes `waitlist/{uid}` when present, then deletes `users/{uid}`. Errors are thrown through `handleFirestoreError`; a failed cleanup prevents the caller from proceeding to later deletion stages.

Important limits:

- This is a client-SDK deletion path governed by deployed Firestore rules, not an Admin SDK/server-owned cleanup.
- It only knows the three listed subcollections. A future subcollection must be added to the deletion inventory and tests.
- Query-based cleanup only sees documents carrying the expected `userId` field. Legacy or malformed documents without it are not proven to be removed.
- Deleting `users/{uid}` does not cascade to Firestore subcollections.

### 2. Emulator and rules-test readiness

The branch tree has no `firebase.json` or `.firebaserc`. `package.json` has no Firebase Emulator Suite test script or emulator dependency. Therefore Firestore rules and deletion behavior have not been validated in an emulator. Static CI checks are not a substitute for emulator tests.

The existing rules explicitly define owner-only access for the parent user document, the three known subcollections, and the waitlist entry. The saved-brief `completedStudySteps` field is allowed by the current source rules, but those rules have not been deployed or emulator-tested as part of this audit.

### 3. Firebase Authentication deletion and reauthentication

The browser helper `deleteCurrentAuthUser()` calls Firebase client `deleteUser(user)`. The current UI catches `auth/requires-recent-login` and asks the user to sign out, sign in again, and retry.

No provider-specific reauthentication helper is present. Sign-in methods in the inspected client include Google popup and email-link sign-in. A reliable in-app reauthentication flow must account for the actual provider attached to the account and be tested; it should not be guessed.

The server-side `adminAuth` is initialized for token verification, but the account deletion route does not call `adminAuth.deleteUser(uid)`. Authentication deletion remains a client-side final step.

### 4. Server-side data and relational database

`DELETE /api/account/me` verifies the Firebase bearer token, deletes the SQL `users` row, and purges usage analytics/waitlist records. SQL errors return `503 ACCOUNT_DELETION_RETRY`.

The Drizzle schema has user-owned `profiles`, `rooms`, and `student_memory` rows referencing `users` with `ON DELETE CASCADE`. These are expected to be removed when the SQL user row is deleted. This expectation still needs a real isolated PostgreSQL integration test for deletion and cascade behavior; the current CI XP/quota tests do not establish it.

### 5. Other persisted data not covered by account deletion

The Express application persists a separate `.data/academic-network.json` store with profiles, connections, study rooms, room messages, shared room material, community posts, groups, group messages, group tasks, and media-upload usage. The account deletion route does not currently purge or anonymize these records.

The server also writes uploaded media to a local `uploads` directory. No account-deletion cleanup for owned media files was found in the inspected flow.

This area needs a product-level retention policy before implementation: deleting a student's identity should not accidentally destroy shared group work or conversations belonging to other students. Define per-record behavior (delete, anonymize, transfer ownership, or retain under a documented basis) and clean up media only after references are safely handled.

### 6. Browser-local data

Profile and saved-post state are stored in browser `localStorage` using keys including `7s_profile_v2_{id}` and `7s_saved_posts_{id}`. Existing research history cleanup is invoked by one deletion UI, but the reviewed flow does not establish comprehensive removal of every user-scoped browser key on every device. Browser-local data on other devices cannot be remotely erased by this client-only approach.

## Required implementation sequence

1. Approve a record-by-record retention policy for JSON-store records, shared group/room content, and uploaded media.
2. Add a Firebase Emulator configuration and rules tests covering owner access, cross-user denial, valid/invalid saved-brief fields, pagination beyond 200 documents, legacy documents without `userId`, and partial cleanup failures.
3. Add an isolated PostgreSQL deletion test proving the intended foreign-key cascades and retry behavior.
4. Design a server-owned, resumable deletion job with explicit per-system checkpoints. It must be idempotent, avoid reporting completion while any required stage is pending, and preserve a safe retry path.
5. Decide and test the authentication deletion strategy: recent provider-aware reauthentication or a server-admin finalization step after verified ownership and all cleanup checkpoints.
6. Add tests that fail when a new user-owned Firestore collection, SQL table, JSON-store record family, or upload path is introduced without a deletion-policy entry.
7. Only after emulator, isolated database, and staging tests pass should production deployment be considered. Production migration/deployment requires separate explicit approval.

## Release status

Account deletion is not yet proven complete across all persistence systems. This branch remains separate from `main`; do not merge or deploy based on this source audit.
