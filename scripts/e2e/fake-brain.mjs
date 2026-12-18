// Brain's tables, as simple as they can be: enough of PostgREST to save, filter and sort.
// Made-up data only. Every test starts from reset().
const now = () => new Date().toISOString()
export const SMALL = () => ({
  tasks: [{ id: 1, title: 'Water the test plant', created_at: '2026-12-01T12:00:00Z' }],
  habits: [{ id: 1, name: 'Test habit', color: 'brand', target_per_week: 7, archived: false, created_at: '2026-12-01T12:00:00Z', sort_order: 0 }],
  habit_entries: [], task_completions: [], push_subscriptions: [],
  user_settings: [{ reminder_offsets: [60], default_due_time: '09:00:00', timezone: Intl.DateTimeFormat().resolvedOptions().timeZone }],
})
const TASK = { notes: '', done: false, priority: 'none', due_date: null, due_time: null, repeat_every: null, repeat_unit: null, completed_at: null, sort_order: 0 }
const DEFAULTS = {
  tasks: () => ({ ...TASK, created_at: now() }), habits: () => ({ color: 'brand', target_per_week: 7, archived: false, created_at: now(), sort_order: 0 }),
  task_completions: () => ({ completed_at: now() }),
}
export const brainServer = { tables: {}, next: 1000, reset(data = SMALL()) {
  this.tables = structuredClone(data)
  this.tables.tasks = this.tables.tasks.map((t) => ({ ...TASK, ...t }))
  this.next = 1000
} }
brainServer.reset()

const test = { eq: (a, b) => String(a) === b, lt: (a, b) => String(a) < b, gt: (a, b) => String(a) > b, gte: (a, b) => String(a) >= b, lte: (a, b) => String(a) <= b }
const OWN = new Set(['select', 'order', 'limit', 'offset', 'on_conflict', 'columns'])

/** Answers a /rest/v1 request, or returns false for a table it doesn't know. */
export async function brainApi(req, url, res) {
  const name = url.pathname.replace('/rest/v1/', ''), db = brainServer.tables
  if (!Object.hasOwn(db, name)) return false
  let raw = ''
  for await (const part of req) raw += part
  const body = raw ? JSON.parse(raw) : null
  const filters = [...url.searchParams].filter(([k]) => !OWN.has(k)).map(([k, v]) => { const i = v.indexOf('.'); return [k, v.slice(0, i), v.slice(i + 1)] })
  const hits = (row) => filters.every(([k, op, v]) => test[op]?.(row[k], v))
  let rows
  if (req.method === 'POST') {
    const keys = url.searchParams.get('on_conflict')?.split(',') ?? (name === 'user_settings' ? [] : ['id'])
    rows = [body].flat().map((sent) => {
      const same = /resolution/.test(req.headers.prefer ?? '') && db[name].find((row) => keys.every((k) => row[k] === sent[k]))
      if (same) return Object.assign(same, sent)
      const row = { id: brainServer.next++, ...DEFAULTS[name]?.(), ...sent }
      db[name].push(row)
      return row
    })
  } else if (req.method === 'PATCH') {
    rows = db[name].filter(hits)
    for (const row of rows) {
      // The same trigger as the real database.
      if (name === 'tasks' && 'done' in body && body.done !== row.done) row.completed_at = body.done ? now() : null
      Object.assign(row, body)
    }
  } else if (req.method === 'DELETE') {
    rows = db[name].filter(hits)
    db[name] = db[name].filter((row) => !hits(row))
    if (name === 'habits') db.habit_entries = db.habit_entries.filter((e) => !rows.some((h) => h.id === e.habit_id))
    if (name === 'tasks') for (const c of db.task_completions) if (rows.some((t) => t.id === c.task_id)) c.task_id = null
  } else {
    rows = db[name].filter(hits)
    for (const part of (url.searchParams.getAll('order').join(',') || '').split(',').filter(Boolean).reverse()) {
      const [key, way] = part.split('.')
      rows = [...rows].sort((a, b) => (a[key] < b[key] ? -1 : a[key] > b[key] ? 1 : 0) * (way === 'desc' ? -1 : 1))
    }
    const total = rows.length
    if (url.searchParams.has('limit')) rows = rows.slice(0, Number(url.searchParams.get('limit')))
    res.setHeader('content-range', `0-${Math.max(0, rows.length - 1)}/${total}`)
    res.setHeader('access-control-expose-headers', 'content-range')
  }
  res.setHeader('content-type', 'application/json')
  if (/vnd.pgrst.object/.test(req.headers.accept ?? '')) {
    if (rows.length !== 1) return res.writeHead(406).end(JSON.stringify({ code: 'PGRST116', details: `The result contains ${rows.length} rows`, message: 'Not a single row' })), true
    return res.end(JSON.stringify(rows[0])), true
  }
  if (req.method !== 'GET' && req.method !== 'HEAD' && !/return=representation/.test(req.headers.prefer ?? '')) return res.writeHead(204).end(), true
  res.end(JSON.stringify(rows))
  return true
}
