# V27 Institution Membership Identity Boundary Review

Date: 2026-12-16
Branch: `upgrade/v27-progressive-experience`
Reviewed source commit: `cd8b34db094e6f8e43a9373a47ea0f6b4a0eafde`

Status: source review only. No runtime code, institution membership rows, PostgreSQL data, or production configuration were changed.

## Executive finding

The institution membership endpoints intentionally support both signed-in users and guests. However, the current implementation does not clearly separate authenticated Firebase identities from guest-generated identifiers. When a Firebase token is missing or invalid, the helper returns `null`; the join/leave routes then fall back to a client-supplied `memberKey`.

This permits an unauthenticated caller to submit arbitrary member keys to membership mutations. If a caller knows another user's Firebase UID, the route does not itself prevent that UID from being used as the membership key. The list endpoint also accepts a caller-supplied `memberKey` to calculate per-institution `joined` state, enabling membership-state probing for a known key.

This is an identity-boundary and membership-integrity issue. It does not by itself grant access to the Firebase account, but it can allow membership impersonation, false membership counts, or removal of another key's membership.

## Evidence in source

### Optional Firebase resolver

`src/institutions-api.ts`:

- `resolveOptionalFirebaseUser(req)` returns `null` when the Authorization header is missing.
- It also catches token verification failures and returns `null`, rather than distinguishing an invalid bearer token from an anonymous guest.

### Join route

`POST /api/institutions/:idOrSlug/join`:

- Calls `resolveOptionalFirebaseUser(req)`.
- Selects `fbUser.uid || req.body?.memberKey`.
- The route is not mounted with `requireAuth`.
- When a valid Firebase user is present, it optionally updates the user's primary academic profile and student memory.
- Without a valid Firebase user, it still writes the supplied key into `institution_members`.

### Leave route

`DELETE /api/institutions/:idOrSlug/join`:

- Calls the same optional resolver.
- Selects `fbUser.uid || req.query.memberKey || req.body?.memberKey`.
- The route is not mounted with `requireAuth`.
- It deletes the matching membership row by institution ID and selected member key.

### Public institution detail leaks membership keys

`GET /api/institutions/:idOrSlug` is public and currently loads up to 100 full `institution_members` rows with `select().from(institutionMembers)`, then returns them as `members: sqlMembers`. This includes each row's `memberKey`. The client `universities.js` consumes `memberKey` as the member's profile ID, so the identifier is directly exposed to any visitor of the institution page.

The exposed keys can include both Firebase UIDs and guest peer identifiers. Combined with the unauthenticated join/leave routes trusting caller-supplied keys, this makes membership impersonation and deletion substantially easier than guessing a key: the keys are available from the public institution detail response itself.

### Directory joined-state query

`GET /api/institutions` reads `req.query.memberKey` and uses it to query `institution_members`, then returns a `joined` boolean per institution. This key is not derived from a verified Firebase identity in the route, allowing callers to probe institution membership for any known key.

### Current client behavior

`src/tabs/UniversitiesTab.tsx` uses the Firebase UID for signed-in users and a local-storage peer ID or `guest_scholar` fallback for guests. It sends the optional bearer token and also sends the member key in the body. The inspected clients currently generate more than one guest-key shape: `src/profile/profileService.ts` creates `peer_...`, `network.js` creates `scholar_...`, and `src/tabs/UniversitiesTab.tsx` falls back to the shared literal `guest_scholar` if it cannot read local storage. A future server allowlist must preserve or migrate existing `peer_` and `scholar_` values; the shared fallback should be replaced because different visitors can collide on the same membership key. This explains the intended guest compatibility, but the server does not enforce a guest-only identifier namespace.

The legacy `universities.js` client also calls the same join endpoint. Both clients must be considered before changing the contract.


## Additional frontend contract review (2026-12-16)

A deeper review of the current development branch found a second client-side membership mutation path:

- `src/profile/profileService.ts` calls `POST /api/institutions/:slug/join` from profile synchronization whenever `profile.institutionSlug` is present.
- That request sends `memberKey: profile.id` in the JSON body and does not attach a Firebase Authorization bearer token.
- Therefore, institution membership can be created or updated as a side effect of saving/synchronizing a profile, rather than only after an explicit user action in the institution UI.
- `src/tabs/UniversitiesTab.tsx` separately creates `actor.memberKey` from Firebase UID, `localStorage["7s_peer_id"]`, or the shared `guest_scholar` fallback; it sends this value in both the institution-list query and join/leave bodies.
- `network.js` uses the shared `7s_peer_id` for broader network identity. It must not be repurposed as proof of institution membership ownership.

This changes the remediation scope: server-side route hardening alone is insufficient. The profile-sync side effect must be removed, the UniversitiesTab list request must stop sending a client-selected key, and the explicit join/leave UI must use a verified Firebase identity or server-issued guest credential. The general profile's primary institution field should remain independent from institution membership.

The complete phased target design and acceptance gates are recorded in `V27_INSTITUTION_GUEST_SESSION_REMEDIATION_DESIGN_2026-12-16.md`.

## Risk and severity

- **Membership integrity:** a caller can create or remove a membership row for an arbitrary supplied key when no valid Firebase identity is established.
- **Identity confusion:** an invalid bearer token silently falls back to guest behavior, hiding authentication failures and allowing the request body/query to become the effective identity.
- **Membership privacy:** public institution detail responses disclose every returned member key, and the directory list can disclose whether any supplied key has joined particular institutions.
- **Membership integrity:** because the leaked key is also accepted by unauthenticated leave requests, another visitor can target and remove an exposed membership row.
- **Data quality:** unauthenticated callers can create many synthetic membership keys and inflate institution member counts.

The exact exploitability against a real user's membership depends on whether the attacker knows that user's UID and whether other product controls rely on this membership record. No live mutation or adversarial production test was performed.

## Recommended remediation (not executed)

1. Change token resolution to tri-state: no bearer token is a guest candidate; a valid bearer token is an authenticated user; an invalid/expired bearer token returns 401 and never downgrades to guest.
2. For authenticated requests, always use the verified Firebase UID and ignore caller-supplied `memberKey` for identity selection.
3. Preserve guest joining only through a server-issued, integrity-protected guest credential (for example, a signed short-lived token backed by a deployment secret or a persisted guest-session record). A client-generated `peer_` or `scholar_` prefix alone is not proof of ownership. Do not silently break existing guest memberships; design a one-time migration or require re-enrollment with a clear UI.
4. Remove `memberKey` from public institution detail responses. Return only a non-authoritative public member/profile reference and display fields. Update `universities.js` so it no longer depends on the secret/internal membership key for profile navigation or deduplication.
5. Stop using arbitrary `memberKey` query parameters for `joined` state. Derive the state from the verified UID or validated guest credential. Apply the same resolver to list, detail, join, and leave operations.
6. For guest leave operations, validate the same server-issued guest credential that created the membership. Authenticated leave operations must use the verified UID.
7. Add tests for missing token, invalid token, valid token with spoofed body/query key, guest token ownership, expired/forged guest token, public response omitting memberKey, leave spoofing, and joined-state enumeration.
8. Keep membership writes out of default CI. If a database integration test is enabled, require explicit opt-in and a disposable/staging-only database.

## CI observation

The completed no-deploy CI run `179` succeeded, and its log explicitly confirms that PostgreSQL membership write checks were skipped because PostgreSQL was not configured. Thus this CI run did not execute the test's institution join/delete writes. The test harness's conditional write path remains a separate safety concern and should be explicitly opt-in before any database credentials are added to CI.

## CI hardening applied after this review

The development branch now has two protective test/CI changes:

- Commit `0f925c1059e88d71d8bbafc347a1a8cb783ac074` makes the institution membership POST/DELETE check require `RUN_INSTITUTION_DB_WRITE_TESTS=true` and reports the result separately as `passed` or `skipped`. Its fixture uses the `peer_verify_...` guest namespace.
- Commit `cba95eb88746430759f492ec6632107333e3903d` removes PostgreSQL connection variables and credentials from the V27 build workflow, and explicitly sets the write-test opt-in to false. This also prevents the local API's cold-boot database sync from connecting to PostgreSQL in this CI workflow.

CI run `183` on commit `cba95eb88746430759f492ec6632107333e3903d` passed build, TypeScript, local API startup, and project verification tests. Its log confirms `institutionMembershipWriteChecks: "skipped"`. This hardens CI only; it does not remediate the institution membership endpoint identity boundary described above.

## Safety boundary

This report records a source-level finding only. No SQL, migrations, membership writes, RLS changes, or production settings were applied.
