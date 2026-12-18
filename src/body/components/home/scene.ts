import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js'
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js'
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js'
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js'
import ringData from '@/body/data/rings.json'
import { offsetField, type ModelRings, type Offsets } from '@/body/lib/shape'
import { MUSCLES, type Muscle, type TapeSite } from '@/body/types'

export const RINGS = ringData as Record<'male' | 'female', ModelRings>

export type SceneState = {
  /** 0-1 per muscle: 1 for main movers, less for helpers. */
  highlight: Partial<Record<Muscle, number>>
  /** 0-1, or null with the layer off. */
  fat: number | null
  lean: boolean
  rings: { site: TapeSite; trend: 'up' | 'down' | 'same' }[]
  offsets: Offsets
  heightScale: number
}

const VERTEX = /* glsl */ `
varying vec3 vN, vV, vW;
void main() {
  vec4 m = modelViewMatrix * vec4(position, 1.0);
  vN = normalize(normalMatrix * normal);
  vV = normalize(-m.xyz);
  vW = position;
  gl_Position = projectionMatrix * m;
}`

/** Fibrous muscle: dim blue at rest, red as uLevel rises, with a glowing rim. */
const MUSCLE = /* glsl */ `
uniform float uLevel, uLean;
uniform vec3 uHot, uGlow;
varying vec3 vN, vV, vW;
float hash(vec3 p) { p = fract(p * 0.3183 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float noise(vec3 p) {
  vec3 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(mix(hash(i), hash(i + vec3(1, 0, 0)), f.x), mix(hash(i + vec3(0, 1, 0)), hash(i + vec3(1, 1, 0)), f.x), f.y),
    mix(mix(hash(i + vec3(0, 0, 1)), hash(i + vec3(1, 0, 1)), f.x), mix(hash(i + vec3(0, 1, 1)), hash(i + vec3(1, 1, 1)), f.x), f.y), f.z);
}
void main() {
  vec3 N = normalize(vN);
  float rim = pow(1.0 - abs(dot(N, normalize(vV))), 2.4);
  float light = 0.35 + 0.65 * max(dot(N, normalize(vec3(0.4, 0.7, 0.7))), 0.0);
  float fiber = smoothstep(0.4, 0.85, noise(vec3(vW.x * 380.0, vW.y * 7.0, vW.z * 380.0)));
  float level = uLevel;
  // The lean layer brightens resting muscle in blue, so red keeps meaning "today".
  vec3 rest = vec3(0.05, 0.055, 0.085) + uLean * uGlow * vec3(0.30, 0.22, 0.26);
  vec3 c = mix(rest, uHot * (0.35 + 0.65 * level), smoothstep(0.0, 0.25, level)) * light;
  c += fiber * mix(uGlow * 0.10, uHot * 0.55 + 0.06, level) * 0.6;
  c += rim * mix(uGlow * 0.55, vec3(0.45, 0.5, 0.6), level) * 0.85;
  gl_FragColor = vec4(c, 1.0);
}`

/** See-through glass: nearly clear face-on, bright at the edges. uFat warms and thickens it. */
const GLASS = /* glsl */ `
uniform vec3 uColor, uWarm;
uniform float uBase, uRim, uPower, uFat;
varying vec3 vN, vV, vW;
void main() {
  float f = 1.0 - abs(dot(normalize(vN), normalize(vV)));
  vec3 c = uColor * (uBase + uRim * pow(f, uPower));
  c += uWarm * uFat * (0.10 + 0.55 * pow(f, 1.3));
  gl_FragColor = vec4(c, 1.0);
}`

const isMuscle = (name: string): name is Muscle => Object.hasOwn(MUSCLES, name)

/** The hologram. Draws only when something changes, so it costs no battery at rest. */
export class BodyScene {
  private renderer: THREE.WebGLRenderer
  private scene = new THREE.Scene()
  private camera = new THREE.PerspectiveCamera(30, 1, 0.1, 20)
  private body = new THREE.Group()
  private controls: OrbitControls
  private composer: EffectComposer
  private bloom: UnrealBloomPass
  private muscles = new Map<Muscle, THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>>()
  private solid: { mesh: THREE.Mesh; base: Float32Array; normals: Float32Array; part: 'skin' | 'muscle' }[] = []
  private skin?: THREE.ShaderMaterial
  private tape = new THREE.Group()
  private colors: Record<'back' | 'glow' | 'bone' | 'muscle' | 'fat' | 'up' | 'down', THREE.Color>
  private frame = 0
  private fades = new Map<THREE.IUniform<number>, number>()
  private turn: number | null = null
  private lastStep = 0
  /** The first state appears as it is; later changes fade. */
  private settled = false
  private slowFrames = 0
  private disposed = false
  private resize: ResizeObserver
  private taps = new AbortController()
  private shapeKey = ''
  private tapeKey = ''
  private fitted = false
  private canvas: HTMLCanvasElement
  private model: 'male' | 'female'

  constructor(canvas: HTMLCanvasElement, model: 'male' | 'female', onPick: (m: Muscle) => void) {
    this.canvas = canvas
    this.model = model
    const css = getComputedStyle(document.documentElement)
    const color = (name: string) => new THREE.Color(css.getPropertyValue(`--holo-${name}`).trim())
    this.colors = {
      back: color('back'), glow: color('glow'), bone: color('bone'), muscle: color('muscle'),
      fat: color('fat'), up: color('up'), down: color('down'),
    }
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'low-power' })
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping
    this.scene.background = this.colors.back
    this.body.add(this.tape)
    this.scene.add(this.body)

    this.controls = new OrbitControls(this.camera, canvas)
    this.controls.target.set(0, 0.86, 0)
    this.controls.enablePan = false
    this.controls.enableDamping = true
    this.controls.minPolarAngle = Math.PI * 0.32
    this.controls.maxPolarAngle = Math.PI * 0.54
    this.controls.addEventListener('change', this.draw)
    this.controls.addEventListener('start', () => { this.turn = null })
    // Up and down scrolls the page; sideways turns the body; pinch zooms it.
    canvas.style.touchAction = 'pan-y'

    this.composer = new EffectComposer(this.renderer)
    this.composer.addPass(new RenderPass(this.scene, this.camera))
    this.bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.34, 0.45, 0.6)
    this.composer.addPass(this.bloom)
    this.composer.addPass(new OutputPass())

    this.resize = new ResizeObserver(this.fit)
    this.resize.observe(canvas.parentElement!)
    this.fit()
    this.listenForTaps(onPick)
  }

  /** Move a value toward its target over the next few frames, or at once with reduced motion. */
  private fade(uniform: THREE.IUniform<number>, to: number) {
    if (!this.settled || matchMedia('(prefers-reduced-motion: reduce)').matches) {
      uniform.value = to
      this.fades.delete(uniform)
    } else if (uniform.value !== to) {
      if (!this.fades.size) this.lastStep = performance.now()
      this.fades.set(uniform, to)
    } else this.fades.delete(uniform)
  }

  /** One step of every fade and turn. Returns whether there's more to do. */
  private step(): boolean {
    const now = performance.now()
    const k = 1 - Math.exp(-Math.min(now - this.lastStep, 50) / 90)
    this.lastStep = now
    for (const [uniform, to] of this.fades) {
      uniform.value += (to - uniform.value) * k
      if (Math.abs(to - uniform.value) < 0.004) {
        uniform.value = to
        this.fades.delete(uniform)
      }
    }
    if (this.turn !== null) {
      const at = new THREE.Spherical().setFromVector3(this.camera.position.clone().sub(this.controls.target))
      const left = Math.atan2(Math.sin(this.turn - at.theta), Math.cos(this.turn - at.theta))
      at.theta += Math.abs(left) < 0.004 ? left : left * k
      if (Math.abs(left) < 0.004) this.turn = null
      this.camera.position.setFromSpherical(at).add(this.controls.target)
    }
    return this.fades.size > 0 || this.turn !== null
  }

  /** Draws one frame, and another only while something is still moving. */
  private draw = () => {
    if (this.frame || this.disposed) return
    this.frame = requestAnimationFrame(() => {
      this.frame = 0
      const start = performance.now()
      const moving = this.step()
      this.controls.update()
      this.composer.render()
      if (moving) this.draw()
      // Phones that can't keep up lose the glow, not the smoothness.
      this.slowFrames = performance.now() - start > 40 ? this.slowFrames + 1 : 0
      if (this.slowFrames > 8 && this.bloom.enabled) this.bloom.enabled = false
    })
  }

  private fit = () => {
    const { clientWidth: w, clientHeight: h } = this.canvas.parentElement!
    if (!w || !h) return
    this.renderer.setSize(w, h, false)
    this.composer.setSize(w, h)
    this.camera.aspect = w / h
    this.camera.updateProjectionMatrix()
    const distance = Math.max(3.75, 1.9 / this.camera.aspect)
    this.controls.minDistance = distance * 0.4
    this.controls.maxDistance = distance * 1.15
    const offset = this.camera.position.clone().sub(this.controls.target)
    const zoom = this.fitted ? THREE.MathUtils.clamp(offset.length(), this.controls.minDistance, this.controls.maxDistance) : distance
    if (!this.fitted) offset.set(0.43, 0.13, 0.9)
    this.camera.position.copy(this.controls.target).add(offset.setLength(zoom))
    this.fitted = true
    this.draw()
  }

  async load() {
    const gltf = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(`/body/model/${this.model}.glb`)
    try {
      if (!this.disposed) this.addModel(gltf.scene)
    } finally {
      gltf.scene.traverse((object) => {
        if (!(object instanceof THREE.Mesh)) return
        object.geometry.dispose()
        const materials: THREE.Material[] = Array.isArray(object.material) ? object.material : [object.material]
        for (const material of materials) material.dispose()
      })
    }
    if (this.disposed) return
    await this.renderer.compileAsync(this.scene, this.camera)
    this.draw()
  }

  private addModel(model: THREE.Group) {
    model.updateMatrixWorld(true)
    for (const node of model.children) {
      const source = node instanceof THREE.Mesh ? node : node.children.find((c) => c instanceof THREE.Mesh)
      if (!source) continue
      const geometry = this.unpack(source as THREE.Mesh)
      const material = this.material(node.name)
      const mesh = new THREE.Mesh(geometry, material)
      mesh.name = node.name
      if (node.name === 'skin') {
        mesh.renderOrder = 5
        this.skin = material
      }
      if (isMuscle(node.name)) this.muscles.set(node.name, mesh as never)
      if (node.name !== 'skeleton') {
        this.solid.push({
          mesh, part: node.name === 'skin' ? 'skin' : 'muscle',
          base: (geometry.attributes.position.array as Float32Array).slice(),
          normals: geometry.attributes.normal.array as Float32Array,
        })
      }
      this.body.add(mesh)
    }
    if (!this.solid.length) throw new Error('Body model is empty')
  }

  /** Compressed vertices to plain metres, so tape offsets can be added. */
  private unpack(mesh: THREE.Mesh) {
    const { position, normal } = mesh.geometry.attributes
    const turn = new THREE.Matrix3().getNormalMatrix(mesh.matrixWorld)
    const v = new THREE.Vector3()
    const p = new Float32Array(position.count * 3)
    const n = new Float32Array(position.count * 3)
    for (let i = 0; i < position.count; i++) {
      v.fromBufferAttribute(position, i).applyMatrix4(mesh.matrixWorld).toArray(p, i * 3)
      v.fromBufferAttribute(normal, i).applyMatrix3(turn).normalize().toArray(n, i * 3)
    }
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute('position', new THREE.BufferAttribute(p, 3))
    geometry.setAttribute('normal', new THREE.BufferAttribute(n, 3))
    geometry.setIndex(mesh.geometry.index?.clone() ?? null)
    return geometry
  }

  private material(name: string) {
    if (name === 'skin' || name === 'skeleton') {
      const skin = name === 'skin'
      return new THREE.ShaderMaterial({
        vertexShader: VERTEX, fragmentShader: GLASS, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
        uniforms: {
          uColor: { value: skin ? this.colors.glow : this.colors.bone }, uWarm: { value: this.colors.fat },
          uBase: { value: skin ? 0.01 : 0.012 }, uRim: { value: skin ? 1.05 : 0.2 }, uPower: { value: skin ? 2.4 : 2.2 },
          uFat: { value: 0 },
        },
      })
    }
    return new THREE.ShaderMaterial({
      vertexShader: VERTEX, fragmentShader: MUSCLE,
      uniforms: { uLevel: { value: 0 }, uLean: { value: 0 }, uHot: { value: this.colors.muscle }, uGlow: { value: this.colors.glow } },
    })
  }

  update(state: SceneState) {
    const key = JSON.stringify(state.offsets)
    const tapeKey = JSON.stringify(state.rings)
    const redrawTape = key !== this.shapeKey || tapeKey !== this.tapeKey
    const field = redrawTape ? offsetField(RINGS[this.model], state.offsets) : null
    if (key !== this.shapeKey && field && this.solid.length) {
      this.shapeKey = key
      for (const { mesh, base, normals, part } of this.solid) {
        const position = mesh.geometry.attributes.position
        const p = position.array as Float32Array
        for (let i = 0; i < p.length; i += 3) {
          const d = field(base[i], base[i + 1])
          // Muscle follows a smaller body all the way in, but only part of the way out.
          const move = part === 'skin' ? d : d < 0 ? d : d * 0.35
          p[i] = base[i] + normals[i] * move
          p[i + 1] = base[i + 1] + normals[i + 1] * move * 0.2
          p[i + 2] = base[i + 2] + normals[i + 2] * move
        }
        position.needsUpdate = true
        mesh.geometry.computeBoundingSphere()
      }
    }
    this.body.scale.y = state.heightScale
    for (const { mesh, part } of this.solid) {
      if (part === 'muscle') this.fade((mesh.material as THREE.ShaderMaterial).uniforms.uLean, state.lean ? 1 : 0)
    }
    for (const [name, mesh] of this.muscles) this.fade(mesh.material.uniforms.uLevel, state.highlight[name] ?? 0)
    if (this.skin) this.fade(this.skin.uniforms.uFat, state.fat ?? 0)
    // The lower back lies under the lats and trapezius. Lift them off when it matters more than they do.
    const low = state.highlight.lower_back ?? 0
    for (const over of ['lats', 'upper_back'] as const) {
      const mesh = this.muscles.get(over)
      if (mesh) mesh.visible = low <= (state.highlight[over] ?? 0)
    }
    if (redrawTape && field) {
      this.tapeKey = tapeKey
      this.drawTape(state, field)
    }
    this.settled = this.solid.length > 0
    this.draw()
  }

  private drawTape(state: SceneState, field: (x: number, y: number) => number) {
    for (const child of [...this.tape.children] as THREE.Mesh[]) {
      child.geometry.dispose()
      ;(child.material as THREE.Material).dispose()
      this.tape.remove(child)
    }
    for (const { site, trend } of state.rings) {
      const ring = RINGS[this.model].sites[site]
      const cx = ring.points.reduce((t, p) => t + p[0], 0) / ring.points.length
      const cz = ring.points.reduce((t, p) => t + p[1], 0) / ring.points.length
      const points = ring.points.map(([x, z]) => {
        const l = Math.hypot(x - cx, z - cz) || 1
        const out = field(x, ring.y) + 0.005
        return new THREE.Vector3(x + ((x - cx) / l) * out, ring.y, z + ((z - cz) / l) * out)
      })
      const curve = new THREE.CatmullRomCurve3(points, true, 'centripetal')
      const color = trend === 'up' ? this.colors.up : trend === 'down' ? this.colors.down : this.colors.bone
      this.tape.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 96, 0.0035, 6, true), new THREE.MeshBasicMaterial({ color })))
    }
  }

  /** Turn to face a side, for the Front and Back buttons. */
  face(side: 'front' | 'back') {
    const to = side === 'front' ? 0.45 : Math.PI - 0.4
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
      const at = new THREE.Spherical().setFromVector3(this.camera.position.clone().sub(this.controls.target))
      at.theta = to
      this.camera.position.setFromSpherical(at).add(this.controls.target)
    } else {
      this.turn = to
      this.lastStep = performance.now()
    }
    this.draw()
  }

  private listenForTaps(onPick: (m: Muscle) => void) {
    let from: { id: number; x: number; y: number } | null = null
    const ray = new THREE.Raycaster()
    const options = { signal: this.taps.signal }
    this.canvas.addEventListener('pointerdown', (e) => {
      from = e.isPrimary && e.button === 0 ? { id: e.pointerId, x: e.clientX, y: e.clientY } : null
    }, options)
    this.canvas.addEventListener('pointermove', (e) => {
      if (from && Math.hypot(e.clientX - from.x, e.clientY - from.y) > 8) from = null
    }, options)
    this.canvas.addEventListener('pointercancel', () => { from = null }, options)
    this.canvas.addEventListener('pointerup', (e) => {
      const start = from
      from = null
      if (start?.id !== e.pointerId || Math.hypot(e.clientX - start.x, e.clientY - start.y) > 8) return
      const r = this.canvas.getBoundingClientRect()
      if (!r.width || !r.height) return
      ray.setFromCamera(
        new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1), this.camera)
      const hit = ray.intersectObjects([...this.muscles.values()], false)[0]
      if (hit) onPick(hit.object.name as Muscle)
    }, options)
  }

  dispose() {
    this.disposed = true
    cancelAnimationFrame(this.frame)
    this.resize.disconnect()
    this.controls.dispose()
    this.taps.abort()
    this.scene.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return
      o.geometry.dispose()
      ;(o.material as THREE.Material).dispose()
    })
    for (const pass of this.composer.passes) pass.dispose()
    this.composer.dispose()
    this.renderer.dispose()
  }
}
