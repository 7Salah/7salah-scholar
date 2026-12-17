# V27 Admin, notifications and mentoring RPC review — 2026-12-17

Branch: `upgrade/v27-progressive-experience`
Reviewed: `admin.sql`, `notifs.sql`, `v19c-groups-mentors.sql`, plus the chat/moderation schema generation review.
Source-only review. No SQL executed; no database changed.

## Findings

### 1. Admin RPCs have no explicit function ACL statements in the source file
`admin_reports()` and `admin_act(text, uuid)` are SECURITY DEFINER with `SET search_path=public`, but the migration file contains no explicit REVOKE/GRANT for them. Their bodies check `profiles.is_admin` for `auth.uid()`, which is an important authorization check. However, PostgreSQL's default EXECUTE privilege for newly created functions is commonly PUBLIC unless default privileges or explicit ACLs alter it. The deployed ACL, owner, and default privileges must be inspected; source omission alone does not prove anonymous execution is currently possible.

`admin_act` performs high-impact operations (content deletion, account removal, verification changes, report resolution). Keep the in-function admin check, verify the admin role cannot be self-assigned through user-facing paths, and test every action in staging with anon, ordinary authenticated, and platform-admin roles.

### 2. Account deletion is auth-scoped but also lacks explicit ACL statements
`delete_my_account()` checks `auth.uid()` is non-null and deletes only that auth user. It is SECURITY DEFINER and has no explicit REVOKE/GRANT in the file. Inspect deployed ACL/owner and confirm all dependent profile, storage, institution, group, and chat records are handled by deliberate foreign-key/cascade policy. Test deletion and recovery expectations in staging; do not run against production as part of this audit.

### 3. Notification RPCs use legacy membership and lack explicit ACL statements
`mark_read(cid)` and `unread_counts()` are SECURITY DEFINER and have no explicit ACL statements in `notifs.sql`. Both operate on legacy `members`, `conv_id`, and `messages.conv_id`. Their row filters are scoped to `auth.uid()`, but their live ACL/owner and the actual deployed column generation need verification. The current newer chat schema uses `conversation_members.conversation_id` and `messages.conversation_id`, so these functions belong to the legacy compatibility risk already documented.

### 4. Group creation has an explicit ACL, but writes only to legacy membership
`create_study_group` checks authentication, enforces a daily group cap, and explicitly revokes PUBLIC then grants authenticated. However, it inserts the creator into `members(conv_id,...)` only. Newer chat RLS checks `conversation_members`. This can cause the creator to be absent from the membership set used by newer chat reads/writes unless a deployed compatibility mechanism exists. Also test concurrency around the daily cap; a read-then-insert count can be raced by simultaneous requests.

### 5. Mentor request functions have explicit ACLs and scoped ownership checks, but depend on legacy direct messaging
`list_mentors`, `request_mentor`, `my_mentor_requests`, `answer_mentor`, and `set_mentor` explicitly revoke PUBLIC and grant authenticated.
- `my_mentor_requests` scopes rows to `mentor=auth.uid()`.
- `answer_mentor` selects a pending request owned by `auth.uid()` before updating it.
- `request_mentor` derives the mentee from `auth.uid()`, checks mentor eligibility and academic level, and limits pending requests.
- The pending-request cap is a count-then-insert sequence and may race under concurrent requests; use a transaction-safe constraint/locking strategy if this is a product requirement.
- `answer_mentor` calls legacy `start_dm(r.mentee)`; it therefore inherits the old/new conversation membership compatibility risk.
- If `start_dm` fails, the PostgreSQL function call transaction should roll back the preceding status update, but this must be verified with a staging failure test.
- `request_mentor` should be tested for a missing mentee profile and null academic level, in addition to normal and invalid mentor cases.

### 6. SECURITY DEFINER hardening remains a deployed-catalog task
The reviewed functions generally set `search_path=public`, which is better than relying on caller search_path, but the effective function owner, ACL, schema qualification of sensitive references, and default privileges remain unverified. Do not apply a blanket ACL change without mapping legitimate callers and trigger dependencies.

## Required staging tests

1. Verify deployed `pg_get_functiondef`, owner, `prosecdef`, `proconfig`, and effective ACL for all functions above.
2. Test anon denial and ordinary-user denial for every admin RPC; test authorized admin success.
3. Test account deletion against a disposable staging user and verify intended cascades.
4. Test unread counts and mark-read for both legacy and canonical conversation models.
5. Test group creation followed by visibility, membership, message send/read, leave, and unread counts.
6. Test mentor request limits under concurrent requests; accept/decline ownership; DM creation; and rollback when DM creation fails.
7. Test all these behaviors with actual RLS enabled and client roles, not only as database owner.

## Limitations

No live database catalog/ACL inspection, SQL execution, staging integration test, browser test, or mobile test was performed. These are source-level findings and verification requirements, not a readiness certification. No merge or deployment is authorized.
