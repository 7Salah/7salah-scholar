# V27 Institution Guest Identity Remediation Design

Date: 2026-12-16
Status: DESIGN ONLY — NO RUNTIME CHANGES, NO DATABASE MIGRATION, DO NOT APPLY TO PRODUCTION.

## Scope

This design addresses the institution membership identity boundary in `src/institutions-api.ts` while preserving anonymous browsing and the ability to join/leave institutions as a guest. It does not change academic group membership, Firebase authentication, Supabase authentication, or production database state.

## Confirmed current behavior

- `GET /api/institutions/:idOrSlug` selects complete rows from `institution_members` and returns them as `members`. The response therefore includes the internal `memberKey`.
- The same route accepts `req.query.memberKey` and calculates the caller's `joined` state by comparing that client-supplied value with stored rows.
- `POST /api/institutions/:idOrSlug/join` uses a verified Firebase UID when present, but otherwise trusts `req.body.memberKey`.
- `DELETE /api/institutions/:idOrSlug/join` uses a verified Firebase UID when present, but otherwise trusts `req.query.memberKey` or `req.body.memberKey`.
- The database uniqueness constraint is `(institution_id, member_key)`; `member_key` is currently doing double duty as both the internal owner key and the client-provided identity.
- The browser currently creates local guest identifiers (for example, `peer_...` and `scholar_...`). A prefix is not proof of ownership and must never be treated as authentication.

## Security invariants

1. A client must never choose or assert the internal `memberKey` used to authorize join-state lookup, update, or deletion.
2. A guest must be able to browse institutions without creating an account or a guest session.
3. A guest who chooses to join must receive an unguessable server-issued credential; possession of a local ID or a prefix alone is insufficient.
4. Public institution responses must expose only an explicit allowlist of member display fields. They must not include `memberKey`, Firebase UID, session token, or other internal identifiers.
5. Firebase-authenticated requests continue to derive identity exclusively from a verified Firebase ID token. Request-body identity fields are ignored.
6. Existing institution member rows must not be deleted, rewritten, or silently claimed during rollout.
7. Failure to validate a guest credential must fail closed for membership-specific operations, while public browsing remains available.

## Recommended target design

### A. Separate public member projection from internal ownership

Replace the full-row member query with an explicit projection containing only fields required by the public institution page, such as:

- display name
- public handle
- academic level (if product policy confirms it is public)
- faculty (if product policy confirms it is public)
- public role label (if needed)
- joined date only if needed by the UI

Do not return the database row ID or `memberKey` unless a documented public use case requires a non-sensitive public identifier. If the UI needs stable identity for rendering, introduce a separate random public member ID that is not accepted by any authorization endpoint.

### B. Introduce server-issued guest sessions

Preferred implementation for a guest who elects to join:

- Generate a cryptographically random, high-entropy bearer token on the server.
- Store only a cryptographic hash of the token in a dedicated guest-session table; never store or log the raw token.
- Associate the session row with a server-generated opaque guest principal ID and creation/expiry/revocation metadata.
- Return the raw token only once to the requesting browser and persist it client-side for continuity across reloads. Send it only in an Authorization bearer header over HTTPS.
- Resolve the token server-side to the opaque guest principal. The client never submits the principal ID or internal `memberKey`.
- Enforce expiry, revocation, reasonable per-session rate limits, and idempotent join/leave behavior.
- Use a dedicated table and migration with least-privilege access. Do not reuse Firebase UIDs, Supabase auth IDs, `peer_...`, `scholar_...`, or the fallback `guest_scholar` as proof.

This design needs a migration and explicit retention/expiry policy. It must be implemented only after confirming how the deployed API origin and GitHub Pages frontend handle CORS and Authorization headers. Do not silently switch to cookies without a same-site/cross-origin review.

### C. Resolve caller identity in one server-side helper

Create a single resolver with an explicit result type, conceptually:

- verified Firebase principal, when a valid Firebase ID token is present;
- verified guest-session principal, when a valid server-issued guest token is present;
- anonymous/no principal otherwise.

The resolver must not fall back to any request-body, query-string, or local-storage identifier. Firebase identity takes precedence when a valid Firebase token is supplied. A malformed or expired credential must not be reinterpreted as a different caller identity.

### D. Change route contracts

- Public institution detail: no `memberKey` query parameter. Return only allowlisted member display fields. The caller's `joined` flag is calculated only from a verified Firebase principal or guest-session principal.
- Join: accept profile/display metadata only. Ignore/reject `memberKey`. Derive internal member ownership from the resolved principal. If there is no principal, return a clear guest-session-required response that the client can handle by requesting a guest session.
- Leave: derive ownership only from the resolved principal. Never accept an identity from query or body.
- Public institution list: remove client-controlled `memberKey` lookup. If the UI needs `joined`, derive it from the validated principal; otherwise omit it for anonymous browsing.
- Apply request size limits, input validation, rate limits, and idempotent conflict handling to session issuance and membership mutations.

## Legacy data and compatibility

- Do not auto-bind old `peer_...`, `scholar_...`, or `guest_scholar` rows to newly issued sessions. That would preserve the current impersonation flaw.
- Keep existing rows intact during rollout. Public member cards may remain visible through the safe projection, but legacy rows without a verifiable owner credential must not authorize leave, edit, or other owner-only actions.
- A legacy guest who wants account/session continuity may need an explicit, independently verified recovery or re-join flow. Do not infer ownership from browser storage, display name, handle, or a client-provided key.
- Do not alter academic group IDs, legacy group member records, or membership-link approval behavior as part of this institution-only remediation.


## Frontend compatibility findings

The current client contract has additional dependencies that must be included in the cutover:

- `src/tabs/UniversitiesTab.tsx` builds `actor.memberKey` from the Firebase UID, `localStorage["7s_peer_id"]`, or the shared fallback `guest_scholar`. It sends that value in the institution list query and in join/leave request bodies.
- `src/profile/profileService.ts` has a second institution join path inside profile synchronization. When `profile.institutionSlug` is present, it sends a POST to the join endpoint with `memberKey: profile.id`, but without adding the Firebase bearer token. This means profile synchronization can create or update institution membership as a side effect, including for guests.
- `network.js` uses the shared `7s_peer_id` for broader academic-network identity. Do not replace or repurpose that global ID as part of this institution-specific security fix.

Required client changes:

1. Remove `memberKey` from the UniversitiesTab list query. Anonymous browsing should not require any identity parameter.
2. Replace the UniversitiesTab join/leave request body identity with the server-issued guest token in the Authorization header, or the verified Firebase token. Keep display metadata as non-authoritative fields only.
3. Remove the implicit institution join POST from profile synchronization. Saving a profile's primary university/institution must not silently create a membership. Membership must be an explicit action from the institution UI.
4. Keep the global `7s_peer_id` behavior unchanged for unrelated network/group compatibility until those systems have their own separately reviewed identity migration.
5. Add client regression tests proving profile sync does not call the join endpoint and that institution list requests work with no identity query parameter.

This is an important compatibility gate: implementing only the server route changes would break the current guest join flow and could leave a hidden profile-sync path still sending untrusted member IDs.



## Legacy institution UI and public member-card compatibility review

The current active application entry point is `src/main.tsx`, which mounts `ResearchApp`; the root `index.html` currently loads that Vite module and does not include `universities.js` or `welcome.js` as script tags. The active institution directory UI is the React `src/tabs/UniversitiesTab.tsx`.

However, the repository still contains legacy institution UI code:

- `universities.js` sends `memberKey` in list/detail requests and in join/leave bodies, and can call Supabase `join_institution` / `leave_institution` RPCs in addition to the Express API.
- Its institution profile view consumes `members[].memberKey` as the scholar profile ID and passes that ID to `openProf()`. Removing `memberKey` from the detail response without replacing this profile-navigation contract would break that legacy view.
- `welcome.js` also calls the Supabase `join_institution` RPC directly.
- The current React `UniversitiesTab` consumes the institution list and join/leave endpoints, but its present code does not consume the detail endpoint's `members[]` projection. Its membership action still sends `memberKey` in the body and its list request still sends `memberKey` in the query.

Compatibility decision before implementation:

1. Treat `src/tabs/UniversitiesTab.tsx` as the active UI contract for the current app shell.
2. Confirm through a repository-wide reference scan and deployed HTML/assets that the legacy scripts are not dynamically loaded or served as an independently supported client before sunsetting their API contract.
3. If legacy UI must remain supported, introduce a separate non-authoritative public profile reference for member-card navigation (or resolve a public profile by a safe handle); never expose or reuse the internal membership ownership key as a public profile ID.
4. Review and explicitly retire or migrate the legacy Supabase RPC path separately. Do not assume the Express institution-members table and Supabase institution-membership functions are the same data store or transaction boundary.
5. Add regression tests for both the active React contract and any legacy client that remains supported. A server-only removal of `memberKey` would otherwise break the legacy scholar-card navigation even while improving confidentiality.

## API origin, CORS, and browser transport review (2026-12-16)

Reviewed current branch source in `server.ts`, `src/lib/swrFetch.ts`, `src/lib/firebase.ts`, and `src/tabs/UniversitiesTab.tsx`.

### Confirmed compatible transport behavior

- Static frontend API origin is configured through `VITE_API_BASE`; `resolveApiUrl()` prefixes relative `/api/...` requests with this base.
- `fetchWithTimeout()` preserves the supplied `RequestInit` headers while resolving the API URL. It does not force cookie credentials.
- The API CORS allowlist always includes `https://7salah.github.io` and can include additional exact origins through `CORS_ORIGINS`.
- The API currently allows the `Authorization` request header and handles preflight `OPTIONS` requests before body parsing.
- Therefore a server-issued guest bearer credential can use the existing cross-origin Authorization-header transport from the GitHub Pages frontend; it does not require enabling cross-origin cookies or `Access-Control-Allow-Credentials`.
- Keep credentialed cross-origin cookies disabled unless a separate same-site/domain and browser privacy review proves they are needed. Do not use wildcard origins with credentials.

### Authentication downgrade issue

`resolveOptionalFirebaseUser()` currently returns `null` both when there is no bearer token and when a supplied Firebase token fails verification. Join and leave then fall back to client-supplied `memberKey`. This makes invalid credentials indistinguishable from an anonymous guest.

The target resolver must distinguish at least:

- no Authorization credential: anonymous browsing; membership mutation requires a guest session;
- valid Firebase bearer token: authenticated principal from verified UID;
- valid guest credential (separate, explicitly typed scheme or dedicated header): guest principal from server-side verification;
- malformed, expired, revoked, or invalid supplied credential: fail closed with 401; never downgrade to guest or accept a body/query identity.

If both Firebase and guest credentials are supplied, define and test deterministic precedence; safest initial contract is to reject ambiguous dual credentials rather than silently choose one.

### Guest token storage trade-off

Because the frontend is GitHub Pages and the API may be hosted on another origin, cross-origin HttpOnly cookies are not the default design. A guest bearer token stored in browser storage is exposed to same-origin script execution and therefore increases the impact of any XSS.

Before implementation, choose and document one of these explicit policies:

1. **Tab-scoped guest session:** keep the guest token in `sessionStorage`; it survives reloads in the same tab but not a new browser session/tab.
2. **Persistent guest session:** keep a narrowly scoped, short-lived, revocable guest token in `localStorage`; accept the XSS exposure, add strict CSP and dependency/script review, avoid logging or analytics capture, rotate/revoke tokens, and require a new session after expiry.
3. **Cookie-based session:** only if frontend/API hosting can be placed on a compatible same-site domain and the deployment can safely set Secure, HttpOnly, SameSite cookies with strict origin/CSRF protections. This requires a separate deployment and browser-compatibility review.

Do not treat encryption of a token in localStorage with a key available to the same JavaScript as meaningful protection.

### Deployment configuration gates

- Confirm the deployed `VITE_API_BASE` value and actual API origin from the deployment configuration before enabling guest sessions; repository `.env.example` is illustrative and does not prove live values.
- Confirm every legitimate frontend origin is explicitly present in `CORS_ORIGINS`; do not broaden the allowlist to arbitrary origins.
- Verify preflight for the chosen guest credential header from the production frontend origin in staging.
- Confirm the API deployment has a stable high-entropy signing secret or a durable guest-session store, plus rotation/backup procedures. Do not add such secrets to the Vite frontend environment.
- Ensure logs, error reports, analytics, and request tracing redact Authorization values.


## Abuse-control and token-generation feasibility review

- `src/institutions-api.ts` already imports Node's `crypto` module, so cryptographically secure random token generation and cryptographic hashing can be implemented without adding a package.
- `server.ts` sets Express `trust proxy` to `1`; any IP-based throttling must be validated against the actual hosting proxy topology before relying on `req.ip`.
- The inspected server currently has a process-local throttle for direct-call invitations, explicitly documented as not distributed across multiple production replicas. This is not sufficient protection for guest-session issuance or institution membership mutations if the API can run on multiple instances or restart frequently.
- The guest-session design must therefore use an atomic, shared rate-limit mechanism appropriate to the deployed architecture (for example, database-backed counters with bounded retention or a supported shared rate-limit service). Do not copy the process-local Map pattern and call it production protection.
- Rate limits should separately cover session issuance by source IP, per-session join/leave mutations, and repeated failed credential validation. Use idempotency/unique constraints to prevent duplicate membership rows. Avoid rate-limiting public GET browsing so guests can still explore institutions.
- Token hashes should be compared/queried without exposing raw tokens. Use a keyed hash/HMAC only if a separate server secret is managed and rotated correctly; otherwise a cryptographically random high-entropy token with a one-way hash at rest is an appropriate baseline. Never reuse Firebase secrets or expose a signing key through `VITE_*` variables.

## Additional acceptance tests for transport and credential parsing

- GitHub Pages origin can preflight the exact guest-session and membership methods/headers; an unlisted origin is denied.
- Guest credential is sent only in the intended Authorization scheme/header and is never placed in URL query strings or JSON bodies.
- Firebase bearer token and guest credential cannot be confused or silently downgraded.
- Invalid/expired Firebase token returns 401 rather than being treated as an anonymous guest.
- Invalid/expired/revoked guest credential returns 401 and cannot fall back to a client-selected member key.
- No CORS credential mode or wildcard-origin policy is introduced as a shortcut.
- Browser reload behavior matches the explicitly chosen sessionStorage/localStorage/cookie policy.
- Authorization headers are redacted from application logs and telemetry.

## Rollout sequence and gates

1. Inventory every frontend call site for institution list/detail/join/leave and document current request/response contracts.
2. Add unit tests for token generation, hashing, expiry, revocation, malformed credentials, and principal resolution.
3. Add an isolated guest-session schema migration and staging-only migration test. Do not execute it against production.
4. Add server-issued guest-session endpoint and resolver behind a feature flag; browsing remains open.
5. Update client calls to request a guest session only when the guest chooses to join, and send the token in Authorization headers.
6. Change member projections and route contracts; add regression tests proving no response includes internal keys and client-supplied keys cannot affect membership.
7. Run staging integration tests for guest join/reload/leave, Firebase join/leave, expired/revoked sessions, forged IDs, duplicate joins, rate limits, CORS, and public browsing.
8. Verify old membership rows remain unchanged and that old clients fail safely rather than being granted another member's identity.
9. Only after all gates pass, prepare a separate reviewed deployment plan. No production migration or deployment is authorized by this design.

## Required acceptance tests

- Anonymous institution browsing works without a guest token.
- Guest can obtain a session and join; reload preserves the same guest membership.
- Guest can leave only the membership associated with that token.
- Changing `memberKey` in query/body has no effect and cannot access another membership.
- Firebase-authenticated user can join/leave only using their verified UID.
- Public member responses contain no `memberKey`, Firebase UID, token hash, or raw token.
- Expired, revoked, malformed, or missing guest tokens cannot perform membership mutations.
- Duplicate join is idempotent and member counts remain correct.
- Existing rows are preserved; no legacy row is silently claimed.
- Public institution browsing continues when the guest-session service is unavailable.

## Explicit non-goals

- No changes to production RLS, grants, default privileges, Supabase Auth, Firebase Console, or live database.
- No changes to academic group membership, group ID migration, chat identity, or account sign-out.
- No deployment, merge to `main`, or CI-triggering code commit as part of this design document.
