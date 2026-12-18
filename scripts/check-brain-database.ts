// Runs Brain's real migrations against made-up accounts in in-memory Postgres.
import { PGlite } from '@electric-sql/pglite'
import { readFileSync, readdirSync } from 'node:fs'
import { check } from './body/check'

const A = '00000000-0000-4000-8000-00000000000a'
const B = '00000000-0000-4000-8000-00000000000b'
const db = new PGlite()
await db.exec(`
  create role anon nologin;
  create role authenticated nologin;
  create role service_role nologin bypassrls;
  create schema auth;
  create table auth.users (id uuid primary key);
  create function auth.uid() returns uuid language sql stable as $$
    select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
  $$;
  grant usage on schema auth to authenticated;
  alter default privileges in schema public grant all on tables to authenticated, service_role;
  alter default privileges in schema public grant usage on sequences to authenticated, service_role;
  alter default privileges in schema public grant execute on functions to service_role;
  insert into auth.users values ('${A}'), ('${B}');
`)
const migrations = 'supabase/migrations'
const files = readdirSync(migrations).filter((file) => file.endsWith('.sql')).sort()
const apply = (file: string) => db.exec(readFileSync(`${migrations}/${file}`, 'utf8'))
for (const file of files.filter((file) => file < '20261218')) await apply(file)
await db.exec(`
  insert into user_settings (user_id, timezone, reminder_offsets) values
    ('${A}', 'Unknown/Zone', '{60,60,60}'), ('${B}', 'UTC', '{60}');
  insert into tasks (user_id, title, due_date, due_time)
  select id, 'Task', due::date, due::time
  from auth.users, lateral (select (now() at time zone 'UTC') + interval '55 minutes' due) t;
  insert into push_subscriptions (user_id, endpoint, p256dh, auth)
    values ('${A}', 'https://unknown.test/legacy', 'key', 'proof');
`)
for (const file of files.filter((file) => file >= '20261218')) {
  await apply(file)
  await apply(file)
}

type Row = Record<string, unknown>
async function as(user: string | null, sql: string, params: unknown[] = [], role = 'authenticated'): Promise<Row[] | string> {
  try {
    return await db.transaction(async (tx) => {
      await tx.query("select set_config('request.jwt.claim.sub', $1, true)", [user ?? ''])
      await tx.exec(`set local role ${role}`)
      return (await tx.query<Row>(sql, params)).rows
    })
  } catch (error) {
    return (error as Error).message
  }
}

check('legacy bad zones fall back to UTC and duplicate offsets only remind once',
  await as(null, 'select user_id, offset_minutes from due_reminders() order by user_id', [], 'service_role'),
  [{ user_id: A, offset_minutes: 60 }, { user_id: B, offset_minutes: 60 }])
check('invalid new zones are refused', String(await as(A, "update user_settings set timezone = 'Unknown/Zone'")).includes('Invalid reminder time zone'))
check('offsets are canonicalized on write', await as(A, "update user_settings set timezone = 'America/Toronto', reminder_offsets = '{60,30,60}' returning reminder_offsets"),
  [{ reminder_offsets: [30, 60] }])
for (const offset of ['{31}', '{30,NULL}']) {
  check('unsupported reminder offsets are refused', String(await as(A, 'update user_settings set reminder_offsets = $1', [offset])).includes('Invalid reminder offsets'))
}

const endpoints = ['https://fcm.googleapis.com/send', 'https://updates.push.services.mozilla.com/send',
  'https://push.services.mozilla.com/send', 'https://web.push.apple.com/send', 'https://wns2-east.notify.windows.com:443/send',
  'https://fcm.googleapis.com.unknown.test/send', 'https://' + 'member' + '@fcm.googleapis.com/send',
  'https://fcm.googleapis.com:444/send', 'http://fcm.googleapis.com/send']
const save = (endpoint: string) =>
  as(A, "insert into push_subscriptions (endpoint, p256dh, auth) values ($1, 'key', 'proof') returning endpoint", [endpoint])
for (const endpoint of endpoints.slice(0, 5)) check('supported push endpoint saves', await save(endpoint), [{ endpoint }])
for (const endpoint of endpoints.slice(5)) check('unsupported push endpoint is refused', String(await save(endpoint)).includes('push_endpoint_allowed'))
check('legacy push endpoints stay stored', await as(A, 'select endpoint from push_subscriptions where endpoint = $1', ['https://unknown.test/legacy']),
  [{ endpoint: 'https://unknown.test/legacy' }])
check('clients cannot claim a test push directly', String(await as(A, 'select claim_test_push($1)', [A])).includes('denied'))
const claim = (user: string) => as(null, 'select claim_test_push($1) as allowed', [user], 'service_role')
check('test push cooldown is per account', [await claim(A), await claim(A), await claim(B)],
  [[{ allowed: true }], [{ allowed: false }], [{ allowed: true }]])
await db.query("update test_push_cooldowns set last_sent = now() - interval '1 minute' where user_id = $1", [A])
check('a test push works again after a minute', await claim(A), [{ allowed: true }])

const tasks = (await db.query<{ id: number }>('select id from tasks order by user_id')).rows
const complete = (taskId: number | null) => as(A, "insert into task_completions (task_id, title) values ($1, 'Task') returning task_id", [taskId])
check('history accepts owned and detached completions', [await complete(tasks[0].id), await complete(null)],
  [[{ task_id: tasks[0].id }], [{ task_id: null }]])
check('history refuses other task owners', String(await complete(tasks[1].id)).includes('row-level security'))
check('history checks changes to an existing completion too',
  String(await as(A, 'update task_completions set task_id = $1', [tasks[1].id])).includes('row-level security'))
await as(A, 'delete from tasks where id = $1', [tasks[0].id])
check('task deletion still keeps completion history', await as(A, 'select task_id from task_completions order by id'),
  [{ task_id: null }, { task_id: null }])

const admin = readFileSync('scripts/admin/remove-account-brain.sql', 'utf8').replace(":'user_id'", `'${A}'`)
const setup = admin.slice(admin.indexOf('begin;'), admin.indexOf('\\if :apply'))
const applyRemoval = admin.slice(admin.indexOf('  delete from auth.users'), admin.indexOf('\\else\n  rollback;'))
await db.exec(setup + 'rollback;')
check('Brain removal dry run leaves the account in place', (await db.query('select id from auth.users where id = $1', [A])).rows, [{ id: A }])
await db.exec(setup + applyRemoval)
await db.exec(setup + applyRemoval)
check('Brain removal clears the target and keeps the other user', (await db.query('select id from auth.users')).rows, [{ id: B }])
await db.close()
