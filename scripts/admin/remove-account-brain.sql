-- Run on Brain's postgres database as the database administrator.
-- psql -X -d postgres -v user_id=UUID -f scripts/admin/remove-account-brain.sql
-- Repeat with -v apply=on to remove the account after checking both dry runs.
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
select 'auth users' as category, count(*) as rows from auth.users where id = (select id from removal_target)
union all select 'tasks', count(*) from public.tasks where user_id = (select id from removal_target)
union all select 'habits', count(*) from public.habits where user_id = (select id from removal_target)
union all select 'habit entries', count(*) from public.habit_entries where user_id = (select id from removal_target)
  or habit_id in (select id from public.habits where user_id = (select id from removal_target))
union all select 'task completions', count(*) from public.task_completions where user_id = (select id from removal_target)
union all select 'settings', count(*) from public.user_settings where user_id = (select id from removal_target)
union all select 'push subscriptions', count(*) from public.push_subscriptions where user_id = (select id from removal_target)
union all select 'reminders', count(*) from public.reminder_log
  where task_id in (select id from public.tasks where user_id = (select id from removal_target))
union all select 'test push cooldowns', count(*) from public.test_push_cooldowns where user_id = (select id from removal_target);
select * from removal_counts order by category;

\if :apply
  delete from auth.users where id = (select id from removal_target);
  select * from removal_counts order by category;
  do $$
  begin
    if exists (select 1 from pg_temp.removal_counts where rows <> 0) then
      raise exception 'Brain account removal did not clear all matching rows';
    end if;
  end;
  $$;
  drop view removal_counts, removal_target;
  commit;
\else
  rollback;
\endif
