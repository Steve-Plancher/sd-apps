-- Run inside the `body` database, after 001_init.sql. Installed 2026-12-18.
-- Leases coordinate separate Edge workers. No meal, photo or routine data is stored.
create table if not exists public.body_ai_leases (
  user_id uuid primary key,
  lease_id uuid not null,
  expires_at timestamptz not null
);

alter table public.body_ai_leases enable row level security;
revoke all on public.body_ai_leases from public, anon, authenticated;

create or replace function public.claim_body_ai_lease(caller uuid, lease_id uuid)
returns boolean
language sql
security definer
set search_path = ''
as $$
  with claimed as (
    insert into public.body_ai_leases as leases (user_id, lease_id, expires_at)
    values ($1, $2, now() + interval '120 seconds')
    on conflict (user_id) do update
      set lease_id = excluded.lease_id, expires_at = excluded.expires_at
      where leases.expires_at <= now()
    returning 1
  )
  select exists (select 1 from claimed);
$$;

create or replace function public.release_body_ai_lease(caller uuid, lease_id uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  delete from public.body_ai_leases as leases
  where leases.user_id = $1 and leases.lease_id = $2;
$$;

revoke all on function public.claim_body_ai_lease(uuid, uuid) from public, anon, authenticated;
revoke all on function public.release_body_ai_lease(uuid, uuid) from public, anon, authenticated;
grant execute on function public.claim_body_ai_lease(uuid, uuid) to service_role;
grant execute on function public.release_body_ai_lease(uuid, uuid) to service_role;

-- Removing an account clears its Body data too. Server-side only.
create function public.erase_user(p_user uuid)
returns void
language sql
set search_path = ''
as $$
  delete from public.records where user_id = p_user;
  delete from public.share_codes where owner_id = p_user;
  delete from public.shares where p_user in (owner_id, viewer_id);
  delete from public.reminder_settings where user_id = p_user;
  delete from public.push_subscriptions where user_id = p_user;
  delete from public.body_ai_leases where user_id = p_user;
  delete from public.reminder_log where user_id = p_user;
$$;
revoke all on function public.erase_user(uuid) from public, anon, authenticated;
