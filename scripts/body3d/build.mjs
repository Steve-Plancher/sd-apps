// Builds public/body/model/{male,female}.glb and src/body/data/rings.json.
// Only needed when the 3D bodies change. In an empty folder, install @gltf-transform/core, /extensions,
// /functions and meshoptimizer, clone github.com/MervinR07/open-anatomy-3d (as oa) and
// github.com/Charleeh/ecorche (as ec) into $VENDOR, copy this file there and run it with REPO set.
//
// Open Anatomy 3D gives skin, bones and most muscles. Écorché adds lats, abs, and separate biceps and
// triceps. Both descend from BodyParts3D, so on the male they need only a shift; for the female they are
// warped with a spline fitted to the structures both Open Anatomy bodies share.
import { Document, NodeIO } from '@gltf-transform/core'
import { ALL_EXTENSIONS } from '@gltf-transform/extensions'
import { meshopt } from '@gltf-transform/functions'
import { MeshoptDecoder, MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer'
import { mkdirSync, statSync, writeFileSync } from 'node:fs'

const { VENDOR, REPO } = process.env
await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready, MeshoptSimplifier.ready])
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder })

const FROM_OA = {
  chest: ['chest_muscles'], shoulders: ['deltoid'], forearms: ['forearm_muscles'],
  upper_back: ['trapezius', 'rotator_cuff', 'shoulder_muscles'], lower_back: ['back_muscles'], glutes: ['gluteal'],
  quads: ['quadriceps'], hamstrings: ['hamstrings'], adductors: ['adductors'], calves: ['calf'],
  other: ['neck_muscles', 'foot_muscles', 'shin_muscles', 'hand_muscles', 'iliopsoas', 'intercostals'],
}
const FROM_EC = {
  lats: /latissimus dorsi/i, abs: /rectus abdominis|external oblique/i,
  biceps: /biceps brachii|brachialis|coracobrachialis/i, triceps: /triceps brachii|anconeus/i,
}
const BUDGET = { skin: 60000, skeleton: 42000, abs: 26000, lats: 16000, other: 16000, default: 11000 }

/** Every named structure as plain world-space triangles. */
function structures(doc, nameOf) {
  const out = new Map()
  const visit = (node, inherited) => {
    const name = nameOf(node) ?? inherited
    const mesh = node.getMesh()
    if (mesh && name) {
      const m = node.getWorldMatrix()
      for (const prim of mesh.listPrimitives()) {
        const pos = prim.getAttribute('POSITION'), v = [0, 0, 0]
        const entry = out.get(name) ?? { p: [], i: [] }
        const base = entry.p.length / 3
        for (let k = 0; k < pos.getCount(); k++) {
          pos.getElement(k, v)
          for (let r = 0; r < 3; r++) entry.p.push(m[r] * v[0] + m[4 + r] * v[1] + m[8 + r] * v[2] + m[12 + r])
        }
        for (const x of prim.getIndices().getArray()) entry.i.push(base + x)
        out.set(name, entry)
      }
    }
    for (const c of node.listChildren()) visit(c, name)
  }
  for (const n of doc.getRoot().listScenes()[0].listChildren()) visit(n)
  return out
}
const box = (p) => {
  const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]
  for (let k = 0; k < p.length; k++) { lo[k % 3] = Math.min(lo[k % 3], p[k]); hi[k % 3] = Math.max(hi[k % 3], p[k]) }
  return { lo, hi }
}
const merge = (parts) => {
  const out = { p: [], i: [] }
  for (const part of parts.filter(Boolean)) {
    const base = out.p.length / 3
    for (const x of part.p) out.p.push(x)
    for (const x of part.i) out.i.push(base + x)
  }
  return out
}

/** Join vertices at the same place, thin to a budget, and add smooth normals. */
function finish({ p, i }, budget) {
  const ids = new Map(), P = [], remap = []
  for (let k = 0; k < p.length; k += 3) {
    const key = `${Math.round(p[k] * 2e4)},${Math.round(p[k + 1] * 2e4)},${Math.round(p[k + 2] * 2e4)}`
    if (!ids.has(key)) { ids.set(key, P.length / 3); P.push(p[k], p[k + 1], p[k + 2]) }
    remap.push(ids.get(key))
  }
  let I = []
  for (let k = 0; k < i.length; k += 3) {
    const [a, b, c] = [remap[i[k]], remap[i[k + 1]], remap[i[k + 2]]]
    if (a !== b && b !== c && a !== c) I.push(a, b, c)
  }
  if (I.length / 3 > budget) {
    I = Array.from(MeshoptSimplifier.simplify(new Uint32Array(I), new Float32Array(P), 3, budget * 3, 0.05)[0])
  }
  const used = new Map(), pos = []
  const idx = I.map((v) => {
    if (!used.has(v)) { used.set(v, pos.length / 3); pos.push(P[v * 3], P[v * 3 + 1], P[v * 3 + 2]) }
    return used.get(v)
  })
  const n = new Float32Array(pos.length)
  for (let k = 0; k < idx.length; k += 3) {
    const [a, b, c] = [idx[k] * 3, idx[k + 1] * 3, idx[k + 2] * 3]
    const u = [0, 1, 2].map((r) => pos[b + r] - pos[a + r]), w = [0, 1, 2].map((r) => pos[c + r] - pos[a + r])
    const f = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]]
    for (const q of [a, b, c]) for (let r = 0; r < 3; r++) n[q + r] += f[r]
  }
  for (let k = 0; k < n.length; k += 3) {
    const l = Math.hypot(n[k], n[k + 1], n[k + 2]) || 1
    n[k] /= l; n[k + 1] /= l; n[k + 2] /= l
  }
  return { pos: new Float32Array(pos), nor: n, idx: new Uint32Array(idx) }
}

/** Smoothed 3D spline (kernel r) taking landmarks `a` to `b`. */
function spline(a, b, smooth = 0.002) {
  const n = a.length, N = n + 4
  const M = Array.from({ length: N }, () => new Float64Array(N + 3))
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) M[r][c] = Math.hypot(a[r][0] - a[c][0], a[r][1] - a[c][1], a[r][2] - a[c][2])
    M[r][r] -= smooth
    const row = [1, ...a[r]]
    for (let c = 0; c < 4; c++) { M[r][n + c] = row[c]; M[n + c][r] = row[c] }
    for (let c = 0; c < 3; c++) M[r][N + c] = b[r][c]
  }
  for (let c = 0; c < N; c++) {
    let best = c
    for (let r = c + 1; r < N; r++) if (Math.abs(M[r][c]) > Math.abs(M[best][c])) best = r
    ;[M[c], M[best]] = [M[best], M[c]]
    for (let r = 0; r < N; r++) {
      if (r === c || !M[r][c]) continue
      const f = M[r][c] / M[c][c]
      for (let k = c; k < N + 3; k++) M[r][k] -= f * M[c][k]
    }
  }
  const W = M.map((row, r) => [0, 1, 2].map((c) => row[N + c] / row[r]))
  return (x, y, z) => {
    const out = [0, 1, 2].map((c) => W[n][c] + W[n + 1][c] * x + W[n + 2][c] * y + W[n + 3][c] * z)
    for (let k = 0; k < n; k++) {
      const d = Math.hypot(x - a[k][0], y - a[k][1], z - a[k][2])
      for (let c = 0; c < 3; c++) out[c] += W[k][c] * d
    }
    return out
  }
}
/** A plain mannequin front, as if wearing shorts. */
function smoothFront({ p }) {
  const { lo, hi } = box(p), H = hi[1] - lo[1]
  const top = lo[1] + H * 0.545, bottom = lo[1] + H * 0.41
  let front = -1e9
  for (let k = 0; k < p.length; k += 3) if (Math.abs(p[k]) < 0.02 && Math.abs(p[k + 1] - top) < 0.01) front = Math.max(front, p[k + 2])
  for (let k = 0; k < p.length; k += 3) {
    if (Math.abs(p[k]) > 0.065 || p[k + 1] > top || p[k + 1] < bottom) continue
    const drop = (top - p[k + 1]) / (top - bottom)
    p[k + 2] = Math.min(p[k + 2], front - 0.075 * drop)
  }
}
const mapPoints = (s, f) => {
  const p = new Array(s.p.length)
  for (let k = 0; k < s.p.length; k += 3) [p[k], p[k + 1], p[k + 2]] = f(s.p[k], s.p[k + 1], s.p[k + 2])
  return { p, i: s.i }
}

/** Outlines where the skin crosses height y, each as its convex hull (a tape bridges hollows too). */
function slice({ pos, idx }, y) {
  const links = new Map(), pts = new Map()
  const cross = (a, b) => {
    const k = a < b ? `${a}-${b}` : `${b}-${a}`
    if (!pts.has(k)) {
      const t = (y - pos[a * 3 + 1]) / (pos[b * 3 + 1] - pos[a * 3 + 1])
      pts.set(k, [pos[a * 3] + t * (pos[b * 3] - pos[a * 3]), pos[a * 3 + 2] + t * (pos[b * 3 + 2] - pos[a * 3 + 2])])
    }
    return k
  }
  for (let k = 0; k < idx.length; k += 3) {
    const t = [idx[k], idx[k + 1], idx[k + 2]], hits = []
    for (let e = 0; e < 3; e++) {
      const a = t[e], b = t[(e + 1) % 3]
      if (pos[a * 3 + 1] > y !== pos[b * 3 + 1] > y) hits.push(cross(a, b))
    }
    if (hits.length === 2) for (const [u, v] of [hits, [hits[1], hits[0]]]) links.set(u, [...(links.get(u) ?? []), v])
  }
  const seen = new Set(), loops = []
  for (const start of links.keys()) {
    if (seen.has(start)) continue
    const stack = [start], loop = []
    while (stack.length) {
      const k = stack.pop()
      if (seen.has(k)) continue
      seen.add(k); loop.push(pts.get(k)); stack.push(...links.get(k))
    }
    if (loop.length > 8) loops.push(hull(loop))
  }
  return loops
}
function hull(points) {
  const s = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1])
  const turn = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0])
  const half = (list) => {
    const h = []
    for (const q of list) { while (h.length > 1 && turn(h.at(-2), h.at(-1), q) <= 0) h.pop(); h.push(q) }
    return h.slice(0, -1)
  }
  return [...half(s), ...half(s.reverse())]
}
const around = (l) => l.reduce((t, q, k) => t + Math.hypot(q[0] - l[(k + 1) % l.length][0], q[1] - l[(k + 1) % l.length][1]), 0)
const midX = (l) => (Math.min(...l.map((q) => q[0])) + Math.max(...l.map((q) => q[0]))) / 2

/** Tape positions as a share of body height, then refined to the widest or narrowest spot. */
function rings(skin, height, female) {
  const pick = { trunk: (l) => Math.abs(midX(l)) < 0.05, leg: (l) => midX(l) > 0.03 && midX(l) < 0.2, arm: (l) => midX(l) > 0.14 }
  const find = (part, lo, hi, best) => {
    let win
    for (let y = lo; y <= hi + 1e-9; y += 0.0025) {
      const loop = slice(skin, y * height).filter(pick[part]).sort((a, b) => around(b) - around(a))[0]
      if (loop && (!win || best(around(loop), win.len))) win = { y: y * height, len: around(loop), loop }
    }
    if (!win) throw new Error(`no ${part} outline between ${lo} and ${hi}`)
    return { y: +win.y.toFixed(4), cm: +(win.len * 100).toFixed(1), points: win.loop.map((q) => q.map((v) => +v.toFixed(4))) }
  }
  const more = (a, b) => a > b, less = (a, b) => a < b
  return {
    neck: find('trunk', 0.845, 0.865, less), chest: find('trunk', female ? 0.715 : 0.69, female ? 0.735 : 0.715, less),
    waist: female ? find('trunk', 0.6, 0.66, less) : find('trunk', 0.6, 0.6, more), hips: find('trunk', 0.49, 0.54, more),
    arm: find('arm', 0.69, 0.7, less), wrist: find('arm', 0.47, 0.52, less), thigh: find('leg', 0.44, 0.45, more), calf: find('leg', 0.19, 0.24, more),
  }
}

const OA = `${VENDOR}/oa/packages/open-anatomy-3d/models`
const oaName = (n) => (/^(skin|skeleton|muscles|organs|vessels|nerves)$/.test(n.getName()) && !n.getMesh() ? undefined : n.getName() || undefined)
const groupsOf = (doc) => {
  const kinds = {}
  for (const root of doc.getRoot().listScenes()[0].listChildren())
    for (const g of [root, ...root.listChildren()]) if (/^(skin|skeleton|muscles)$/.test(g.getName())) {
      const names = new Set()
      g.traverse((n) => n.getName() && names.add(n.getName()))
      kinds[g.getName()] ??= names
    }
  return kinds
}
const male = await io.read(`${OA}/anatomy-male.glb`), female = await io.read(`${OA}/anatomy-female.glb`)
const ecDoc = await io.read(`${VENDOR}/ec/model/ecorche.glb`)
const M = structures(male, oaName), F = structures(female, oaName)
const E = structures(ecDoc, (n) => n.getExtras()?.name)

// Écorché -> male: the same scans, so the trapezius gives the shift.
const trap = box(merge([M.get('trapezius_l'), M.get('trapezius_r')]).p)
const ecTrap = box(merge([...E].filter(([n]) => /trapezius/i.test(n)).map(([, s]) => s)).p)
const shift = [0, 1, 2].map((c) => (trap.lo[c] + trap.hi[c] - ecTrap.lo[c] - ecTrap.hi[c]) / 2)
console.log('shift', shift.map((v) => v.toFixed(4)))
const toMale = (x, y, z) => [x + shift[0], y + shift[1], z + shift[2]]

// male -> female: centre and box faces of each shared bone and muscle.
const a = [], b = []
const bodyNames = groupsOf(male)
for (const [name, s] of M) {
  if (!(bodyNames.skeleton?.has(name) || bodyNames.muscles?.has(name)) || !F.has(name) || /foot|hand|toe|finger|skull|teeth|eye/.test(name)) continue
  const p = box(s.p), q = box(F.get(name).p)
  const mid = (z) => [0, 1, 2].map((c) => (z.lo[c] + z.hi[c]) / 2)
  a.push(mid(p)); b.push(mid(q))
  for (let c = 0; c < 3; c++) for (const side of ['lo', 'hi']) {
    const u = mid(p), v = mid(q)
    u[c] = p[side][c]; v[c] = q[side][c]
    a.push(u); b.push(v)
  }
}
console.log('landmarks', a.length)
const toFemale = spline(a, b)

const ringData = {}
mkdirSync(`${REPO}/public/body/model`, { recursive: true })
for (const [sex, S, doc, place] of [['male', M, male, toMale], ['female', F, female, (x, y, z) => toFemale(...toMale(x, y, z))]]) {
  const names = groupsOf(doc)
  const parts = { skin: merge([...names.skin].map((n) => S.get(n))), skeleton: merge([...names.skeleton].map((n) => S.get(n))) }
  for (const [key, list] of Object.entries(FROM_OA)) parts[key] = merge(list.flatMap((n) => [S.get(`${n}_l`), S.get(`${n}_r`)]))
  for (const [key, re] of Object.entries(FROM_EC)) {
    parts[key] = mapPoints(merge([...E].filter(([n]) => re.test(n) && !/femoris/i.test(n)).map(([, s]) => s)), place)
  }
  // Open Anatomy's own belly wall sits behind the added abs, so no gap shows the back muscles.
  parts.abs = merge([parts.abs, S.get('abdominal_muscles')])
  if (sex === 'male') smoothFront(parts.skin)
  const out = new Document(), buffer = out.createBuffer(), scene = out.createScene('Body')
  let total = 0
  for (const [key, part] of Object.entries(parts)) {
    const g = finish(part, BUDGET[key] ?? BUDGET.default)
    if (!g.idx.length) throw new Error(`${sex} ${key} is empty`)
    total += g.idx.length / 3
    if (key === 'skin') {
      const { lo, hi } = box(g.pos)
      ringData[sex] = { height: +(hi[1] - lo[1]).toFixed(4), sites: rings(g, hi[1] - lo[1], sex === 'female') }
    }
    const prim = out.createPrimitive()
      .setAttribute('POSITION', out.createAccessor().setType('VEC3').setArray(g.pos).setBuffer(buffer))
      .setAttribute('NORMAL', out.createAccessor().setType('VEC3').setArray(g.nor).setBuffer(buffer))
      .setIndices(out.createAccessor().setType('SCALAR').setArray(g.idx).setBuffer(buffer))
    scene.addChild(out.createNode(key).setMesh(out.createMesh(key).addPrimitive(prim)))
  }
  out.getRoot().getAsset().copyright =
    'Open Anatomy 3D and BodyParts3D (CC BY 4.0); MakeHuman (CC0); lats, abs, biceps, triceps from Ecorche and Z-Anatomy (CC BY-SA 4.0). Modified for SDBT.'
  out.createExtension(ALL_EXTENSIONS.find((x) => x.EXTENSION_NAME === 'EXT_meshopt_compression')).setRequired(true)
  await out.transform(meshopt({ encoder: MeshoptEncoder, level: 'high', quantizePosition: 14, quantizeNormal: 8 }))
  const file = `${REPO}/public/body/model/${sex}.glb`
  writeFileSync(file, await io.writeBinary(out))
  console.log(sex, 'triangles', Math.round(total), 'MB', (statSync(file).size / 1e6).toFixed(2),
    Object.entries(ringData[sex].sites).map(([k, v]) => `${k} ${v.cm}cm@${(v.y / ringData[sex].height).toFixed(2)}`).join(', '))
}
writeFileSync(`${REPO}/src/body/data/rings.json`, JSON.stringify(ringData) + '\n')
