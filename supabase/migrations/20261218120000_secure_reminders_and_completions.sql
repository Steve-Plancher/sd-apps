begin;

-- Match the same HTTPS authority rules as the Edge sender. Keep existing rows
-- available for inspection or removal even if their endpoint is unsupported.
create or replace function public.is_push_endpoint(endpoint text)
returns boolean
language sql
immutable
strict
set search_path = ''
as $$
  select coalesce(host ~ '(^|\.)(fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|push\.services\.mozilla\.com|web\.push\.apple\.com|notify\.windows\.com)$', false)
  from (select (regexp_match(lower(endpoint collate "C"),
    '^https://([a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)*)(?::0*443)?(?:[/?][^[:space:][:cntrl:]#\\]*)?$'))[1] as host) parsed;
$$;
grant execute on function public.is_push_endpoint(text) to authenticated, service_role;

alter table public.push_subscriptions drop constraint if exists push_endpoint_allowed;
alter table public.push_subscriptions add constraint push_endpoint_allowed
  check (public.is_push_endpoint(endpoint)) not valid;

create or replace function public.normalize_reminder_offsets(offsets integer[])
returns integer[]
language sql
immutable
strict
set search_path = ''
as $$
  select coalesce(array_agg(offset_minutes order by offset_minutes), '{}')
  from (select distinct unnest(offsets) as offset_minutes) values_
  where offset_minutes in (30, 60, 180, 1440, 2880, 7200);
$$;
grant execute on function public.normalize_reminder_offsets(integer[]) to authenticated;

create or replace function public.check_user_reminder_settings()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if not exists (select 1 from pg_timezone_names where name = new.timezone) then
    raise exception 'Invalid reminder time zone' using errcode = '23514';
  end if;
  if new.reminder_offsets is null or exists (
    select 1 from unnest(new.reminder_offsets) n where n is null
  ) then
    raise exception 'Invalid reminder offsets' using errcode = '23514';
  end if;
  if not (new.reminder_offsets <@ array[30, 60, 180, 1440, 2880, 7200]) then
    raise exception 'Invalid reminder offsets' using errcode = '23514';
  end if;
  new.reminder_offsets := public.normalize_reminder_offsets(new.reminder_offsets);
  return new;
end;
$$;

drop trigger if exists check_user_reminder_settings on public.user_settings;
create trigger check_user_reminder_settings before insert or update of timezone, reminder_offsets
on public.user_settings for each row execute function public.check_user_reminder_settings();

create or replace function public.due_reminders()
returns table (
  task_id bigint,
  user_id uuid,
  title text,
  due_at timestamptz,
  offset_minutes integer,
  has_time boolean
)
language sql
stable
security definer
set search_path = ''
as $$
  select t.id, t.user_id, t.title, d.due_at, o.offset_minutes, t.due_time is not null
  from public.tasks t
  join public.user_settings s on s.user_id = t.user_id
  left join pg_timezone_names zone on zone.name = s.timezone
  cross join lateral (
    select ((t.due_date + coalesce(t.due_time, s.default_due_time)) at time zone coalesce(zone.name, 'UTC')) as due_at
  ) d
  cross join lateral unnest(public.normalize_reminder_offsets(s.reminder_offsets)) as o(offset_minutes)
  where not t.done
    and t.due_date is not null
    and now() >= d.due_at - make_interval(mins => o.offset_minutes)
    and now() <  d.due_at - make_interval(mins => o.offset_minutes) + interval '15 minutes'
    and now() <  d.due_at
    and not exists (
      select 1 from public.reminder_log l
      where l.task_id = t.id and l.offset_minutes = o.offset_minutes and l.due_at = d.due_at
    );
$$;

alter policy "own task completions" on public.task_completions
  with check (
    user_id = (select auth.uid())
    and (task_id is null or exists (
      select 1 from public.tasks t where t.id = task_id and t.user_id = (select auth.uid())
    ))
  );

create table if not exists public.test_push_cooldowns (
  user_id uuid primary key references auth.users (id) on delete cascade,
  last_sent timestamptz not null
);
alter table public.test_push_cooldowns enable row level security;
revoke all on public.test_push_cooldowns from public, anon, authenticated;

create or replace function public.claim_test_push(p_user uuid)
returns boolean
language sql
security definer
set search_path = ''
as $$
  with claimed as (
    insert into public.test_push_cooldowns as cooldown (user_id, last_sent)
    values (p_user, statement_timestamp())
    on conflict (user_id) do update set last_sent = excluded.last_sent
      where cooldown.last_sent <= excluded.last_sent - interval '1 minute'
    returning 1
  )
  select exists (select 1 from claimed);
$$;
revoke all on function public.claim_test_push(uuid) from public, anon, authenticated;
grant execute on function public.claim_test_push(uuid) to service_role;

notify pgrst, 'reload schema';
commit;

-- To undo, first restore the previous Edge sender. In one transaction, drop
-- claim_test_push(uuid), test_push_cooldowns, the check_user_reminder_settings
-- trigger on user_settings and its function, and the push_endpoint_allowed
-- constraint on push_subscriptions. Restore only due_reminders()'s definition
-- from 20260922160000_reminders.sql (as CREATE OR REPLACE), then drop
-- normalize_reminder_offsets(integer[]) and is_push_endpoint(text). Restore the
-- completion policy WITH CHECK to (user_id = (select auth.uid())) and reload
-- PostgREST's schema. Keep the existing subscriptions and completion history.
