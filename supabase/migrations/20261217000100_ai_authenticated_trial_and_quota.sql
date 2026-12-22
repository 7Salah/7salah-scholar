-- V27 authenticated AI trial + daily quota (branch-only migration).
-- Apply only to a disposable/staging database after review; never run against production as part of this change.

create table if not exists public.ai_account_entitlements (
  firebase_uid text primary key,
  trial_consumed_at timestamptz,
  trial_request_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.ai_usage_periods (
  firebase_uid text not null,
  period_date date not null,
  used_units integer not null default 0 check (used_units >= 0),
  updated_at timestamptz not null default now(),
  primary key (firebase_uid, period_date)
);

create table if not exists public.ai_usage_requests (
  firebase_uid text not null,
  request_id uuid not null,
  feature text not null,
  allocation text not null check (allocation in ('trial', 'daily')),
  period_date date,
  status text not null default 'reserved' check (status in ('reserved', 'completed', 'released')),
  created_at timestamptz not null default now(),
  settled_at timestamptz,
  primary key (firebase_uid, request_id)
);

alter table public.ai_account_entitlements enable row level security;
alter table public.ai_usage_periods enable row level security;
alter table public.ai_usage_requests enable row level security;

revoke all on public.ai_account_entitlements from anon, authenticated;
revoke all on public.ai_usage_periods from anon, authenticated;
revoke all on public.ai_usage_requests from anon, authenticated;

create or replace function public.reserve_ai_request(
  p_firebase_uid text,
  p_request_id uuid,
  p_feature text
)
returns table(allowed boolean, allocation text, remaining_today integer, trial_available boolean, reason text)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_today date := (now() at time zone 'UTC')::date;
  v_trial_at timestamptz;
  v_existing public.ai_usage_requests%rowtype;
  v_used integer;
begin
  if p_firebase_uid is null or length(trim(p_firebase_uid)) < 1 or length(p_firebase_uid) > 160
     or p_request_id is null or p_feature is null or length(trim(p_feature)) < 1 or length(p_feature) > 64 then
    return query select false, null::text, 0, false, 'invalid_request'::text;
    return;
  end if;

  insert into public.ai_account_entitlements(firebase_uid)
  values (p_firebase_uid)
  on conflict (firebase_uid) do nothing;

  perform 1 from public.ai_account_entitlements e
   where e.firebase_uid = p_firebase_uid for update;

  select r.* into v_existing
    from public.ai_usage_requests r
   where r.firebase_uid = p_firebase_uid and r.request_id = p_request_id;

  if found then
    -- A failed attempt may be retried with the same idempotency key after its
    -- reservation was explicitly released. Completed or in-flight requests
    -- remain blocked so they can never consume a second unit.
    if v_existing.status = 'released' then
      delete from public.ai_usage_requests
       where firebase_uid = p_firebase_uid and request_id = p_request_id;
    else
      select coalesce(u.used_units, 0) into v_used
        from public.ai_usage_periods u
       where u.firebase_uid = p_firebase_uid and u.period_date = v_today;
      return query select
        false,
        v_existing.allocation,
        greatest(0, 5 - coalesce(v_used, 0)),
        (select e.trial_consumed_at is null from public.ai_account_entitlements e where e.firebase_uid = p_firebase_uid),
        'duplicate_request'::text;
      return;
    end if;
  end if;

  select e.trial_consumed_at into v_trial_at
    from public.ai_account_entitlements e
   where e.firebase_uid = p_firebase_uid;

  if v_trial_at is null then
    update public.ai_account_entitlements
       set trial_consumed_at = now(), trial_request_id = p_request_id, updated_at = now()
     where firebase_uid = p_firebase_uid;

    insert into public.ai_usage_requests(firebase_uid, request_id, feature, allocation)
    values (p_firebase_uid, p_request_id, p_feature, 'trial');

    return query select true, 'trial'::text, 5, false, 'reserved'::text;
    return;
  end if;

  insert into public.ai_usage_periods(firebase_uid, period_date, used_units)
  values (p_firebase_uid, v_today, 0)
  on conflict (firebase_uid, period_date) do nothing;

  select u.used_units into v_used
    from public.ai_usage_periods u
   where u.firebase_uid = p_firebase_uid and u.period_date = v_today
   for update;

  if v_used >= 5 then
    return query select false, null::text, 0, false, 'daily_limit_reached'::text;
    return;
  end if;

  update public.ai_usage_periods
     set used_units = used_units + 1, updated_at = now()
   where firebase_uid = p_firebase_uid and period_date = v_today;

  insert into public.ai_usage_requests(firebase_uid, request_id, feature, allocation, period_date)
  values (p_firebase_uid, p_request_id, p_feature, 'daily', v_today);

  return query select true, 'daily'::text, 4 - v_used, false, 'reserved'::text;
end;
$$;

create or replace function public.settle_ai_request(
  p_firebase_uid text,
  p_request_id uuid,
  p_success boolean
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_req public.ai_usage_requests%rowtype;
begin
  -- Keep the same per-account lock order as reserve_ai_request:
  -- entitlement first, then request, then (if needed) the daily period.
  -- This prevents a retry/release deadlock for the one-time trial request.
  perform 1 from public.ai_account_entitlements e
   where e.firebase_uid = p_firebase_uid
   for update;

  select r.* into v_req
    from public.ai_usage_requests r
   where r.firebase_uid = p_firebase_uid and r.request_id = p_request_id
   for update;

  if not found then return false; end if;
  if v_req.status <> 'reserved' then return v_req.status = 'completed'; end if;

  if p_success then
    update public.ai_usage_requests
       set status = 'completed', settled_at = now()
     where firebase_uid = p_firebase_uid and request_id = p_request_id;
    return true;
  end if;

  if v_req.allocation = 'daily' and v_req.period_date is not null then
    update public.ai_usage_periods
       set used_units = greatest(0, used_units - 1), updated_at = now()
     where firebase_uid = p_firebase_uid and period_date = v_req.period_date;
  elsif v_req.allocation = 'trial' then
    update public.ai_account_entitlements
       set trial_consumed_at = null, trial_request_id = null, updated_at = now()
     where firebase_uid = p_firebase_uid and trial_request_id = p_request_id;
  end if;

  update public.ai_usage_requests
     set status = 'released', settled_at = now()
   where firebase_uid = p_firebase_uid and request_id = p_request_id;
  return true;
end;
$$;

revoke all on function public.reserve_ai_request(text, uuid, text) from public, anon, authenticated;
revoke all on function public.settle_ai_request(text, uuid, boolean) from public, anon, authenticated;
grant execute on function public.reserve_ai_request(text, uuid, text) to service_role;
grant execute on function public.settle_ai_request(text, uuid, boolean) to service_role;
