// Runs the real Body schema in a throwaway in-memory Postgres with two made-up people.
import { PGlite } from '@electric-sql/pglite'
import { readFileSync } from 'node:fs'
import { check } from './check'

const A = '00000000-0000-4000-8000-00000000000a'
const B = '00000000-0000-4000-8000-00000000000b'
const C = '00000000-0000-4000-8000-00000000000c'
const db = new PGlite()
await db.exec('create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;')
for (const file of ['001_init', '002_ai_leases']) await db.exec(readFileSync(`supabase/body/${file}.sql`, 'utf8'))

type Row = Record<string, unknown>
/** Run as one signed-in person, the way PostgREST does. Returns rows, or the error text. */
async function as(user: string | null, sql: string, params: unknown[] = []): Promise<Row[] | string> {
  try {
    return await db.transaction(async (tx) => {
      await tx.query(`select set_config('request.jwt.claims', $1, true)`, [user ? JSON.stringify({ sub: user }) : ''])
      await tx.exec(`set local role ${user ? 'authenticated' : 'anon'}`)
      return (await tx.query<Row>(sql, params)).rows
    })
  } catch (e) {
    return (e as Error).message
  }
}
const put = (user: string, kind: string, id: string, data: object, at = '2026-12-01T10:00:00Z', owner?: string) =>
  as(user, `insert into records (kind, id, data, updated_at${owner ? ', user_id' : ''}) values ($1, $2, $3, $4${owner ? ', $5' : ''})
    on conflict (user_id, kind, id) do update set data = excluded.data, updated_at = excluded.updated_at`,
    [kind, id, JSON.stringify(data), at, ...(owner ? [owner] : [])])
const refused = (r: Row[] | string) => typeof r === 'string' && /denied|violates row-level/.test(r)

await put(A, 'workout', 'w1', { name: 'Leg day', date: '2026-12-01', finishedAt: '2026-12-01T11:00:00Z', feel: 'rough' })
await put(A, 'workout', 'w2', { name: 'Still open', date: '2026-12-02', finishedAt: null })
await put(A, 'reading', 'r1', { site: 'weight', value: 190 })
await put(A, 'review', 'v1', { reason: 'tired' })
check('people see their own records', ((await as(A, 'select * from records')) as Row[]).length, 4)
check('another account sees none of them', await as(B, 'select * from records'), [])
check('signed out: refused', refused(await as(null, 'select * from records')))
check('writing as someone else: refused', refused(await put(B, 'reading', 'x', {}, undefined, A)))
await as(B, `update records set data = '{}' where user_id = '${A}'`)
check('changing someone else’s record does nothing',
  ((await as(A, `select data from records where id = 'r1'`)) as Row[])[0].data, { site: 'weight', value: 190 })
check('deleting rows outright: refused', refused(await as(A, 'delete from records')))
check('the same id in two accounts is fine', await put(B, 'reading', 'r1', { site: 'weight', value: 140 }), [])
check('unknown kinds: refused', /check constraint/.test(String(await put(A, 'labs', 'l1', {}))))

await put(A, 'reading', 'r1', { value: 1 }, '2026-11-01T10:00:00Z')
check('an older edit arriving late is ignored',
  (((await as(A, `select data from records where id = 'r1'`)) as Row[])[0].data as Row).value, 190)
await put(A, 'reading', 'r1', { value: 188 }, '2026-12-02T10:00:00Z')
const newest = (await as(A, 'select id, seq from records order by seq desc limit 1')) as Row[]
check('a newer edit wins and moves to the front of the queue', newest[0].id, 'r1')
await put(A, 'reading', 'future', { value: 1 }, '2099-01-01T00:00:00Z')
check('a fast clock can’t lock a record',
  ((await as(A, `select updated_at < now() + interval '6 minutes' as ok from records where id = 'future'`)) as Row[])[0].ok, true)

const shared = (viewer: string, owner: string) => as(viewer, 'select * from shared_workouts($1)', [owner])
check('no sharing: nothing to see', await shared(B, A), [])
const code = ((await as(A, `select create_share_code('Alex') as code`)) as Row[])[0].code
check('a code alone shares nothing', await shared(B, A), [])
check('your own code doesn’t work on you', String(await as(A, 'select accept_share_code($1, $2)', [code, 'Alex'])).includes('wrong or has expired'))
check('a wrong code is refused', String(await as(B, `select accept_share_code('NOPE', 'Sam')`)).includes('wrong or has expired'))
await as(B, 'select accept_share_code($1, $2)', [code, 'Sam'])
check('both agreed: finished workouts only, without how it felt', await shared(B, A),
  [{ id: 'w1', workout: { date: '2026-12-01', name: 'Leg day', sets: [], finishedAt: '2026-12-01T11:00:00Z' } }])
check('sharing still hides body data and reasons',
  ((await as(B, 'select kind from records')) as Row[]).map((r) => r.kind), ['reading'])
check('a code works once', String(await as(C, 'select accept_share_code($1, $2)', [code, 'Eve'])).includes('wrong or has expired'))
check('a third person sees nothing', [await shared(C, A), await as(C, 'select * from shares')], [[], []])
check('codes can’t be listed', refused(await as(C, 'select * from share_codes')))
check('nobody can add a share by hand', refused(await as(C, `insert into shares values ('${A}', '${C}', 'x')`)))
await as(B, 'select stop_sharing($1)', [A])
check('either person can stop it for both', [await shared(B, A), await shared(A, B)], [[], []])
check('the app can’t erase accounts', refused(await as(A, `select erase_user('${B}')`)))
await db.query('select erase_user($1)', [A])
check('erasing an account leaves nothing', (await db.query<Row>(`select count(*)::int as n from records where user_id = '${A}'`)).rows[0].n, 0)

const claim = async (lease: string) => (await db.query<Row>(`select claim_body_ai_lease('${B}', '${lease}') as ok`)).rows[0].ok
check('AI: one request at a time per person', [await claim(A), await claim(C)], [true, false])
await db.query(`select release_body_ai_lease('${B}', '${A}')`)
check('AI: free again after it finishes', await claim(C), true)
check('AI: people can’t touch the lock', refused(await as(A, `select claim_body_ai_lease('${A}', '${A}')`)))

const push = (user: string, id: string, hours: number, updated_at: string) => as(user,
  'select id, data from sync_records($1)', [JSON.stringify([{ kind: 'sleep', id, data: { hours }, updated_at, deleted: false }])])
check('sync acknowledges the server winner even when it rejects a stale edit', [
  await push(B, 'night', 8, '2025-12-19T09:00:00Z'),
  await push(B, 'night', 6, '2025-12-18T09:00:00Z'),
], [[{ id: 'night', data: { hours: 8 } }], [{ id: 'night', data: { hours: 8 } }]])
check('separate accounts sync independently',
  await push(C, 'night', 5, '2025-12-18T09:00:00Z'), [{ id: 'night', data: { hours: 5 } }])

await db.query('select erase_user($1)', [B])
check('account removal also releases the AI lease', await claim(A), true)
const register = (user: string) => as(user,
  "select register_push_device('https://push.example/device', 'public-key', 'proof-of-ownership')")
check('an existing push endpoint can be registered to the current account', [await register(A), await register(C)],
  [[{ register_push_device: '' }], [{ register_push_device: '' }]])
check('the previous account stops receiving notifications on that endpoint',
  [await as(A, 'select endpoint from push_subscriptions'), await as(C, 'select endpoint from push_subscriptions')],
  [[], [{ endpoint: 'https://push.example/device' }]])

const invite = async (user: string, name: string) =>
  ((await as(user, 'select create_share_code($1) as code', [name])) as Row[])[0].code
await as(B, 'select accept_share_code($1, $2)', [await invite(A, 'Alex'), 'Sam'])
const outstanding = await invite(A, 'Alex')
await as(A, 'select stop_sharing($1)', [B])
check('stopping sharing also revokes your outstanding invitation',
  String(await as(B, 'select accept_share_code($1, $2)', [outstanding, 'Sam'])).includes('wrong or has expired'))
