import type { Box } from '@/lib/room'

/* The growth rings: one shader on one rectangle, so Brain never needs three.js.
   Everything that can change is eased on the CPU, and it draws only while something moves. */

/** Rings from the centre out. Every ring has the same number of pieces, each 0 (empty) to 1 (done). */
export type Rings = {
  rings: number[][]
  /** This ring stands out, and the rest step back. */
  focus?: number | null
  /** Pieces in the last ring that haven't come yet, drawn as the faintest line. */
  ahead?: number
  /** True when the rings are time, oldest inside: the past fades. */
  aged?: boolean
}
export type Pick = { ring: number; piece: number }

const MAX = 64
const VERTEX = `#version 300 es
void main() { vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2); gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0); }`

const FRAGMENT = `#version 300 es
precision highp float;
uniform sampler2D uData;
uniform vec2 uSize, uCenter;
uniform float uScale, uTilt, uSpin, uCount, uPieces, uFocus, uFocusOn, uSweep, uPulseRing, uPulsePiece, uPulse, uLight, uAged;
uniform vec3 uBack, uLine, uLit, uHot;
out vec4 color;
const float TAU = 6.2831853;
const float CORE = 0.13;
// 1 on the newest ring when the rings are time, so today reads at a glance.
float newest = 0.0;

float wood(float a, float ring) {
  return 0.015 * sin(a * 3.0 + ring * 0.35) + 0.009 * sin(a * 5.0 - ring * 0.5) + 0.003 * sin(a * 11.0 + ring * 1.1);
}
/** x: solid line, y: glow round it, z: how done this piece is, w: 1 on the pulsing piece. */
vec4 look(vec2 p) {
  float gap = (1.0 - CORE) / max(uCount, 1.0);
  float a = atan(p.x, p.y) + uSpin;
  float r = length(p);
  float at = (r * (1.0 + wood(a, r * 9.0)) - CORE) / gap;
  float ring = floor(at);
  if (ring < 0.0 || ring > uCount) return vec4(0.0);
  float turn = fract(a / TAU) * uPieces;
  float piece = floor(turn);
  vec4 d = texelFetch(uData, ivec2(int(piece), int(ring)), 0);
  float across = abs(fract(at) - 0.5) * gap;
  float edge = min(fract(turn), 1.0 - fract(turn)) / uPieces * TAU * r;
  float cut = uPieces > 1.5 ? min(0.012, 0.16 * TAU * r / uPieces) : 0.0;
  float done = d.r;
  float half_ = gap * mix(0.10, 0.34, done);
  float px = 1.4 / uScale;
  float gapMask = smoothstep(cut - px, cut + px, edge);
  float born = clamp(uCount - ring, 0.0, 1.0);
  float line = (1.0 - smoothstep(half_ - px, half_ + px, across)) * gapMask * born;
  float glow = exp(-across / (gap * 0.42)) * done * gapMask * born;
  float dim = mix(1.0, abs(ring - uFocus) < 0.5 ? 1.35 : 0.28, uFocusOn);
  // The past fades toward the centre, so the newest ring is the brightest.
  dim *= mix(1.0, mix(0.22, 1.0, pow(clamp((ring + 1.0) / max(uCount, 1.0), 0.0, 1.0), 2.2)), uAged);
  newest = uAged * step(uCount - 1.5, ring);
  float hit = abs(ring - uPulseRing) < 0.5 && (uPulsePiece < 0.0 || abs(piece - uPulsePiece) < 0.5) ? uPulse : 0.0;
  return vec4(line * min(dim, 1.0) * (d.g > 0.5 ? 0.35 : 1.0), glow * dim, done, hit);
}
void main() {
  vec2 s = (vec2(gl_FragCoord.x, uSize.y - gl_FragCoord.y) - uCenter) / uScale;
  // The slab leans back: rays meet a tilted plane, seen from a little way off.
  float ct = cos(uTilt), st = sin(uTilt), eye = 3.4;
  vec3 c = uBack;
  vec3 sum = vec3(0.0);
  float cover = 0.0;
  // Done pieces stand up from the slab: look at the same spot on a few layers, top first.
  for (int i = 6; i >= 0; i--) {
    float h = float(i) * 0.011;
    float y = (s.y * (eye - h * ct) + h * st * eye) / (ct * eye + s.y * st);
    vec2 p = vec2(s.x * (eye - y * st - h * ct) / eye, y);
    float r = length(p);
    if (r > 1.12) continue;
    vec4 l = look(p);
    float done = l.z;
    float solid = i == 0 ? l.x : l.x * smoothstep(0.25, 0.9, done);
    float shade = i == 6 ? 1.0 : 0.38 + 0.07 * float(i);
    vec3 ink = mix(uLine, uLit, smoothstep(0.02, 0.35, done)) * mix(0.75, 1.0, done);
    float sweep = exp(-pow((r - uSweep) / 0.07, 2.0));
    ink = mix(ink, uHot, clamp(l.w + sweep * 0.9 + newest * mix(0.22, 0.4, done), 0.0, 1.0));
    float alpha = clamp(solid * mix(0.45 + 0.35 * sweep + 0.55 * newest, 1.0, smoothstep(0.02, 0.35, done)), 0.0, 1.0);
    sum += (1.0 - cover) * alpha * mix(ink * shade, mix(uBack, ink, 0.55 + 0.45 * shade), uLight);
    cover += (1.0 - cover) * alpha;
    if (i == 3) {
      float g = l.y * (0.34 + 0.6 * l.w) + sweep * 0.10 * step(r, 1.0);
      c = mix(c + uLit * g, mix(c, uLit, g * 0.35), uLight);
    }
  }
  // The pith, where it all started.
  float y0 = s.y * eye / (ct * eye + s.y * st);
  float core = length(vec2(s.x * (eye - y0 * st) / eye, y0) * vec2(1.25, 1.0));
  float pith = 1.0 - smoothstep(0.045, 0.045 + 2.0 / uScale, core);
  c = mix(c, uLit, pith * 0.9 * (1.0 - cover));
  c = c * (1.0 - cover) + sum;
  // A little noise keeps the dark smooth instead of striped.
  c += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) / 255.0;
  color = vec4(c, 1.0);
}`

const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches
const VIEW = ['cx', 'cy', 'scale', 'tilt', 'spin', 'count', 'focus', 'focusOn', 'aged'] as const
type View = Record<(typeof VIEW)[number], number>

export class RingsScene {
  private gl: WebGL2RenderingContext
  private uniforms = new Map<string, WebGLUniformLocation | null>()
  private now_: View = { cx: 0, cy: 0, scale: 1, tilt: 0.8, spin: 0, count: 0, focus: 0, focusOn: 0, aged: 0 }
  private goal: View = { ...this.now_ }
  private speed: View = { cx: 0, cy: 0, scale: 0, tilt: 0, spin: 0, count: 0, focus: 0, focusOn: 0, aged: 0 }
  private shown = new Float32Array(MAX * MAX)
  private want = new Float32Array(MAX * MAX)
  private bytes = new Uint8Array(MAX * MAX * 4)
  private pieces = 1
  private started = false
  private pulseAt = { ring: -1, piece: -1, start: -1e9 }
  private sweepStart = -1e9
  private frame = 0
  private last = 0
  private box: Box = { left: 0, right: 1, top: 0, bottom: 1 }
  private resize: ResizeObserver
  private events = new AbortController()
  private colors: Record<'uBack' | 'uLine' | 'uLit' | 'uHot', number[]> = { uBack: [0, 0, 0], uLine: [0, 0, 0], uLit: [0, 0, 0], uHot: [0, 0, 0] }
  private light = 0
  private canvas: HTMLCanvasElement

  constructor(canvas: HTMLCanvasElement, onPick: (pick: Pick) => void) {
    this.canvas = canvas
    const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, powerPreference: 'low-power' })
    if (!gl) throw new Error('WebGL 2 is not available')
    this.gl = gl
    const program = gl.createProgram()!
    for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]] as const) {
      const shader = gl.createShader(type)!
      gl.shaderSource(shader, source)
      gl.compileShader(shader)
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader) ?? 'Shader error')
      gl.attachShader(program, shader)
    }
    gl.linkProgram(program)
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program) ?? 'Shader error')
    gl.useProgram(program)
    for (const name of ['uData', 'uSize', 'uCenter', 'uScale', 'uTilt', 'uSpin', 'uCount', 'uPieces', 'uFocus', 'uFocusOn', 'uSweep', 'uPulseRing', 'uPulsePiece', 'uPulse', 'uLight', 'uAged', 'uBack', 'uLine', 'uLit', 'uHot']) {
      this.uniforms.set(name, gl.getUniformLocation(program, name))
    }
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture())
    for (const [key, value] of [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) {
      gl.texParameteri(gl.TEXTURE_2D, key, value)
    }
    this.recolor()
    this.resize = new ResizeObserver(() => this.fit(true))
    this.resize.observe(canvas.parentElement!)
    this.listen(onPick)
  }

  /** Read the theme's colours again, after light and dark have changed places. */
  recolor() {
    const css = getComputedStyle(document.documentElement)
    const probe = document.createElement('canvas').getContext('2d', { willReadFrequently: true })!
    const read = (name: string) => {
      probe.fillStyle = css.getPropertyValue(name).trim() || '#000'
      probe.fillRect(0, 0, 1, 1)
      return [...probe.getImageData(0, 0, 1, 1).data.slice(0, 3)].map((v) => v / 255)
    }
    this.colors = { uBack: read('--surface-0'), uLine: read('--ring-line'), uLit: read('--ring-lit'), uHot: read('--ring-hot') }
    this.light = css.getPropertyValue('color-scheme').includes('dark') ? 0 : 1
    this.draw()
  }

  show({ rings, focus = null, ahead = 0, aged = false }: Rings) {
    this.goal.aged = aged ? 1 : 0
    const list = rings.slice(-MAX)
    const pieces = Math.min(MAX, Math.max(1, list[0]?.length ?? 1))
    const reshaped = pieces !== this.pieces
    this.pieces = pieces
    this.want.fill(0)
    for (let i = 0; i < MAX; i++) {
      for (let j = 0; j < pieces; j++) {
        this.want[i * MAX + j] = list[i]?.[j] ?? 0
        this.bytes[(i * MAX + j) * 4 + 1] = i === list.length - 1 && j >= pieces - ahead ? 255 : 0
      }
    }
    // A different way of cutting the rings can't slide from one to the other, so it lights up fresh.
    if (reshaped) this.shown.fill(0)
    this.goal.count = Math.max(1, list.length)
    this.goal.focusOn = focus === null ? 0 : 1
    if (focus !== null) this.goal.focus = focus
    if (!this.started || still()) this.jump()
    this.started = true
    this.draw()
  }

  lookAt(box: Box) {
    this.box = box
    this.fit(false)
  }

  pulse(ring: number, piece = -1) {
    if (still()) return
    this.pulseAt = { ring, piece, start: performance.now() }
    this.draw()
  }

  /** The big moments: light runs from the pith to the bark. */
  sweep() {
    if (still()) return
    this.sweepStart = performance.now()
    this.draw()
  }

  /** The first look: rings grow outward from the pith. */
  grow() {
    if (still()) return
    this.now_.count = 0
    this.shown.fill(0)
    this.draw()
  }

  private fit(jump: boolean) {
    const { clientWidth: w, clientHeight: h } = this.canvas.parentElement!
    if (!w || !h) return
    const ratio = Math.min(window.devicePixelRatio, 2)
    if (this.canvas.width !== Math.round(w * ratio) || this.canvas.height !== Math.round(h * ratio)) {
      this.canvas.width = Math.round(w * ratio)
      this.canvas.height = Math.round(h * ratio)
    }
    const { left, right, top, bottom } = this.box
    this.goal.cx = ((left + right) / 2) * w
    this.goal.cy = ((top + bottom) / 2) * h
    this.goal.scale = Math.min(((right - left) * w) / 2.5, ((bottom - top) * h) / (2.1 * Math.cos(this.goal.tilt) + 0.3))
    if (jump || still()) for (const key of ['cx', 'cy', 'scale'] as const) { this.now_[key] = this.goal[key]; this.speed[key] = 0 }
    this.draw()
  }

  private jump() {
    Object.assign(this.now_, { ...this.goal })
    this.shown.set(this.want)
    for (const key of VIEW) this.speed[key] = 0
  }

  /** One step of everything that's moving. Returns whether there's more to do. */
  private step(dt: number): boolean {
    let moving = false
    for (const key of VIEW) {
      const left = this.goal[key] - this.now_[key]
      const fine = key === 'cx' || key === 'cy' || key === 'scale' ? 0.1 : 0.002
      if (Math.abs(left) < fine && Math.abs(this.speed[key]) < fine * 5) { this.now_[key] = this.goal[key]; this.speed[key] = 0; continue }
      const w = key === 'count' ? 4.5 : 7
      this.speed[key] += (w * w * left - 2 * w * this.speed[key]) * dt
      this.now_[key] += this.speed[key] * dt
      moving = true
    }
    const k = 1 - Math.exp(-dt * 8)
    for (let i = 0; i < this.shown.length; i++) {
      const left = this.want[i] - this.shown[i]
      if (left === 0) continue
      this.shown[i] = Math.abs(left) < 0.004 ? this.want[i] : this.shown[i] + left * k
      moving = true
    }
    return moving
  }

  private draw() {
    if (this.frame || this.events.signal.aborted) return
    this.frame = requestAnimationFrame((time) => {
      this.frame = 0
      let moving = false
      // Small steps, so a slow phone sees fewer pictures of the same move, not a slower one.
      for (let left = Math.min(time - this.last, 250) / 1000; left > 0; left -= 1 / 60) moving = this.step(Math.min(left, 1 / 60))
      const fresh = time - this.last > 250
      this.last = time
      this.render(time)
      const busy = time - this.pulseAt.start < 1400 || time - this.sweepStart < 1500
      if (moving || busy) this.draw()
      else if (fresh) this.last = time
    })
  }

  private render(time: number) {
    const { gl, now_: v } = this
    const { clientWidth: w } = this.canvas.parentElement!
    const ratio = this.canvas.width / Math.max(1, w)
    for (let i = 0; i < this.shown.length; i++) this.bytes[i * 4] = Math.round(this.shown[i] * 255)
    gl.viewport(0, 0, this.canvas.width, this.canvas.height)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, MAX, MAX, 0, gl.RGBA, gl.UNSIGNED_BYTE, this.bytes)
    const set = (name: string, ...n: number[]) => {
      const at = this.uniforms.get(name)!
      if (n.length === 1) gl.uniform1f(at, n[0])
      else if (n.length === 2) gl.uniform2f(at, n[0], n[1])
      else gl.uniform3f(at, n[0], n[1], n[2])
    }
    set('uSize', this.canvas.width, this.canvas.height)
    set('uCenter', v.cx * ratio, v.cy * ratio)
    set('uScale', v.scale * ratio)
    set('uTilt', v.tilt)
    set('uSpin', v.spin)
    set('uCount', Math.max(0, v.count))
    set('uPieces', this.pieces)
    set('uFocus', v.focus)
    set('uFocusOn', v.focusOn)
    const t = (time - this.pulseAt.start) / 1000
    set('uPulseRing', this.pulseAt.ring)
    set('uPulsePiece', this.pulseAt.piece)
    set('uPulse', t < 0 || t > 1.4 ? 0 : t < 0.1 ? t / 0.1 : Math.exp(-(t - 0.1) * 3.4))
    const s = (time - this.sweepStart) / 1400
    set('uSweep', s < 0 || s > 1 ? -1 : s * s * (3 - 2 * s) * 1.25)
    set('uLight', this.light)
    set('uAged', v.aged)
    for (const [name, value] of Object.entries(this.colors)) set(name, ...value)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
  }

  /** The ring and piece under a point, by the same sums as the shader. */
  private at(x: number, y: number): Pick | null {
    const v = this.now_, eye = 3.4, ct = Math.cos(v.tilt), st = Math.sin(v.tilt)
    const sx = (x - v.cx) / v.scale, sy = (y - v.cy) / v.scale
    const py = (sy * eye) / (ct * eye + sy * st)
    const px = (sx * (eye - py * st)) / eye
    const ring = Math.floor((Math.hypot(px, py) - 0.13) / (0.87 / Math.max(1, v.count)))
    if (ring < 0 || ring >= Math.round(v.count)) return null
    const turn = (Math.atan2(px, py) + v.spin) / (2 * Math.PI)
    return { ring, piece: Math.min(this.pieces - 1, Math.floor((turn - Math.floor(turn)) * this.pieces)) }
  }

  private listen(onPick: (pick: Pick) => void) {
    const { canvas } = this, options = { signal: this.events.signal }
    // Up and down scrolls the page; sideways spins the rings.
    canvas.style.touchAction = 'pan-y'
    let grip: { id: number; x: number; y: number; spin: number; held: boolean } | null = null
    canvas.addEventListener('pointerdown', (e) => {
      if (e.isPrimary && e.button === 0) grip = { id: e.pointerId, x: e.clientX, y: e.clientY, spin: this.goal.spin, held: false }
    }, options)
    canvas.addEventListener('pointermove', (e) => {
      if (!grip || grip.id !== e.pointerId) return
      const dx = e.clientX - grip.x
      if (!grip.held) {
        if (Math.hypot(dx, e.clientY - grip.y) < 8) return
        grip.held = true
        canvas.setPointerCapture(e.pointerId)
      }
      this.goal.spin = grip.spin - dx / Math.max(80, this.now_.scale)
      if (still()) this.now_.spin = this.goal.spin
      this.draw()
    }, options)
    canvas.addEventListener('pointercancel', () => { grip = null }, options)
    canvas.addEventListener('pointerup', (e) => {
      const held = grip?.held ?? true
      grip = null
      if (held) return
      const r = canvas.getBoundingClientRect()
      const pick = this.at(e.clientX - r.left, e.clientY - r.top)
      if (pick) onPick(pick)
    }, options)
  }

  dispose() {
    this.events.abort()
    cancelAnimationFrame(this.frame)
    this.resize.disconnect()
    this.gl.getExtension('WEBGL_lose_context')?.loseContext()
  }
}
