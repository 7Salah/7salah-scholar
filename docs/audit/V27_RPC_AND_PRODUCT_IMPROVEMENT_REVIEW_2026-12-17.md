# V27 RPC and Product Improvement Review — 2026-12-17

Branch: `upgrade/v27-progressive-experience`  
Repository: `7Salah/7salah-scholar`

## Scope and evidence

Static review of the branch versions of `v19c-groups-mentors.sql`, `admin.sql`, `moderation.sql`, `notifs.sql`, `discover.sql`, `chat.sql`, `schema.sql`, `src/tabs/HomeTab.tsx`, and `src/tabs/UniversitiesTab.tsx`.

This is a repository-source review only. No live Supabase catalog/ACL inspection, SQL execution, browser test, staging test, or production change was performed. SQL-file ACL statements do not establish the effective deployed ACL because default privileges and later migrations may alter it.

## Findings requiring action

### 1. Legacy/new chat schema compatibility — high priority

The newer `chat.sql` defines `conversations.id`, `conversation_members.conversation_id`, and `messages.conversation_id`. The older group and moderation/notification functions still use the legacy `members.conv_id` and `messages.conv_id` model:

- `create_study_group` inserts into `members(conv_id,user_id,role)`.
- `can_send` and `start_dm` use `members` and `conversations`.
- `mark_read` and `unread_counts` use `members.last_read` and `messages.conv_id`.

The repository also contains application fallback paths for legacy membership. This may be intentional compatibility, but the two authorization/read-state models can drift unless synchronization or a deliberate dual-read/write contract exists. Do not remove the legacy table or rewrite these functions until deployed schema, triggers, RLS policies, storage policies, Realtime subscriptions, and every caller are mapped.

**Safe next step:** staging-only migration plan that defines one authoritative membership/read-state model, backfills and verifies parity, then migrates callers in a controlled sequence.

### 2. Admin and notification RPC ACLs are not explicitly restricted in their source files — high priority

The reviewed `admin.sql` creates SECURITY DEFINER functions `admin_reports()`, `admin_act(text,uuid)`, and `delete_my_account()` without explicit function-level REVOKE/GRANT statements in that file. Their bodies include checks for admin identity or the caller's own `auth.uid()`, which is useful, but effective EXECUTE privileges still need live catalog inspection.

The reviewed `notifs.sql` creates `mark_read(uuid)` and `unread_counts()` without explicit ACL statements. Their queries are scoped to `auth.uid()`, but the deployed EXECUTE grants should still be least-privilege.

**Safe next step:** inspect `pg_get_functiondef`, owner, `prosecdef`, `proconfig`, and effective `proacl` for exact signatures in staging/production read-only. Then prepare signature-specific ACL changes (not blanket revokes), validate application roles, and test anon denial plus authenticated expected behavior.

### 3. Moderation RPC ACLs and authorization behavior need deployed verification — high priority

`moderation.sql` defines SECURITY DEFINER `can_send(uuid)` and `start_dm(uuid)` without explicit REVOKE/GRANT statements in the file. `start_dm` checks authenticated caller, self-DM, and blocks in either direction. `can_send` checks membership and block state through the legacy `members` table. Effective ACLs and consistency with the newer `conversation_members` model remain unknown.

**Safe next step:** read-only deployed ACL/owner check; verify `can_send` cannot be used to infer other users' private relationship data, and test direct-message creation against both block directions, non-members, anonymous callers, and duplicate concurrent creation.

### 4. Group creation uses the legacy membership model — high priority

`create_study_group` verifies the caller and enforces a daily group cap through `members`, then inserts the creator into `members`. The newer chat schema uses `conversation_members`. If both models are not synchronized in the deployed database, a newly created group may not be visible/authorized consistently to the newer chat client.

The function also accepts title/subject/university/level values; database checks bound several fields, but a single canonical validation contract should be shared by client and server.

**Safe next step:** staging integration test from group creation through directory discovery, join, membership authorization, message read/send, leave, and unread counts before changing this function.

### 5. Mentor request RPCs — medium priority

The reviewed mentor functions use fixed return columns for `list_mentors` and `my_mentor_requests`, and explicitly restrict execution to authenticated for those two functions. `request_mentor` checks caller authentication, mentor eligibility/verification, relative academic level, and pending-request cap. `answer_mentor` verifies that the request belongs to the caller before changing status and calling `start_dm`.

Remaining checks:
- Confirm deployed ACLs and owners for every mentor function.
- Confirm `start_dm` uses the same authoritative membership model as the chat UI.
- Add/verify bounds and normalization for the search term `q`; parameterization prevents SQL injection, but wildcard-heavy terms can broaden searches.
- Test concurrent requests and duplicate handling, and ensure request status changes are atomic with conversation creation or safely recoverable.

### 6. Suggested researcher directory still returns a whole profile record — critical source-level risk already identified

`discover.sql` defines `suggested_users()` as `SETOF profiles` and selects `p.*` inside SECURITY DEFINER. This is not a fixed public-field contract. The deployed function ACL and actual profile columns must be checked; do not assume the source file proves public exposure. The replacement should return only the fields the discovery UI needs and derive the caller from `auth.uid()`.

See the dedicated remediation report: `V27_SUGGESTED_USERS_RPC_REMEDIATION_2026-12-17.md`.

## Product and quality improvements

These are proposed improvements, not claims of completed implementation:

1. **Home screen clarity:** the current home tab initializes overview, community, and rooms sections collapsed. Consider making the study overview visible by default, while retaining user-controlled collapse state. Keep the main research search prominent and ensure the first screen communicates the product's academic value immediately.
2. **Resilient loading:** preserve the existing SWR/cache fallback patterns, but ensure every major home panel and university directory exposes distinct loading, empty, stale-cache, and retry states. Avoid presenting stale cached data as live.
3. **Mobile usability:** verify the search field, filters, modal dialogs, chat composer, directory cards, and map controls at narrow Android widths; check keyboard overlap, touch target size, horizontal overflow, and long Arabic names.
4. **Internationalization:** test Arabic RTL, French, and English for truncation, mixed-direction email/URL text, dates, numbers, and error messages. Keep user-facing strings in the language dictionaries rather than hard-coded JSX.
5. **Academic trust:** distinguish verified sources from editorial descriptions and user-generated content. For university records, retain source URL, last-verified date, and confidence/provenance metadata internally; avoid calling the directory officially endorsed unless each claim is supported by an official source.
6. **Performance:** measure bundle size and route/tab load time before adding animation or heavy visual assets. Lazy-load secondary experiences and large media; use image dimensions and responsive formats to prevent layout shifts.
7. **Accessibility:** add keyboard focus visibility, semantic labels, sufficient contrast, reduced-motion support, and screen-reader names for icon-only controls.
8. **Release quality:** add browser smoke tests for sign-in/session expiry, home navigation, research search, university browse/search, chat send/read, group lifecycle, and role-protected institution actions. Include a staging database integration suite for every RPC touched.

## Release gate

Do not merge or publish based on this static review alone. Required before release:
- deployed function definitions, owners, SECURITY DEFINER settings, search_path, and effective ACLs captured read-only;
- legacy/new chat model compatibility proven or migrated in staging;
- critical RPC tests passing under anon/authenticated roles;
- browser/mobile smoke tests passing;
- CI green on the exact final code commit;
- remaining limitations documented for the competition demo.

No SQL was executed, no database was modified, and no application code was changed during this review.
