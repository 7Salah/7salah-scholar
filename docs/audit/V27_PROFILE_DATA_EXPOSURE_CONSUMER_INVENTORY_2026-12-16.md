# V27 Profile Data Exposure & Consumer Inventory

Date: 2026-12-16
Branch: `upgrade/v27-progressive-experience`
Baseline audit commit: `14b732dfefe01c26d3d64e78366ee016fc6b5448`
Latest reviewed remediation commit: `039fc9a073f8f76c3f694cdb81a3480325b8a721`

Status: source audit plus development-branch remediation. No Supabase policies, grants, migrations, or production data were changed.

## Executive finding

The live database review identified broad public SELECT access on `public.profiles`, while the V27 source still contains multiple direct profile-table consumers. This source review confirms that the exposure is not merely theoretical: the SECURITY DEFINER `suggested_users()` RPC still returns complete profile rows, and direct public table SELECT remains enabled. The regular researcher search and chat directory have since been narrowed in source, but source projections do not replace database column-level access control.

Do not narrow the SELECT policy or revoke grants until these consumers are migrated to a documented public projection and tested. Conversely, do not preserve unrestricted row reads merely to avoid breaking these consumers.

## Confirmed source consumers

### Broad row reads

- `discover.js` — `searchView()` previously queried `profiles.select("*")` for researcher search. This has now been narrowed to `id,username,name,field,university,avatar_url,verified,researcher_uid`; a regression assertion prevents `select("*")` from returning to this public search path.
- `social.js` — `setUser()` reads `profiles.select("*")` for the currently authenticated user. This is a self-profile read, but it unnecessarily couples the client to every column in the table.
- `rank.js` — `rankView()` and the post-verification refresh read `profiles.select("*")` for the current user. The rank privacy toggle separately updates `hide_rank`.
- The remaining `select("*")` reads in `social.js` and `rank.js` are owner/self-profile reads. They should still be narrowed for maintainability, but are distinct from public directory reads.

### Explicit but over-broad projections

- `src/lib/supabaseChat.ts` defines `PROFILE_SELECT_COLS` as:
  `id,username,name,field,university,avatar_url,verified,account_type,institution_category,institution_verified,welcome_message,quick_replies,is_professor`.
- `fetchChatDirectory()` previously used that projection to fetch up to 80 profiles, including `welcome_message` and `quick_replies` for every directory entry.
- This has been narrowed on the development branch: `PROFILE_DIRECTORY_COLS` now omits both fields, and `fetchChatDirectory()` uses that projection. A regression assertion verifies the directory projection excludes them.
- Conversation member hydration still uses `PROFILE_SELECT_COLS`, which includes the institution settings for participants in conversations. This must be preserved only for authorized conversation members when the underlying public profile policy is replaced.
- `fetchMyChatProfile()` uses the full projection for the signed-in user's own profile, with a fallback projection for older schemas.

### Narrower consumers already present

- `universities.js` queries `id,username,name,field,university,academic_level,verified` for institution members.
- `x.js` uses targeted projections for profile lookups and social-card hydration.
- `calls.js` reads only `name,username` for incoming call display.
- `platform.js` uses `id` for username resolution and a narrow joined projection for notification actors.
- `welcome.js` updates only the signed-in user's university.
- The newer `src/profile/profileService.ts` builds its profile from authenticated Express endpoints rather than directly querying Supabase `profiles` in the inspected paths.

## Public directory API observation

The Express `GET /api/directory` route returns an explicit public field projection. It includes public identity/discovery fields and total XP. Previously, the integrity snapshot also contributed `dailyXp` and `dailyLimit`, although the V27 `FollowPerson` consumer only needs total `xp`.

The public `GET /api/directory/:idOrHandle` route previously returned `dailyXp` and `dailyLimit` without checking the viewer. This has now been corrected on the development branch: the public projection omits both fields, and the route adds them only when `resolveOptionalAuth(req)` verifies a Firebase user whose UID matches the profile owner. `fetchVisitorProfileBundle()` now sends the current Firebase ID token when available; the server still releases daily progress only for the matching owner.

## Development-branch remediation applied

The following source changes have been made on `upgrade/v27-progressive-experience`:

- `server.ts`: remove `dailyXp` and `dailyLimit` from public `GET /api/directory` rows and `GET /api/community/influencers` results.
- `server.ts`: make `GET /api/directory/:idOrHandle` return daily progress only when a verified Firebase token belongs to the requested profile owner.
- `src/profile/profileService.ts`: send the current Firebase token when loading a profile; server-side UID comparison controls whether private daily progress is returned.
- `scripts/verify-security-guards.mjs`: add static regression assertions for public directory, public influencer, and owner-only profile progress behavior.

These changes address only the public daily-progress fields. They do **not** resolve the broader Supabase `profiles` table column exposure or the wide `select("*")` consumers listed above. They require CI verification and browser-level testing before being considered complete.

## Researcher search projection applied

The public researcher search in `discover.js` now selects only `id,username,name,field,university,avatar_url,verified,researcher_uid`. This avoids loading operational profile columns into the search client. It does not prevent a caller from querying the underlying `profiles` table directly while the public SELECT policies remain in place.

CI run `198` passed the explicit-projection regression assertion, build, TypeScript, local API checks, and security route guards. Its institution membership database-write check remained skipped by design.

## SECURITY DEFINER helper exposure

The source review also confirms two helper functions requiring least-privilege treatment:

- `public.suggested_users()` in `discover.sql` is `SECURITY DEFINER` and returns `SETOF profiles` via `SELECT p.*`. It is consumed by `discover.js` for suggestion cards, which need only a small public projection (ID, username, name, field, university, avatar, and verification). Returning the whole row bypasses the intended column boundary.
- `public.x_blocked(uuid,uuid)` in `v20-interactive.sql` is `SECURITY DEFINER` and accepts arbitrary user IDs. It is used internally by SECURITY DEFINER triggers `posts_x_before()` and `comments_parent_guard()` for repost/quote/comment validation. Direct public execution is not needed for the trigger paths and can expose whether arbitrary users have blocked each other.

A draft-only SQL remediation is now present at `docs/audit/DRAFT_V27_PROFILE_HELPER_PRIVILEGE_REMEDIATION.sql`. It replaces `suggested_users()` with an explicit eight-column projection and revokes direct execution of `x_blocked` from PUBLIC/anon/authenticated while preserving owner-level trigger calls. **It has not been applied or tested against staging or production.** Function ownership, dependent objects, grants, PostgREST behavior, and trigger paths must be verified on an isolated restored database first.

## Schema and privacy context

- The checked-in `schema.sql` creates a `profiles` SELECT policy with `USING (true)`.
- The live catalog review separately found overlapping public SELECT policies on `profiles`, and the table contains both public-facing identity fields and operational/account fields.
- RLS is row-level, not column-level. A broad SELECT policy does not become column-safe merely because the UI only displays a few properties.
- Existing source consumers are not yet compatible with a blanket policy replacement.

## Additional public integrity fields

The public `GET /api/community/influencers` route also previously returned `dailyXp` and `dailyLimit` in each influencer record. The inspected `CommunityTab.tsx` type declared `dailyXp`, but the client did not read either field for rendering. Both values have now been removed from the public influencer response.

## CI coverage and reporting limitation

The inspected `package.json` defines `npm test` as two scripts:

- `scripts/verify-universities.mjs`: local API checks for the 117-institution dataset, search, media, geo endpoints, profile endpoints, and admin 401 behavior. Its institution membership POST/DELETE check is conditional on `DATABASE_URL` or `SQL_HOST`.
- `scripts/verify-security-guards.mjs`: source-pattern assertions for selected Express routes, group membership guards, media upload controls, and WebSocket authentication.

The completed no-deploy CI run `179` passed build, TypeScript, local API verification, and these project checks. Its job log explicitly says: `Skipped institution membership write checks: PostgreSQL is not configured.` The same log then reported `profileAndMembershipPassed: true`, even though the database membership write portion was skipped. This was a misleading summary flag at the time of that run.

Subsequent test/CI hardening corrected this: commit `0f925c1059e88d71d8bbafc347a1a8cb783ac074` now reports `profileEndpointsPassed` separately from `institutionMembershipWriteChecks` (`passed` or `skipped`), and commit `cba95eb88746430759f492ec6632107333e3903d` removes PostgreSQL connection variables from the V27 build workflow and disables database write checks by default. CI run `183` passed on the isolated workflow, and CI run `185` passed with the corrected guest fixture; its log confirms `institutionMembershipWriteChecks: "skipped"`. The profile-table data-exposure issue itself remains unresolved and is not covered by these checks.

CI run `192` passed the owner-only daily-progress regression checks, and CI run `196` passed the chat-directory projection regression checks, along with build, TypeScript, local API, and project verification. Both runs kept institution database writes skipped by default. These checks do not establish that profile-table RLS prevents direct public reads of operational columns, nor do they provide browser-level regression coverage for profile/chat flows. A passing CI result must not be treated as proof that the Supabase profile data-exposure issue is resolved.

## Recommended remediation sequence (not executed)

1. Define a reviewed public profile projection/view/RPC. Include only fields needed by public search, profile cards, institution member lists, notifications, and calls.
2. Separate private/self profile reads from public directory reads. Use owner-scoped access for operational fields such as `hide_rank`, `is_admin`, invitation metadata, verification workflow state, and other account-control fields.
3. Complete the chat projection split:
   - general directory: the development branch now omits `welcome_message` and `quick_replies`;
   - conversation peer details: keep only fields needed for an authorized conversation;
   - institution welcome message and quick replies: fetch only for an authorized institution conversation or a separately permissioned institution profile.
   - Replace direct public table access with a reviewed public view/RPC before tightening RLS.
4. Replace `select("*")` in `discover.js`, `social.js`, and `rank.js` with explicit projections or the approved view/RPC.
5. Review `dailyXp` and `dailyLimit` in the public Express directory response.
6. Add regression tests for public search, own profile editing, ranking/privacy toggle, chat directory, institution welcome/quick replies, notifications, calls, and university member lists.
7. Only after consumer migration and tests, replace broad profile SELECT policies and explicitly grant the minimum required access. Preserve unrelated authenticated/service-role access.

## Safety boundary

This document is an audit artifact only. No SQL was executed. No grants, RLS policies, triggers, or production settings were changed. Do not apply a blanket revoke or policy replacement from this review alone.
