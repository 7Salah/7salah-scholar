# V27 RPC and authorization follow-up audit — 2026-12-17

Branch: `upgrade/v27-progressive-experience`
Scope: source review of `v19c-groups-mentors.sql`, `admin.sql`, `moderation.sql`, `notifs.sql`, `discover.sql`, `platform.js`, and `v19-trust.sql`.
Status: documentation-only audit. No SQL executed; no live database changes; no application code changed; no browser or staging integration tests performed.

## Executive summary

This pass found several source-level risks and verification gaps. They are not proof of a live exploit: deployed function definitions, owners, ACLs, default privileges, table grants, triggers, and schema versions must be inspected in the actual Supabase project before remediation.

## Findings

### 1. SECURITY DEFINER functions with no explicit ACL statements in the reviewed SQL files
The following definitions are SECURITY DEFINER and have no adjacent explicit REVOKE/GRANT in the reviewed source:
- `admin_reports()`, `admin_act(text, uuid)`, `delete_my_account()` in `admin.sql`.
- `can_send(uuid)`, `start_dm(uuid)` in `moderation.sql`.
- `mark_read(uuid)`, `unread_counts()` in `notifs.sql`.

Some functions check `auth.uid()` or scope their SQL to the caller. That is not a substitute for a least-privilege EXECUTE ACL. PostgreSQL commonly grants EXECUTE to PUBLIC by default for newly created functions, but deployed ACLs can differ because of explicit grants or default privileges. Inspect deployed `pg_proc` definitions, owners, `prosecdef`, `proconfig`, and effective ACLs. Verify anonymous denial and authenticated behavior in staging before changing grants.

### 2. Legacy conversation membership is still embedded in core RPC paths
The reviewed functions use `members(conv_id,user_id)` and `messages.conv_id`:
- `create_study_group` inserts the creator into `members`.
- `can_send` checks `is_member(cid)` and legacy `members`.
- `start_dm` looks up and creates DMs through `members`.
- `mark_read` and `unread_counts` operate on `members` and legacy message columns.

Other application/schema paths use `conversation_members(conversation_id)` and `messages.conversation_id`. The repository has compatibility fallbacks, but no source-level guarantee of ongoing synchronization was established in this pass. Before migration or deletion of legacy structures, test group creation, discovery, joining, membership authorization, message send/reply, unread counts, leaving, and storage/call authorization across both models.

### 3. `suggested_users()` exposes an unstable and overly broad return shape
The function is SECURITY DEFINER and returns `SETOF profiles` using `SELECT p.*`. Its consumer is the public researcher discovery UI, which needs only a small public-card projection. This risks returning profile columns that are not intended for discovery. The source file has no explicit EXECUTE ACL statements. Replace through a versioned/staged RPC returning a fixed allowlisted table shape; derive the caller from `auth.uid()`; preserve follow/block filters; coordinate client rollout. Do not use a simple CREATE OR REPLACE if changing the function return type is incompatible.

### 4. Administrative RPCs require live ACL and authorization verification
`admin_reports` and `admin_act` check whether the caller's profile has `is_admin`. `delete_my_account` checks `auth.uid()` and deletes only the caller's auth user. These checks are useful, but the functions are SECURITY DEFINER and the source omits explicit ACL statements. Verify exact deployed ownership, ACL, search_path, grants, and behavior for anon, ordinary authenticated users, admins, and deleted/disabled accounts. Confirm that destructive action IDs are validated against the intended object and that audit trails/retention requirements are met.

### 5. Mentor workflow: mostly scoped, but concurrency and cross-model behavior need tests
- `list_mentors` returns a fixed, limited set of fields and explicitly revokes PUBLIC then grants authenticated.
- `my_mentor_requests` scopes requests to `mentor=auth.uid()` and returns a fixed set; it also explicitly revokes PUBLIC and grants authenticated.
- `request_mentor` derives the mentee from `auth.uid()`, verifies mentor eligibility/level, and limits pending requests. However, the pending-count limit is a read-then-insert sequence and may be raced by concurrent requests. Consider transaction-safe serialization or a database-enforced design after load/concurrency tests.
- `answer_mentor` scopes the request to the current mentor and pending status, then opens a DM via `start_dm`; test rollback/atomicity and ensure the DM is visible/authorized in the active membership model.
- `set_mentor` and `request_mentor` select whole profile rows internally; this is not by itself an output leak, but should be reviewed for null/missing profile handling and strict caller scoping.

### 6. Notification RPCs are caller-scoped in SQL but lack explicit source ACLs
`mark_read` updates only rows where `user_id=auth.uid()`; `unread_counts` filters membership rows by `user_id=auth.uid()`. This limits row targeting in the function body, but the SECURITY DEFINER functions still need explicit deployed EXECUTE ACL verification and tests for anon/ordinary users.

### 7. Missing function definitions prevent a complete caller-to-RPC audit
`platform.js` calls `follow_list(uid,kind,lim,skip)` and `profile_counts(uid)`, but their definitions were not present in the SQL files inspected in this pass. Do not infer their safety or vulnerability from call sites. Locate the deployed definitions and inspect return columns, caller authorization, arbitrary-UUID behavior, ownership, search_path, and ACL before signing off.

## Required staging verification

1. Capture deployed definitions using `pg_get_functiondef` for every RPC above, plus owner, `prosecdef`, `proconfig`, and effective ACL.
2. Inspect relevant table/sequence grants, default privileges, RLS policies, triggers, and both membership tables.
3. Run anon and authenticated role tests for each RPC; include ordinary users and admins.
4. Run end-to-end group and DM workflows across old/new membership columns, including messages, replies, unread counts, storage, calls, and leave/block cases.
5. Test mentor request cap under concurrent requests and verify accepted-request DM creation.
6. Locate and audit `follow_list` and `profile_counts` definitions.
7. Only then prepare narrowly scoped migration SQL with rollback and regression tests.

## Explicit limitations

- This is a source-code review only.
- No live Supabase catalog/ACL inspection was performed in this pass.
- No SQL was executed and no production/staging data was modified.
- No browser, device, or end-to-end tests were performed.
- This report does not authorize merge, deployment, or a claim of release readiness.
