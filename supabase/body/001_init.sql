-- SDBT's own database. Run inside the `body` database, never in Brain's.
-- NOT INSTALLED YET: see supabase/body/README.md for the order of steps.
--
-- Logins come from Brain's auth service: PostgREST checks the token and passes
-- its claims along, so there is no users table here and no link to Brain's.

create function public.current_user_id()
returns uuid
language sql
stable
set search_path = ''
as $$
  select nullif(nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub', '')::uuid
$$;

-- One row per record the app keeps (see src/body/types.ts). The device writes
-- first and syncs after, so ids come from the device and deletes leave a marker.
create sequence public.records_seq;

create table public.records (
  user_id    uuid        not null default public.current_user_id(),
  kind       text        not null check (kind in ('profile', 'routine', 'workout', 'reading', 'sleep', 'meal', 'savedMeal', 'supplement', 'review')),
  id         text        not null check (length(id) between 1 and 80),
  data       jsonb       not null check (jsonb_typeof(data) = 'object' and pg_column_size(data) < 65536),
  deleted    boolean     not null default false,
  updated_at timestamptz not null,
  -- Grows with every accepted change, so a device can ask "what's new since?"
  seq        bigint      not null,
  primary key (user_id, kind, id)
);
create index records_pull_idx on public.records (user_id, seq);

-- The newest edit wins. An older one arriving late is ignored, not an error.
create function public.keep_newest()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  -- Hold through commit so a pull cannot skip a smaller sequence still being written.
  perform pg_advisory_xact_lock(hashtextextended(new.user_id::text, 0));
  new.updated_at := date_trunc('milliseconds', least(new.updated_at, statement_timestamp() + interval '5 minutes'));
  if tg_op = 'UPDATE' and new.updated_at <= old.updated_at then
    return null;
  end if;
  new.seq := nextval('public.records_seq');
  return new;
end;
$$;
create trigger records_keep_newest before insert or update on public.records
  for each row execute function public.keep_newest();

-- Return each submitted record's current value, including ignored edits and
-- edits whose timestamps were adjusted. RLS still applies to the caller.
create function public.sync_records(p_rows jsonb)
returns setof public.records
language plpgsql
set search_path = ''
as $$
declare
  me uuid := public.current_user_id();
begin
  if me is null then raise exception 'sign in first'; end if;
  perform pg_advisory_xact_lock(hashtextextended(me::text, 0));
  insert into public.records (kind, id, data, deleted, updated_at)
    select r.kind, r.id, r.data, r.deleted, r.updated_at
    from jsonb_to_recordset(p_rows) as r(kind text, id text, data jsonb, deleted boolean, updated_at timestamptz)
    on conflict (user_id, kind, id) do update
      set data = excluded.data, deleted = excluded.deleted, updated_at = excluded.updated_at;
  return query
    select r.* from public.records r
    join jsonb_to_recordset(p_rows) as p(kind text, id text) using (kind, id)
    where r.user_id = me;
end;
$$;

-- Sharing: a row per direction. Both exist only after one person makes a code
-- and the other enters it, and either can remove both.
create table public.share_codes (
  code       text        primary key,
  owner_id   uuid        not null unique default public.current_user_id(),
  owner_name text        not null check (length(trim(owner_name)) between 1 and 40),
  expires_at timestamptz not null default now() + interval '1 day'
);
create table public.shares (
  owner_id   uuid not null,
  viewer_id  uuid not null,
  owner_name text not null,
  created_at timestamptz not null default now(),
  primary key (owner_id, viewer_id),
  check (owner_id <> viewer_id)
);

create function public.create_share_code(p_name text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := public.current_user_id();
  made text;
begin
  if me is null then raise exception 'sign in first'; end if;
  perform pg_advisory_xact_lock(35374, 1);
  made := upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 10));
  insert into public.share_codes (code, owner_id, owner_name) values (made, me, trim(p_name))
    on conflict (owner_id) do update set code = excluded.code, owner_name = excluded.owner_name, expires_at = excluded.expires_at;
  return made;
end;
$$;

create function public.accept_share_code(p_code text, p_name text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := public.current_user_id();
  found public.share_codes;
begin
  if me is null then raise exception 'sign in first'; end if;
  if coalesce(length(trim(p_name)), 0) not between 1 and 40 then raise exception 'enter your name'; end if;
  perform pg_advisory_xact_lock(35374, 1);
  delete from public.share_codes
    where code = upper(trim(p_code)) and expires_at > now() and owner_id <> me
    returning * into found;
  if found.code is null then raise exception 'that code is wrong or has expired'; end if;
  insert into public.shares (owner_id, viewer_id, owner_name)
    select * from (values (found.owner_id, me, found.owner_name), (me, found.owner_id, trim(p_name))) as pair(owner_id, viewer_id, owner_name)
      order by pair.owner_id
    on conflict (owner_id, viewer_id) do update set owner_name = excluded.owner_name;
  return found.owner_name;
end;
$$;

create function public.stop_sharing(p_other uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := public.current_user_id();
begin
  perform pg_advisory_xact_lock(35374, 1);
  delete from public.shares
  where (owner_id = me and viewer_id = p_other)
     or (viewer_id = me and owner_id = p_other);
  if found then delete from public.share_codes where owner_id = me; end if;
end;
$$;

-- The only way to see someone else's data: finished workouts, without how they
-- felt. Body data, food, sleep, reviews and reasons have no path at all.
create function public.shared_workouts(p_owner uuid)
returns table (id text, workout jsonb)
language sql
stable
security definer
set search_path = ''
as $$
  select r.id, (select coalesce(jsonb_object_agg(field.key, field.value), '{}')
                from jsonb_each(r.data) field
                where field.key in ('routineId', 'name', 'date', 'kind', 'startedAt', 'finishedAt', 'warmupDone', 'warmupMinutes', 'items'))
    || jsonb_build_object('sets', (select coalesce(jsonb_agg(
         (select coalesce(jsonb_object_agg(field.key, field.value), '{}')
          from jsonb_each(entry.value) field
          where field.key in ('id', 'exerciseId', 'weight', 'unit', 'reps', 'repsLeft', 'at'))
         order by entry.ordinality), '[]')
       from jsonb_array_elements(case when jsonb_typeof(r.data -> 'sets') = 'array' then r.data -> 'sets' else '[]' end)
         with ordinality as entry(value, ordinality)
       where jsonb_typeof(entry.value) = 'object'))
  from public.records r
  where r.user_id = p_owner and r.kind = 'workout' and not r.deleted
    and jsonb_typeof(r.data -> 'finishedAt') = 'string'
    and exists (select 1 from public.shares s
                where s.owner_id = p_owner and s.viewer_id = public.current_user_id())
  order by r.data ->> 'date' desc
  limit 60;
$$;

-- Reminders. Body keeps its own copy of each device, so it never reads Brain's.
create table public.reminder_settings (
  user_id  uuid    primary key default public.current_user_id(),
  timezone text    not null default 'UTC',
  morning  boolean not null default true,
  before   boolean not null default true,
  review   boolean not null default true,
  tape     boolean not null default true
);
create table public.push_subscriptions (
  endpoint text primary key check (endpoint like 'https://%'),
  user_id  uuid not null default public.current_user_id(),
  p256dh   text not null,
  auth     text not null
);
-- Reuse the browser's endpoint after switching accounts. Only a caller holding
-- the endpoint's keys can transfer it to a different account.
create function public.register_push_device(p_endpoint text, p_p256dh text, p_auth text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := public.current_user_id();
begin
  if me is null then raise exception 'sign in first'; end if;
  if coalesce(p_p256dh, '') = '' or coalesce(p_auth, '') = '' then raise exception 'missing device keys'; end if;
  insert into public.push_subscriptions as device (endpoint, user_id, p256dh, auth)
    values (p_endpoint, me, p_p256dh, p_auth)
    on conflict (endpoint) do update set user_id = excluded.user_id, p256dh = excluded.p256dh, auth = excluded.auth
      where device.user_id = me or (device.p256dh = p_p256dh and device.auth = p_auth);
  if not found then raise exception 'could not register this device'; end if;
end;
$$;

create index push_subscriptions_user_idx on public.push_subscriptions (user_id);
create table public.reminder_log (
  user_id uuid not null,
  key     text not null,
  sent_at timestamptz not null default now(),
  primary key (user_id, key)
);

alter table public.records            enable row level security;
alter table public.share_codes        enable row level security;
alter table public.shares             enable row level security;
alter table public.reminder_settings  enable row level security;
alter table public.push_subscriptions enable row level security;
alter table public.reminder_log       enable row level security;

create policy "own records" on public.records for all to authenticated
  using (user_id = (select public.current_user_id())) with check (user_id = (select public.current_user_id()));
create policy "shares I'm in" on public.shares for select to authenticated
  using ((select public.current_user_id()) in (owner_id, viewer_id));
create policy "own reminder settings" on public.reminder_settings for all to authenticated
  using (user_id = (select public.current_user_id())) with check (user_id = (select public.current_user_id()));
create policy "own devices" on public.push_subscriptions for all to authenticated
  using (user_id = (select public.current_user_id())) with check (user_id = (select public.current_user_id()));

-- Start from nothing, then allow only what the app uses.
revoke all on all tables    in schema public from public, anon, authenticated;
revoke all on all sequences in schema public from public, anon, authenticated;
revoke all on all functions in schema public from public, anon, authenticated;
grant usage on schema public to authenticated;
grant select, insert, update on public.records to authenticated;
grant usage on sequence public.records_seq to authenticated;
grant select on public.shares to authenticated;
grant select, insert, update on public.reminder_settings to authenticated;
grant select, delete on public.push_subscriptions to authenticated;
grant execute on function public.current_user_id(), public.keep_newest(), public.create_share_code(text),
  public.accept_share_code(text, text), public.stop_sharing(uuid), public.shared_workouts(uuid),
  public.sync_records(jsonb), public.register_push_device(text, text, text) to authenticated;

-- The reminder function runs on the server with the service key.
grant usage on schema public to service_role;
grant select on public.records, public.reminder_settings to service_role;
grant select, delete on public.push_subscriptions to service_role;
grant select, insert, delete on public.reminder_log to service_role;
