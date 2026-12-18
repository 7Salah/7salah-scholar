-- Candidate design for the V27 scholar XP ledger.
-- Stored outside supabase/migrations until isolated tests pass and the Supabase
-- CLI generates a formal migration. Never execute this candidate against production.

create table if not exists public.scholar_xp_balances (
  firebase_uid text primary key,
  total_xp bigint not null default 0 check (total_xp >= 0),
  updated_at timestamptz not null default pg_catalog.now()
);

create table if not exists public.scholar_xp_daily_totals (
  firebase_uid text not null,
  activity_date date not null,
  total_xp integer not null default 0 check (total_xp between 0 and 150),
  updated_at timestamptz not null default pg_catalog.now(),
  primary key (firebase_uid, activity_date)
);

create table if not exists public.scholar_xp_daily_activity (
  firebase_uid text not null,
  activity_date date not null,
  event_type text not null,
  event_count integer not null default 0 check (event_count >= 0),
  points_earned integer not null default 0 check (points_earned >= 0),
  updated_at timestamptz not null default pg_catalog.now(),
  primary key (firebase_uid, activity_date, event_type),
  constraint scholar_xp_daily_activity_event_type_check check (
    event_type in (
      'research_saved', 'quiz_completed', 'deck_completed',
      'post_created', 'comment_created', 'room_created',
      'study_session_completed', 'review_completed', 'challenge_completed'
    )
  )
);

create table if not exists public.scholar_xp_events (
  event_id uuid primary key default gen_random_uuid(),
  firebase_uid text not null,
  event_type text not null,
  source_type text not null,
  source_id text not null,
  points integer not null default 0 check (points between 0 and 25),
  status text not null default 'rejected' check (status in ('awarded', 'rejected')),
  result_reason text not null default 'pending',
  activity_date date not null,
  created_at timestamptz not null default pg_catalog.now(),
  constraint scholar_xp_events_idempotency_uq
    unique (firebase_uid, event_type, source_type, source_id),
  constraint scholar_xp_events_event_type_check check (
    event_type in (
      'research_saved', 'quiz_completed', 'deck_completed',
      'post_created', 'comment_created', 'room_created',
      'study_session_completed', 'review_completed', 'challenge_completed'
    )
  ),
  constraint scholar_xp_events_source_type_check check (
    source_type in (
      'research', 'quiz', 'deck', 'post', 'comment',
      'room', 'study_session', 'review', 'challenge'
    )
  )
);

alter table public.scholar_xp_balances enable row level security;
alter table public.scholar_xp_daily_totals enable row level security;
alter table public.scholar_xp_daily_activity enable row level security;
alter table public.scholar_xp_events enable row level security;

revoke all on public.scholar_xp_balances from public, anon, authenticated;
revoke all on public.scholar_xp_daily_totals from public, anon, authenticated;
revoke all on public.scholar_xp_daily_activity from public, anon, authenticated;
revoke all on public.scholar_xp_events from public, anon, authenticated;

grant select, insert, update on public.scholar_xp_balances to service_role;
grant select, insert, update on public.scholar_xp_daily_totals to service_role;
grant select, insert, update on public.scholar_xp_daily_activity to service_role;
grant select, insert, update on public.scholar_xp_events to service_role;

create or replace function public.award_scholar_xp(
  p_firebase_uid text,
  p_event_type text,
  p_source_type text,
  p_source_id text
)
returns table (
  awarded boolean,
  points_awarded integer,
  total_xp bigint,
  daily_xp integer,
  reason text
)
language plpgsql
set search_path = ''
as $$
declare
  v_points integer;
  v_event_cap integer;
  v_expected_source text;
  v_today date := (pg_catalog.now() at time zone 'UTC')::date;
  v_daily_xp integer;
  v_event_count integer;
  v_total_xp bigint;
  v_event_id uuid;
begin
  if p_firebase_uid is null
     or pg_catalog.char_length(pg_catalog.btrim(p_firebase_uid)) < 1
     or pg_catalog.char_length(p_firebase_uid) > 160
     or p_event_type is null
     or p_source_type is null
     or p_source_id is null
     or pg_catalog.char_length(pg_catalog.btrim(p_source_id)) < 1
     or pg_catalog.char_length(p_source_id) > 160 then
    return query select false, 0, 0::bigint, 0, 'invalid_request'::text;
    return;
  end if;

  case p_event_type
    when 'research_saved' then
      v_points := 5; v_event_cap := 6; v_expected_source := 'research';
    when 'quiz_completed' then
      v_points := 15; v_event_cap := 6; v_expected_source := 'quiz';
    when 'deck_completed' then
      v_points := 8; v_event_cap := 3; v_expected_source := 'deck';
    when 'post_created' then
      v_points := 10; v_event_cap := 3; v_expected_source := 'post';
    when 'comment_created' then
      v_points := 3; v_event_cap := 10; v_expected_source := 'comment';
    when 'room_created' then
      v_points := 15; v_event_cap := 2; v_expected_source := 'room';
    when 'study_session_completed' then
      v_points := 10; v_event_cap := 4; v_expected_source := 'study_session';
    when 'review_completed' then
      v_points := 1; v_event_cap := 100; v_expected_source := 'review';
    when 'challenge_completed' then
      v_points := 20; v_event_cap := 3; v_expected_source := 'challenge';
    else
      return query select false, 0, 0::bigint, 0, 'invalid_event_type'::text;
      return;
  end case;

  if p_source_type <> v_expected_source then
    return query select false, 0, 0::bigint, 0, 'invalid_source_type'::text;
    return;
  end if;

  insert into public.scholar_xp_daily_totals(firebase_uid, activity_date)
  values (p_firebase_uid, v_today)
  on conflict (firebase_uid, activity_date) do nothing;

  select d.total_xp into v_daily_xp
    from public.scholar_xp_daily_totals d
   where d.firebase_uid = p_firebase_uid and d.activity_date = v_today
   for update;

  if exists (
    select 1 from public.scholar_xp_events e
     where e.firebase_uid = p_firebase_uid
       and e.event_type = p_event_type
       and e.source_type = p_source_type
       and e.source_id = p_source_id
  ) then
    select coalesce(b.total_xp, 0) into v_total_xp
      from public.scholar_xp_balances b
     where b.firebase_uid = p_firebase_uid;
    return query select false, 0, coalesce(v_total_xp, 0), coalesce(v_daily_xp, 0), 'duplicate_event'::text;
    return;
  end if;

  -- Claim the source event before cap checks. Even a denied event is recorded,
  -- so the same old source cannot be replayed on a later day for fresh XP.
  insert into public.scholar_xp_events(
    firebase_uid, event_type, source_type, source_id, points, status, result_reason, activity_date
  ) values (
    p_firebase_uid, p_event_type, p_source_type, p_source_id, 0, 'rejected', 'pending', v_today
  )
  on conflict (firebase_uid, event_type, source_type, source_id) do nothing
  returning event_id into v_event_id;

  if v_event_id is null then
    select coalesce(b.total_xp, 0) into v_total_xp
      from public.scholar_xp_balances b
     where b.firebase_uid = p_firebase_uid;
    return query select false, 0, coalesce(v_total_xp, 0), coalesce(v_daily_xp, 0), 'duplicate_event'::text;
    return;
  end if;

  insert into public.scholar_xp_daily_activity(firebase_uid, activity_date, event_type)
  values (p_firebase_uid, v_today, p_event_type)
  on conflict (firebase_uid, activity_date, event_type) do nothing;

  select a.event_count into v_event_count
    from public.scholar_xp_daily_activity a
   where a.firebase_uid = p_firebase_uid
     and a.activity_date = v_today
     and a.event_type = p_event_type
   for update;

  if v_event_count >= v_event_cap then
    select coalesce(b.total_xp, 0) into v_total_xp
      from public.scholar_xp_balances b
     where b.firebase_uid = p_firebase_uid;
    update public.scholar_xp_events
       set result_reason = 'activity_limit_reached'
     where event_id = v_event_id;
    return query select false, 0, coalesce(v_total_xp, 0), coalesce(v_daily_xp, 0), 'activity_limit_reached'::text;
    return;
  end if;

  if v_daily_xp + v_points > 150 then
    select coalesce(b.total_xp, 0) into v_total_xp
      from public.scholar_xp_balances b
     where b.firebase_uid = p_firebase_uid;
    update public.scholar_xp_events
       set result_reason = 'daily_cap_reached'
     where event_id = v_event_id;
    return query select false, 0, coalesce(v_total_xp, 0), coalesce(v_daily_xp, 0), 'daily_cap_reached'::text;
    return;
  end if;

  update public.scholar_xp_daily_activity
     set event_count = event_count + 1,
         points_earned = points_earned + v_points,
         updated_at = pg_catalog.now()
   where firebase_uid = p_firebase_uid
     and activity_date = v_today
     and event_type = p_event_type;

  update public.scholar_xp_daily_totals as daily
     set total_xp = daily.total_xp + v_points,
         updated_at = pg_catalog.now()
   where daily.firebase_uid = p_firebase_uid and daily.activity_date = v_today;

  update public.scholar_xp_events
     set points = v_points,
         status = 'awarded',
         result_reason = 'awarded'
   where event_id = v_event_id;

  insert into public.scholar_xp_balances(firebase_uid, total_xp)
  values (p_firebase_uid, v_points)
  on conflict (firebase_uid) do update
    set total_xp = public.scholar_xp_balances.total_xp + excluded.total_xp,
        updated_at = pg_catalog.now();

  select b.total_xp into v_total_xp
    from public.scholar_xp_balances b
   where b.firebase_uid = p_firebase_uid;

  return query select true, v_points, v_total_xp, v_daily_xp + v_points, 'awarded'::text;
end;
$$;

create or replace function public.get_scholar_xp_summary(p_firebase_uid text)
returns table(total_xp bigint, daily_xp integer, daily_limit integer)
language sql
set search_path = ''
as $$
  select
    coalesce(b.total_xp, 0)::bigint,
    coalesce(d.total_xp, 0)::integer,
    150::integer
  from (select 1) seed
  left join public.scholar_xp_balances b
    on b.firebase_uid = p_firebase_uid
  left join public.scholar_xp_daily_totals d
    on d.firebase_uid = p_firebase_uid
   and d.activity_date = (pg_catalog.now() at time zone 'UTC')::date
  where p_firebase_uid is not null
$$;

revoke all on function public.award_scholar_xp(text, text, text, text) from public, anon, authenticated;
revoke all on function public.get_scholar_xp_summary(text) from public, anon, authenticated;
grant execute on function public.award_scholar_xp(text, text, text, text) to service_role;
grant execute on function public.get_scholar_xp_summary(text) to service_role;
