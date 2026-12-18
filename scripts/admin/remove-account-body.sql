-- Run on the body database as the database administrator.
-- psql -X -d body -v user_id=UUID -f scripts/admin/remove-account-body.sql
-- Repeat with -v apply=on after removing Brain auth and waiting for its
-- already-issued access tokens to expire. Retry with the same UUID if needed.
\set ON_ERROR_STOP on
\if :{?user_id}
\else
  \echo 'Provide -v user_id=UUID'
  \quit
\endif
\if :{?apply}
\else
  \set apply off
\endif

begin;
create temporary view removal_target as select :'user_id'::uuid as id;
create temporary view removal_counts as
select 'records' as category, count(*) as rows from public.records where user_id = (select id from removal_target)
union all select 'share codes', count(*) from public.share_codes where owner_id = (select id from removal_target)
union all select 'shares', count(*) from public.shares where (select id from removal_target) in (owner_id, viewer_id)
union all select 'share attempts', count(*) from public.share_code_failures where user_id = (select id from removal_target)
union all select 'reminder settings', count(*) from public.reminder_settings where user_id = (select id from removal_target)
union all select 'push subscriptions', count(*) from public.push_subscriptions where user_id = (select id from removal_target)
union all select 'reminders', count(*) from public.reminder_log where user_id = (select id from removal_target)
union all select 'AI leases', count(*) from public.body_ai_leases where user_id = (select id from removal_target)
union all select 'AI starts', count(*) from public.body_ai_starts where user_id = (select id from removal_target);
select * from removal_counts order by category;

\if :apply
  select public.erase_user((select id from removal_target));
  select * from removal_counts order by category;
  do $$
  begin
    if exists (select 1 from pg_temp.removal_counts where rows <> 0) then
      raise exception 'Body account removal did not clear all matching rows';
    end if;
  end;
  $$;
  drop view removal_counts, removal_target;
  commit;
\else
  rollback;
\endif
