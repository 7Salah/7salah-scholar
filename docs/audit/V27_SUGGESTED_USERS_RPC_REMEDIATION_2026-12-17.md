# V27 High-Priority RPC Finding — suggested_users — 2026-12-17

Branch reviewed: `upgrade/v27-progressive-experience`
File: `discover.sql`
Status: confirmed source-level finding; remediation design only.

## Finding

The repository definition currently reads:

```sql
create function suggested_users()
returns setof profiles
language sql stable security definer
set search_path=public
as $$
  select p.*
  from profiles p
  where auth.uid() is not null
    and p.id <> auth.uid()
    and not exists (
      select 1 from follows f
      where f.follower=auth.uid() and f.followee=p.id
    )
    and not exists (
      select 1 from blocks b
      where (b.blocker=auth.uid() and b.blocked=p.id)
         or (b.blocker=p.id and b.blocked=auth.uid())
    )
  order by ...
  limit 6
$$;
```

The function is SECURITY DEFINER and returns the entire `profiles` row. The script does not explicitly revoke EXECUTE from PUBLIC/anon or grant only to authenticated. PostgreSQL functions ordinarily grant EXECUTE to PUBLIC by default unless changed by default privileges or explicit ACL statements. The deployed effective ACL still must be checked in staging; repository text alone does not prove current production ACL.

## Impact

- The function's return type exposes every current and future column of `profiles`, not only the fields used by the suggestions UI.
- The client uses suggestion records to render public researcher cards; it does not need private/admin/moderation/invitation/account-control fields.
- SECURITY DEFINER means table RLS alone should not be treated as the protection boundary.
- The function checks for a signed-in identity inside the query, but that is not a substitute for a narrow return contract and restricted EXECUTE ACL.

## Required replacement contract

Keep the no-argument RPC name for the existing client, but replace the composite `SETOF profiles` result with a fixed table return shape containing only the UI-required public fields:

- `id`
- `username`
- `name`
- `field`
- `university`
- `avatar_url`
- `verified`

The UI's `userRow()` uses public identity, field/university, avatar and verification status. Do not return `is_admin`, invitation data, moderation flags, account-control settings, rank-privacy controls, institution settings, private email, or other unrelated profile columns.

Keep the current server-derived caller behavior:
- Require `auth.uid()` to be non-null.
- Exclude the caller.
- Exclude already-followed users.
- Exclude either-direction blocks.
- Keep the bounded result count.
- Do not accept a caller UUID parameter.

## Migration cautions

Changing a function's return type from `SETOF profiles` to `RETURNS TABLE(...)` cannot be performed by a simple `CREATE OR REPLACE FUNCTION` when the return type differs. A migration must inspect dependencies and deployed definition first, then deliberately drop/recreate or introduce a versioned RPC and update the client in a coordinated release.

Before migration in staging:
1. Capture `pg_get_functiondef`, owner, SECURITY DEFINER status, `proconfig`, and effective ACL for the exact overload.
2. Inspect dependencies and PostgREST schema cache behavior.
3. Confirm `profiles` column names/types and UI required fields.
4. Deploy a fixed-shape replacement with schema-qualified references and fixed `search_path`.
5. Revoke EXECUTE from `PUBLIC`, `anon`, and any unintended roles; grant only to `authenticated`.
6. Verify ACLs after deployment, including default privileges and inherited grants.
7. Test anon denial, authenticated response shape, block/follow filtering, caller exclusion, and browser suggestions UI.

Do not use `CREATE OR REPLACE` as if it safely changes the existing composite return type. Do not drop the live function before a staged replacement and dependency review.

## Priority

High: narrow this RPC before any broad `profiles` SELECT policy/grant migration. This is a source-level risk, not a newly verified production exploit. The production state remains unverified.

## Non-actions

No SQL executed; no database changed; no client code changed; no production or staging resource started; no merge or deployment.
