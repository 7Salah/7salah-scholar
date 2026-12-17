# V27 Profile Consumer Inventory — 2026-12-17

Branch: `upgrade/v27-progressive-experience`
Status: targeted source review; no code or database changes.

## Scope

Reviewed the development-branch versions of:
`discover.js`, `rank.js`, `social.js`, `universities.js`, `x.js`, `calls.js`, `platform.js`, `welcome.js`, and `src/lib/supabaseChat.ts`.

This is a targeted inventory of the identified profile consumers, not a proof that every dynamic query or external API has been found.

## Direct profile reads and writes

| Module | Access pattern | Assessment / follow-up |
|---|---|---|
| `discover.js` | Explicit public researcher search projection; calls `suggested_users()` RPC | Direct query is narrow. RPC remains a priority review because the prior audit found `suggested_users()` returning `SETOF profiles` / `SELECT p.*`. |
| `rank.js` | Explicit owner projection for self; owner updates `hide_rank`; calls leaderboard/admin RPCs | Direct reads are narrowed. Review RPC owners, grants, return columns, and admin authorization separately. |
| `social.js` | Explicit owner projection; explicit social-card projection; comment relation selects username/name | Direct projections are explicit. Owner projection includes operational fields needed by existing client logic; do not broaden it or treat it as a public projection. |
| `universities.js` | Institution member listing selects `id,username,name,field,university,academic_level,verified`; owner profile update; join/leave RPCs | Listing projection is explicit but needs confirmation that every field is approved for public institutional member cards. Membership RPCs require independent auth/ownership review. |
| `x.js` | Explicit user/author projections; comment relation selects limited profile fields | Direct projections are narrow. Confirm nested relationship queries remain covered by the intended public profile policy/view after migration. |
| `calls.js` | Reads `name,username` for call participant | Narrow public identity projection; confirm participant identity visibility is intended. |
| `platform.js` | Username-to-ID lookup; calls `follow_list(uid,kind,lim,skip)` and `profile_counts(uid)` | Direct lookup is narrow. Both RPCs accept a target UID and need function-definition, return-shape, ownership, ACL, and privacy review. Do not infer safety from the client call. |
| `welcome.js` | Owner-only university update; calls institution list/join/create RPCs | Direct write is scoped to current client user ID, but DB RLS/grants remain authoritative. Institution RPCs need separate role/ownership checks. |
| `src/lib/supabaseChat.ts` | Explicit directory projection; self-profile read; nested conversation peer hydration includes `welcome_message,quick_replies` | The nested settings read must be replaced with the conversation-scoped RPC design. Self-profile should use a separate owner projection. |

## RPCs requiring source-definition review

The following RPCs are called by the reviewed modules and can return profile-derived information or mutate institutional/account state:
- `suggested_users()`
- `follow_list(uid, kind, lim, skip)`
- `profile_counts(uid)`
- `leaderboard(grp)`
- `admin_level_requests()`
- `admin_level(req, approve)`
- `join_institution(iid)`
- `leave_institution(iid)`
- `create_institution(...)`
- `join_group(cid)`

The prior database audit specifically identified `suggested_users()` as a SECURITY DEFINER function returning `SETOF profiles` via `SELECT p.*`, with broad EXECUTE grants. This remains a high-priority exposure until its deployed definition and effective ACL are confirmed and replaced with a fixed public return shape.

The definitions and effective deployed grants for `follow_list` and `profile_counts` were not established in this source pass. Their caller-supplied target UID is not itself proof of a vulnerability, but each function must enforce its intended visibility and avoid returning private profile columns or counts.

## Existing progress on wildcard reads

On the development branch at the time of review:
- `discover.js` no longer uses `profiles.select("*")` for researcher search.
- `rank.js` uses explicit self-profile projections.
- `social.js` uses explicit projections for self and social cards.
- Chat still includes institution settings in nested profile hydration; this is tracked in the RPC design document.

No claim is made that every wildcard query across every table or every indirect RPC has been eliminated.

## Recommended order

1. Implement and stage-test the conversation-scoped institution settings RPC.
2. Separate chat owner profile reads from peer/public directory hydration.
3. Review and replace `suggested_users()` with a fixed public return shape; inspect function owner and effective EXECUTE ACL.
4. Inspect `follow_list` and `profile_counts` definitions and authorization behavior.
5. Verify university member-card fields and all institution/group mutation RPCs.
6. Complete a repository-wide profile consumer and RPC inventory before any broad SELECT grant or RLS policy migration.

## Non-actions

- No code changes.
- No SQL or database changes.
- No staging or production project was started.
- No merge or deployment.
