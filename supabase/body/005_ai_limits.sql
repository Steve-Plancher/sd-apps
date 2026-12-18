begin;

create table if not exists public.body_ai_starts (
  user_id uuid primary key,
  started_at timestamptz[] not null
);
alter table public.body_ai_starts enable row level security;
revoke all on public.body_ai_starts from public, anon, authenticated;

-- Count admitted work across workers and keep the RPC compatible with
-- senders that already use the lease. One account can start six jobs per hour.
create or replace function public.claim_body_ai_lease(caller uuid, lease_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  claimed_at timestamptz;
  recent timestamptz[];
begin
  perform pg_advisory_xact_lock(35374, 2);
  claimed_at := clock_timestamp();
  delete from public.body_ai_leases where expires_at <= claimed_at;

  if (select count(*) from public.body_ai_leases) >= 2
      or exists (select 1 from public.body_ai_leases l where l.user_id = caller) then
    return false;
  end if;

  select array(select t from unnest(s.started_at) t where t > claimed_at - interval '1 hour')
    into recent from public.body_ai_starts s where s.user_id = caller;
  if cardinality(recent) >= 6 then return false; end if;

  insert into public.body_ai_leases (user_id, lease_id, expires_at)
    values (caller, lease_id, claimed_at + interval '120 seconds');
  insert into public.body_ai_starts (user_id, started_at) values (caller, array_append(recent, claimed_at))
    on conflict (user_id) do update set started_at = excluded.started_at;
  return true;
end;
$$;
revoke all on function public.claim_body_ai_lease(uuid, uuid) from public, anon, authenticated;
grant execute on function public.claim_body_ai_lease(uuid, uuid) to service_role;

create or replace function public.erase_user(p_user uuid)
returns void
language plpgsql
set search_path = ''
as $$
begin
  perform pg_advisory_xact_lock(hashtextextended(p_user::text, 0));
  perform pg_advisory_xact_lock(hashtextextended(p_user::text, 1));
  perform pg_advisory_xact_lock(35374, 1);
  perform pg_advisory_xact_lock(35374, 2);
  delete from public.records where user_id = p_user;
  delete from public.share_codes where owner_id = p_user;
  delete from public.shares where p_user in (owner_id, viewer_id);
  delete from public.share_code_failures where user_id = p_user;
  delete from public.reminder_settings where user_id = p_user;
  delete from public.push_subscriptions where user_id = p_user;
  delete from public.reminder_log where user_id = p_user;
  delete from public.body_ai_leases where user_id = p_user;
  delete from public.body_ai_starts where user_id = p_user;
end;
$$;
revoke all on function public.erase_user(uuid) from public, anon, authenticated;

notify pgrst, 'reload schema';
commit;

-- To undo 005, restore claim_body_ai_lease(uuid,uuid) and erase_user(uuid)
-- from 002_ai_leases.sql as CREATE OR REPLACE, then drop body_ai_starts and
-- reload PostgREST.
