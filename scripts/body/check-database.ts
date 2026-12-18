// Runs the real Body schema in a throwaway in-memory Postgres with made-up people.
import { PGlite } from '@electric-sql/pglite'
import { readFileSync, readdirSync } from 'node:fs'
import { isDeepStrictEqual } from 'node:util'
import { check } from './check'

const A = '00000000-0000-4000-8000-00000000000a'
const B = '00000000-0000-4000-8000-00000000000b'
const C = '00000000-0000-4000-8000-00000000000c'
const D = '00000000-0000-4000-8000-00000000000d'
const E = '00000000-0000-4000-8000-00000000000e'
const db = new PGlite()
await db.exec('create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;')
const apply = (file: string) => db.exec(readFileSync(`supabase/body/${file}`, 'utf8'))
for (const file of ['001_init.sql', '002_ai_leases.sql']) await apply(file)

const day = '2026-12-01'
const at = `${day}T10:00:00Z`
const item = { exerciseId: 'leg-press', sets: 2, reps: 8 }
const set = { id: 'set-1', exerciseId: 'leg-press', weight: null, unit: 'kg', reps: 8, repsLeft: null, at }
const workout = { name: 'Leg day', date: day, startedAt: at, finishedAt: at, kind: 'full', routineId: 'starter',
  warmupDone: true, warmupMinutes: 5, items: [item], sets: [set], feel: 'rough' }
const sleep = { date: day, hours: 8, quality: 4 }
const reading = (value: number) => ({ site: 'weight', value, unit: 'lb', date: day })

// Load old rows before installing the new checks, including a share created
// by the previous app and a legacy workout with partial nested data.
const legacy = [
  ['workout', 'w1', { ...workout, items: [{ ...item, extra: 'private' }, { exerciseId: 42 }], sets: [{ ...set, extra: 'private' }, null] }],
  ['workout', 'w2', { ...workout, finishedAt: null }],
  ['workout', 'w3', { ...workout, name: {} }],
  ['workout', 'w4', { ...workout, finishedAt: 'unknown' }],
  ['reading', 'r1', reading(190)],
  ['review', 'v1', { reason: 'tired' }],
] as const
for (const [kind, id, data] of legacy) {
  await db.query('insert into records (user_id, kind, id, data, updated_at) values ($1, $2, $3, $4, $5)', [A, kind, id, JSON.stringify(data), at])
}
await db.query('insert into share_codes (code, owner_id, owner_name) values ($1, $2, $3)', ['1356789ACE', A, 'Alex'])
await db.query("insert into push_subscriptions values ('https://unknown.test/device', $1, 'key', 'proof')", [A])
for (const file of readdirSync('supabase/body').filter((name) => /^00[3-9]_.*\.sql$/.test(name)).sort()) {
  await apply(file)
  await apply(file)
}

type Row = Record<string, unknown>
const checkJson = (name: string, actual: unknown, expected: unknown) =>
  check(name, isDeepStrictEqual(actual, expected) ? expected : actual, expected)
/** Use the same role and claims as PostgREST. */
async function as(user: string | null, sql: string, params: unknown[] = [], role = user ? 'authenticated' : 'anon'): Promise<Row[] | string> {
  try {
    return await db.transaction(async (tx) => {
      await tx.query("select set_config('request.jwt.claims', $1, true)", [user ? JSON.stringify({ sub: user }) : ''])
      await tx.exec(`set local role ${role}`)
      return (await tx.query<Row>(sql, params)).rows
    })
  } catch (error) {
    return (error as Error).message
  }
}
const row = (kind: string, id: string, data: object, updated_at = at, deleted = false) => ({ kind, id, data, updated_at, deleted })
const sync = (user: string, rows: unknown[]) => as(user, 'select id, data from sync_records($1)', [JSON.stringify(rows)])
const refused = (r: Row[] | string) => typeof r === 'string' && /denied|violates row-level/.test(r)

check('people see their own legacy records', ((await as(A, 'select * from records')) as Row[]).length, legacy.length)
check('another account sees none of them', await as(B, 'select * from records'), [])
check('signed out: refused', refused(await as(null, 'select * from records')))
check('direct inserts, updates and deletes do not bypass sync', [
  await as(B, 'insert into records (user_id, kind, id, data, updated_at) values ($1, $2, $3, $4, $5)', [B, 'sleep', 'x', sleep, at]),
  await as(A, "update records set data = '{}'"),
  await as(A, 'delete from records'),
].every(refused))
checkJson('RPC confines records to the caller', await sync(B, [{ ...row('reading', 'r1', reading(140)), user_id: A }]),
  [{ id: 'r1', data: reading(140) }])
checkJson('same ID still belongs independently to each account', await as(A, "select data from records where id = 'r1'"), [{ data: reading(190) }])
check('unknown kinds are refused', String(await sync(A, [row('labs', 'l1', {})])).includes('Invalid sync record'))

checkJson('an older edit arriving late is acknowledged', await sync(A, [row('reading', 'r1', reading(1), '2026-11-01T10:00:00Z')]),
  [{ id: 'r1', data: reading(190) }])
await sync(A, [row('reading', 'r1', reading(188), '2026-12-02T10:00:00Z')])
const newest = (await as(A, 'select id, seq from records order by seq desc limit 1')) as Row[]
check('a newer edit wins and moves to the front of the queue', newest[0].id, 'r1')
await sync(A, [row('reading', 'future', reading(1), '2099-01-01T00:00:00Z')])
check('a fast clock can’t lock a record', await as(A, "select updated_at < now() + interval '6 minutes' as ok from records where id = 'future'"), [{ ok: true }])

const shared = (viewer: string, owner: string) => as(viewer, 'select * from shared_workouts($1)', [owner])
const invite = async (user: string, name: string) =>
  ((await as(user, 'select create_share_code($1) as code', [name])) as Row[])[0].code as string
const accept = (user: string, code: string, name: string) => as(user,
  "select request.answer, current_setting('response.status', true) as status from (select accept_share_code($1, $2) as answer offset 0) request", [code, name])
const wrong = { message: 'that code is wrong or has expired' }
check('no sharing: nothing to see', await shared(B, A), [])
check('existing invitation still works', await accept(B, '1356789ACE', 'Sam'), [{ answer: 'Alex', status: null }])
const { feel: _feel, ...sharedWorkout } = workout
checkJson('both agreed: only finished, renderable workouts and typed nested fields are shared', await shared(B, A),
  [{ id: 'w1', workout: sharedWorkout }])
check('sharing still hides body data and reasons',
  ((await as(B, 'select kind from records')) as Row[]).map((r) => r.kind), ['reading'])
check('the old code also works only once', await accept(C, '1356789ACE', 'Eve'), [{ answer: wrong, status: '400' }])
check('a third person sees nothing', [await shared(C, A), await as(C, 'select * from shares')], [[], []])
check('codes can’t be listed', refused(await as(C, 'select * from share_codes')))
check('nobody can add a share by hand', refused(await as(C, 'insert into shares values ($1, $2, $3)', [A, C, 'Eve'])))
await as(B, 'select stop_sharing($1)', [A])
check('either person can stop it for both', [await shared(B, A), await shared(A, B)], [[], []])

const code = await invite(A, 'Alex')
check('new code fits the 12-character input and uses the 32-character alphabet', /^[23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{12}$/.test(code))
check('your own code doesn’t work on you', await accept(A, code, 'Alex'), [{ answer: wrong, status: '400' }])
for (let i = 0; i < 10; i++) check('wrong invitation counted', await accept(D, 'INVALID', 'Dev'), [{ answer: wrong, status: '400' }])
check('the rolling hour blocks further attempts for that account', await accept(D, code, 'Dev'), [{ answer: wrong, status: '429' }])
check('another person can still use their own invitation', await accept(B, code.toLowerCase(), 'Sam'), [{ answer: 'Alex', status: '' }])
const outstanding = await invite(A, 'Alex')
await as(A, 'select stop_sharing($1)', [B])
check('stopping sharing also revokes your outstanding invitation', await accept(B, outstanding, 'Sam'), [{ answer: wrong, status: '400' }])
await db.query("update share_code_failures set failed_at = array[now() - interval '61 minutes'] where user_id = $1", [D])
check('after the rolling window a valid invitation works', await accept(D, await invite(A, 'Alex'), 'Dev'), [{ answer: 'Alex', status: '' }])

const claim = async (user: string, lease: string) => await as(null, 'select claim_body_ai_lease($1, $2) as ok', [user, lease], 'service_role')
const release = (user: string, lease: string) => as(null, 'select release_body_ai_lease($1, $2)', [user, lease], 'service_role')
const yes = [{ ok: true }]
const no = [{ ok: false }]
check('AI: one per person and two jobs across the model', [await claim(B, A), await claim(B, C), await claim(C, C), await claim(D, D)],
  [yes, no, yes, no])
await release(B, C)
check('AI: a different lease ID cannot release the claim', await claim(B, C), no)
await release(B, A)
check('AI: a successful completion frees capacity', await claim(D, D), yes)
await db.query("update body_ai_leases set expires_at = now() - interval '1 minute' where user_id = $1", [D])
check('AI: expired jobs free capacity', await claim(B, C), yes)
await release(B, C)
await release(C, C)
for (let i = 0; i < 4; i++) {
  check('AI: admitted work can finish and free a slot', await claim(B, A), yes)
  await release(B, A)
}
check('AI: seventh start in an hour waits', await claim(B, C), no)
await db.query("update body_ai_starts set started_at[1] = now() - interval '61 minutes' where user_id = $1", [B])
check('AI: starts become available again over time', await claim(B, A), yes)
check('AI: the client can’t claim leases directly', refused(await as(A, 'select claim_body_ai_lease($1, $2)', [A, A])))

const food = { name: 'Toast', portion: '1 slice', calories: 80, protein: null, estimated: false }
const payloads = [
  row('profile', 'profile', { goal: 'habit', goalNote: '', weeklyTarget: 3, likelyDays: [1, 3, 5], likelyTime: '',
    birthday: '1990-01-01', gender: '', bodyModel: 'male', heightCm: 172, weightUnit: 'lb', lengthUnit: 'in', safetyFlag: false, completedAt: at }),
  row('routine', 'routine', { name: 'Leg day', warmupMinutes: 5, items: [item], short: { warmupMinutes: 2, items: [item] }, source: 'custom', active: true }),
  row('workout', 'workout', { ...workout, finishedAt: null }),
  row('reading', 'reading', reading(140)),
  row('sleep', 'sleep', sleep),
  row('meal', 'meal', { name: 'Breakfast', date: day, at, items: [food], source: 'manual' }),
  row('savedMeal', 'savedMeal', { name: 'Breakfast', items: [food] }),
  row('supplement', 'supplement', { name: 'Vitamin D', amount: '1 pill', date: day }),
  row('review', day, { weekStart: day, reason: null, note: '', reasonDone: false, suggestions: [] }),
]
check('current app records of all kinds still sync', (await sync(E, payloads) as Row[]).length, payloads.length)
for (const record of payloads) {
  check(`${record.kind} refuses missing fields`, String(await sync(E, [{ ...record, id: 'incomplete', data: {} }])).includes('Invalid fields'))
}
check('nested workout and meal fields are checked', [
  await sync(E, [row('workout', 'invalid', { ...workout, sets: [{ ...set, exerciseId: 1 }] })]),
  await sync(E, [row('savedMeal', 'invalid', { name: 'Toast', items: [{ ...food, calories: 'many' }] })]),
].every((result) => String(result).includes('Invalid fields')))
check('delivery timestamps and deletion markers require valid types', [
  await sync(E, [{ ...row('sleep', 'invalid', sleep), deleted: 'false' }]),
  await sync(E, [row('sleep', 'invalid', sleep, 'infinity')]),
].every((result) => String(result).includes('Invalid sync record')))
check('a date needs to be a real calendar day', String(await sync(E, [row('reading', 'invalid', { ...reading(1), date: '2026-02-30' })])).includes('Invalid fields'))
checkJson('both tombstone payload versions sync', await sync(E, [
  row('reading', 'reading', {}, '2026-12-02T10:00:00Z', true), row('meal', 'meal', payloads[5].data, '2026-12-02T10:00:00Z', true),
]), [{ id: 'reading', data: {} }, { id: 'meal', data: payloads[5].data }])
check('sync acknowledges the server winner for an older sleep record', await sync(E, [row('sleep', 'sleep', { ...sleep, hours: 6 }, '2025-12-18T09:00:00Z')]),
  [{ id: 'sleep', data: sleep }])

const batch = Array.from({ length: 500 }, (_, i) => row('workout', `batch-${i}`, { ...workout, sets: Array.from({ length: 20 }, () => set) }))
check('a full 500-workout offline page with 20 logged sets each fits', (await sync(C, batch) as Row[]).length, 500)
check('501 rows return a clear error', String(await sync(C, [...batch, row('sleep', 'extra', sleep)])).includes('500 records'))
const large = Array.from({ length: 41 }, (_, i) => row('sleep', `large-${i}`, { ...sleep, extra: 'a'.repeat(50_000) }))
check('2 MB payload cap returns a clear error', String(await sync(C, large)).includes('2 MB'))
check('an invalid record rejects the entire page', String(await sync(C, [row('sleep', 'valid', sleep), row('sleep', 'invalid', {})])).includes('Invalid fields'))
check('quota and validation are atomic', await as(C, "select count(*)::int as n from records"), [{ n: 500 }])

await db.query(`insert into records (user_id, kind, id, data, updated_at)
  select $1, 'sleep', 'count-' || n, $2::jsonb, $3 from generate_series(1, 20000) n`, [D, JSON.stringify(sleep), at])
check('20,000 record quota rejects additional records', String(await sync(D, [row('sleep', 'extra', sleep)])).includes('20,000 records'))
check('editing a record at the count limit still works',
  await sync(D, [row('sleep', 'count-1', { ...sleep, hours: 7 }, '2026-12-02T10:00:00Z')]), [{ id: 'count-1', data: { ...sleep, hours: 7 } }])
await db.query(`insert into records (user_id, kind, id, data, updated_at)
  select $1, 'sleep', 'bytes-' || n, jsonb_build_object('note', repeat('a', 49900)), $2 from generate_series(1, 500) n`, [B, at])
check('25 MB quota counts uncompressed record data', String(await sync(B, [row('sleep', 'extra', { ...sleep, extra: 'a'.repeat(20_000) })])).includes('25 MB'))
check('the same record still syncs independently for another account', await sync(C, [row('sleep', 'extra', sleep)]), [{ id: 'extra', data: sleep }])

const register = (user: string, endpoint: string) => as(user, "select register_push_device($1, 'key', 'proof')", [endpoint])
const endpoint = 'https://web.push.apple.com/device'
check('an existing supported endpoint can be registered to the current account', [await register(A, endpoint), await register(C, endpoint)],
  [[{ register_push_device: '' }], [{ register_push_device: '' }]])
check('the previous account retains only its legacy unsupported endpoint',
  [await as(A, 'select endpoint from push_subscriptions'), await as(C, 'select endpoint from push_subscriptions')],
  [[{ endpoint: 'https://unknown.test/device' }], [{ endpoint }]])
check('new unsupported endpoints are refused', String(await register(C, 'https://unknown.test/new')).includes('push_endpoint_allowed'))
check('Body also refuses invalid time zones', String(await as(A, "insert into reminder_settings (timezone) values ('Unknown/Zone')")).includes('Invalid reminder time zone'))
check('the app can’t erase accounts', refused(await as(A, 'select erase_user($1)', [B])))

const admin = readFileSync('scripts/admin/remove-account-body.sql', 'utf8').replace(":'user_id'", `'${B}'`)
const setup = admin.slice(admin.indexOf('begin;'), admin.indexOf('\\if :apply'))
const applyRemoval = admin.slice(admin.indexOf('  select public.erase_user'), admin.indexOf('\\else\n  rollback;'))
await db.exec(setup + 'rollback;')
check('Body removal dry run retains the lease', await claim(B, C), no)
await db.exec(setup + applyRemoval)
await db.exec(setup + applyRemoval)
check('Body removal releases the lease and clears its rate budget', await claim(B, C), yes)
check('Body removal preserves other accounts', await as(E, "select count(*)::int as n from records"), [{ n: 9 }])
await db.close()
