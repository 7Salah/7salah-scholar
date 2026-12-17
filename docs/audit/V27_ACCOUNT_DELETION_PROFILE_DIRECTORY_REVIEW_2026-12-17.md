# V27 Account Deletion and Profile Directory Security Review

Date: 2026-12-17  
Branch: `upgrade/v27-progressive-experience`  
Scope: source-code review only. No live Firebase, Firestore, Supabase, or SQL environment was accessed or changed.

## 1. Account deletion endpoint is not a complete account deletion

Reviewed: `src/account-routes.ts`, `src/usage-analytics.ts` references, and the account route registration in `server.ts`.

The `DELETE /api/account/me` handler:
- requires a valid Firebase ID token;
- calls `deleteUserAnalyticsData(uid, email)`;
- attempts to delete the matching SQL user row;
- catches and ignores every SQL deletion error;
- returns `{ ok: true }` after that attempt.

The handler does not call Firebase Admin `deleteUser(uid)`, does not perform Firestore document cleanup, and does not report partial failure if the SQL delete throws. The endpoint therefore confirms only that the handler reached its response path, not that the user's account and all associated data were erased.

This is a confirmed source-level behavior. The precise data remaining in deployed Firebase/Firestore/SQL depends on the actual deployment and data model, which were not inspected.

### Required remediation before claiming account deletion is complete
1. Define the authoritative account-deletion contract and enumerate every data store and collection/table owned by a user.
2. Implement a server-side, authenticated deletion workflow with idempotent steps and durable progress/status.
3. Delete Firebase Auth identity only after required ownership checks and cleanup orchestration are safely completed.
4. Ensure Firestore/SQL cleanup is paginated and does not silently swallow failures.
5. Return an explicit completion or partial-failure status; do not return success when required stores remain unprocessed.
6. Add integration tests using disposable staging identities and test data. Do not run destructive tests against production.

No deletion code was changed in this review because the full data inventory and staging environment are not available.

## 2. Profile table has a broad public SELECT policy in the base schema

Reviewed: `schema.sql`.

The base schema enables RLS on `profiles` and creates:
`create policy "read" on profiles for select using(true);`

It revokes broad UPDATE from authenticated users and grants UPDATE only on selected profile columns, which is a useful column-level write restriction. However, the reviewed schema does not show a corresponding column-level SELECT restriction or a public-directory view. If the deployed table grants SELECT on the table to anonymous/authenticated roles, RLS allows reading every row and the granted columns may be selectable.

This does not by itself prove that sensitive fields are exposed: the exact deployed table columns, grants, additional policies, views, and API roles must be inspected in the live catalog. The client selecting a limited list of columns is not a security boundary.

### Required verification/remediation
1. Inspect deployed `information_schema.columns`, table/column grants, RLS policies, views, and role memberships.
2. Decide which profile fields are intentionally public and which require owner-only access.
3. Prefer an explicit public-directory view with a minimal field allowlist, while keeping private profile fields behind owner-authorized access.
4. Add tests that attempt to select non-directory columns as anon and authenticated users.

No live catalog was queried and no SQL migration was applied.

## 3. Readiness impact

- Account deletion: **blocker** for any claim of complete account erasure.
- Profile directory: **verification blocker** until deployed grants and actual columns are checked.
- No browser, staging integration, or destructive lifecycle tests were run.
- No production database or account was modified.

## 4. Next safe steps

Use a disposable staging project to verify deployed grants and exercise the full account deletion lifecycle. Keep production untouched. Resolve the branch/main divergence separately before any merge decision.


## 5. Additional deletion-path findings from Firestore rules and analytics persistence

Additional reviewed files: `firestore.rules` and `src/usage-analytics.ts`.

- Firestore rules define owner deletion for `/users/{userId}` and its known `briefs`, `feedback`, and `linkReports` subcollections, plus the user's `/waitlist/{userId}` document. Deleting a parent Firestore document does not automatically delete its subcollections; a complete server-side deletion process must enumerate and recursively/page through owned descendants.
- The current server deletion endpoint does not call a Firestore cleanup routine. A separate client cleanup approach previously reviewed is bounded to 200 documents per collection, so it cannot be treated as proof that arbitrarily large user-owned collections are fully removed.
- `deleteUserAnalyticsData` removes selected UID-linked analytics/quota/waitlist entries and calls `flushUsageStoreNow()`. That persistence helper catches filesystem write/rename failures and only logs them. The account route then continues to its success response. Thus even the local analytics purge can fail to persist while the endpoint still reports success.
- The analytics store also holds aggregate topic-search records, feedback, and link reports without a per-user UID association in the reviewed data shape. They cannot safely be individually attributed to the deleting user from this store's current record schema. Retention/aggregation policy should be documented rather than falsely claiming all such records were erased.

These are source-level findings; actual deployed persistence, collection population, and data-retention obligations require environment and product-policy verification.
