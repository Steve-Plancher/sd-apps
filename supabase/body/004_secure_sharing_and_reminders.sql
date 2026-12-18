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

alter table public.push_subscriptions drop constraint if exists push_endpoint_allowed;
alter table public.push_subscriptions add constraint push_endpoint_allowed
  check (public.is_push_endpoint(endpoint)) not valid;

-- The HTTPS authority check also covers the previous scheme-prefix constraint.
alter table public.push_subscriptions drop constraint if exists push_subscriptions_endpoint_check;

create or replace function public.check_body_reminder_timezone()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if not exists (select 1 from pg_timezone_names where name = new.timezone) then
    raise exception 'Invalid reminder time zone' using errcode = '23514';
  end if;
  return new;
end;
$$;

drop trigger if exists check_body_reminder_timezone on public.reminder_settings;
create trigger check_body_reminder_timezone before insert or update of timezone
on public.reminder_settings for each row execute function public.check_body_reminder_timezone();

create table if not exists public.share_code_failures (
  user_id uuid primary key,
  failed_at timestamptz[] not null
);
alter table public.share_code_failures enable row level security;
revoke all on public.share_code_failures from public, anon, authenticated;

create or replace function public.create_share_code(p_name text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := public.current_user_id();
  alphabet constant text := '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
  hex text;
  random_bits bigint;
  made text;
begin
  if me is null then raise exception 'sign in first'; end if;
  perform pg_advisory_xact_lock(35374, 1);
  loop
    hex := replace(gen_random_uuid()::text, '-', '');
    -- Skip the UUID version nibble and stop before the variant nibble.
    random_bits := ('x' || substr(hex, 1, 12) || substr(hex, 14, 3))::bit(60)::bigint;
    select string_agg(substr(alphabet, ((random_bits >> (5 * n)) & 31)::integer + 1, 1), '' order by n desc)
      into made from generate_series(0, 11) n;
    exit when not exists (select 1 from public.share_codes where code = made);
  end loop;
  insert into public.share_codes (code, owner_id, owner_name) values (made, me, trim(p_name))
    on conflict (owner_id) do update set code = excluded.code, owner_name = excluded.owner_name, expires_at = excluded.expires_at;
  return made;
end;
$$;

-- Preserve the JSON string on success and the existing error message on
-- failure. A normal return commits the failure counter along with the status.
drop function if exists public.accept_share_code(text, text);
create function public.accept_share_code(p_code text, p_name text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := public.current_user_id();
  attempt_time timestamptz;
  recent timestamptz[];
  requested text := upper(trim(p_code));
  invitation public.share_codes;
  wrong constant jsonb := '{"message":"that code is wrong or has expired"}';
begin
  if me is null then raise exception 'sign in first'; end if;
  if coalesce(length(trim(p_name)), 0) not between 1 and 40 then raise exception 'enter your name'; end if;

  perform pg_advisory_xact_lock(hashtextextended(me::text, 1));
  attempt_time := clock_timestamp();
  select array(select t from unnest(f.failed_at) t where t > attempt_time - interval '1 hour')
    into recent from public.share_code_failures f where f.user_id = me;
  if cardinality(recent) >= 10 then
    perform set_config('response.status', '429', true);
    return wrong;
  end if;

  if length(requested) in (10, 12) and exists (
    select 1 from public.share_codes
    where code = requested and expires_at > attempt_time and owner_id <> me
  ) then
    perform pg_advisory_xact_lock(35374, 1);
    delete from public.share_codes
      where code = requested and expires_at > clock_timestamp() and owner_id <> me
      returning * into invitation;
    if invitation.code is not null then
      insert into public.shares (owner_id, viewer_id, owner_name)
        select * from (values (invitation.owner_id, me, invitation.owner_name), (me, invitation.owner_id, trim(p_name))) as pair(owner_id, viewer_id, owner_name)
        order by pair.owner_id
      on conflict (owner_id, viewer_id) do update set owner_name = excluded.owner_name;
      return to_jsonb(invitation.owner_name);
    end if;
  end if;

  insert into public.share_code_failures (user_id, failed_at) values (me, array_append(recent, attempt_time))
    on conflict (user_id) do update set failed_at = excluded.failed_at;
  perform set_config('response.status', '400', true);
  return wrong;
end;
$$;
revoke all on function public.accept_share_code(text, text) from public, anon;
grant execute on function public.accept_share_code(text, text) to authenticated;

-- Build partner responses from typed fields. Ignore unfinished or unreadable
-- legacy workouts and skip unreadable entries within otherwise valid arrays.
create or replace function body_private.project_workout_entries(entries jsonb, fields jsonb)
returns jsonb
language sql
stable
set search_path = ''
as $$
  select coalesce(jsonb_agg(
    (select jsonb_object_agg(f.key, e.value -> f.key) from jsonb_each_text(fields) f where e.value ? f.key)
    order by e.ordinality), '[]')
  from jsonb_array_elements(case when jsonb_typeof(entries) = 'array' then entries else '[]' end)
    with ordinality as e(value, ordinality)
  where body_private.fields_match(e.value, fields);
$$;

create or replace function public.shared_workouts(p_owner uuid)
returns table (id text, workout jsonb)
language sql
stable
security definer
set search_path = ''
as $$
  select r.id, (select jsonb_object_agg(f.key, r.data -> f.key)
    from jsonb_each_text('{"routineId":"string","name":"string","date":"date","kind":"full|short",
      "startedAt":"timestamp","finishedAt":"timestamp","warmupDone":"boolean","warmupMinutes":"number"}') f
    where body_private.field_matches(r.data -> f.key, f.value))
    || jsonb_build_object(
      'items', body_private.project_workout_entries(r.data -> 'items', body_private.workout_items()),
      'sets', body_private.project_workout_entries(r.data -> 'sets', body_private.workout_sets())
    )
  from (
    select records.id, records.data from public.records
    where user_id = p_owner and kind = 'workout' and not deleted
      and body_private.fields_match(data, '{"name":"string","date":"date","finishedAt":"timestamp"}')
      and exists (select 1 from public.shares s
        where s.owner_id = p_owner and s.viewer_id = public.current_user_id())
    order by data ->> 'date' desc, records.id
    limit 60
  ) r
  order by r.data ->> 'date' desc, r.id;
$$;

notify pgrst, 'reload schema';
commit;

-- To undo 004, restore only create_share_code(text), accept_share_code(text,text)
-- and shared_workouts(uuid) from 001_init.sql. Use CREATE OR REPLACE except for
-- accept_share_code: drop it first to restore its TEXT return, then revoke
-- PUBLIC/anon execution and grant authenticated execution. Drop
-- share_code_failures, body_private.project_workout_entries(jsonb,jsonb),
-- the check_body_reminder_timezone trigger on reminder_settings and its
-- function, and the push_endpoint_allowed constraint on push_subscriptions.
-- Restore push_subscriptions_endpoint_check as CHECK (endpoint LIKE
-- 'https://%') NOT VALID, drop is_push_endpoint(text) and reload PostgREST.
