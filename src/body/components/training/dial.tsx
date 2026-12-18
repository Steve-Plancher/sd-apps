import { Minus, Plus } from 'lucide-react'
import { animate, useMotionValue, useReducedMotion, useTransform, type AnimationPlaybackControls } from 'motion/react'
import * as m from 'motion/react-m'
import { useEffect, useId, useRef, useState, type PointerEvent } from 'react'
import { parseTrainingNumber } from '@/body/lib/training'
import { tidy } from '@/body/lib/units'
import { LAND } from '@/body/motion'
import { cn } from '@/lib/utils'
import { focus } from './styles'

/** One step of the dial is this many pixels of thumb. */
const ROW = 40
const round = (value: number) => Math.round(value * 1000) / 1000

/**
 * A number you turn with your thumb: drag up for more, down for less, or flick it.
 * Tap it to type, or use the buttons. Underneath it is a plain text field.
 */
export function Dial({ label, text, onChange, step, decimal = false, invalid = false }: {
  label: string; text: string; onChange: (value: string) => void; step: number; decimal?: boolean; invalid?: boolean
}) {
  const id = useId()
  const input = useRef<HTMLInputElement>(null)
  const still = useReducedMotion()
  const value = parseTrainingNumber(text)
  const broken = text.trim() !== '' && value === null
  /** How far the drum is turned from its resting place, in steps. Positive is more. */
  const turn = useMotionValue(0)
  const y = useTransform(turn, (t) => -t * ROW)
  const run = useRef<AnimationPlaybackControls | null>(null)
  const grip = useRef<{ id: number; x: number; y: number; from: number; held: boolean; last: number; at: number; speed: number } | null>(null)
  const dragged = useRef(false)
  const [turning, setTurning] = useState(false)
  useEffect(() => () => run.current?.stop(), [])

  const now = value ?? 0
  const change = (by: number) => onChange(String(Math.max(0, round(now + by))))

  /** Turn to a place counted in steps from `from`: whole steps become the number, the rest stays as a tilt. */
  const place = (from: number, steps: number) => {
    const least = -from / step
    const at = Math.max(least, steps)
    const whole = at === least ? least : Math.round(at)
    const next = String(round(from + whole * step))
    if (next !== input.current?.value && !(whole === 0 && input.current?.value === '')) onChange(next)
    turn.set(at - whole)
  }

  const down = (e: PointerEvent) => {
    if (!e.isPrimary || e.button !== 0 || broken) return
    run.current?.stop()
    dragged.current = false
    grip.current = { id: e.pointerId, x: e.clientX, y: e.clientY, from: now, held: false, last: e.clientY, at: e.timeStamp, speed: 0 }
  }
  const move = (e: PointerEvent<HTMLDivElement>) => {
    const g = grip.current
    if (!g || g.id !== e.pointerId) return
    const dx = e.clientX - g.x, dy = e.clientY - g.y
    if (!g.held) {
      if (Math.hypot(dx, dy) < 7) return
      // Sideways belongs to the card.
      if (Math.abs(dx) > Math.abs(dy)) { grip.current = null; return }
      g.held = dragged.current = true
      g.y = e.clientY
      e.currentTarget.setPointerCapture(e.pointerId)
      input.current?.blur()
      setTurning(true)
    }
    e.stopPropagation()
    const time = Math.max(1, e.timeStamp - g.at)
    g.speed = 0.6 * g.speed + 0.4 * ((g.last - e.clientY) / time)
    g.last = e.clientY
    g.at = e.timeStamp
    place(g.from, (g.y - e.clientY) / ROW)
  }
  const up = (e: PointerEvent) => {
    const g = grip.current
    grip.current = null
    if (!g?.held || g.id !== e.pointerId) return
    setTurning(false)
    const at = (g.y - e.clientY) / ROW
    const flick = e.timeStamp - g.at > 80 ? 0 : (g.speed * 130) / ROW
    const to = Math.max(-g.from / step, Math.round(at + flick))
    if (still) return place(g.from, to)
    run.current = animate(at, to, { ...LAND, stiffness: 300, onUpdate: (steps) => place(g.from, steps) })
  }

  const size = text.length > 4 ? 'text-[44px]' : 'text-[58px]'
  const near = (by: number) => {
    const n = round(now + by * step)
    return value === null || n < 0 ? '' : tidy(n)
  }
  return (
    <div className="min-w-0">
      <label htmlFor={id} className="block text-center text-[14px] font-semibold text-ink-secondary">{label}</label>
      <div onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}
        onClick={() => { if (!dragged.current && document.activeElement !== input.current) { input.current?.focus(); input.current?.select() } }}
        className={cn('dial relative h-[116px] cursor-ns-resize touch-none overflow-hidden select-none', turning && 'cursor-grabbing')}>
        <m.div style={{ y }} className="absolute inset-0 flex items-center justify-center">
          <span aria-hidden="true" className="absolute top-0 text-[19px] font-medium text-ink-muted tabular-nums">{near(-1)}</span>
          <input ref={input} id={id} inputMode={decimal ? 'decimal' : 'numeric'} autoComplete="off" value={text} size={1}
            onChange={(event) => onChange(event.target.value)} aria-invalid={invalid || undefined}
            onKeyDown={(e) => {
              if ((e.key !== 'ArrowUp' && e.key !== 'ArrowDown') || broken) return
              e.preventDefault()
              change(e.key === 'ArrowUp' ? step : -step)
            }}
            placeholder={decimal ? '—' : undefined}
            className={cn('pointer-events-none w-full min-w-0 rounded-2xl bg-transparent text-center leading-none font-light tracking-[-0.05em] text-ink tabular-nums placeholder:text-ink-muted', size, focus)} />
          <span aria-hidden="true" className="absolute bottom-0 text-[19px] font-medium text-ink-muted tabular-nums">{near(1)}</span>
        </m.div>
      </div>
      <div className="mt-1 flex justify-center gap-2">
        <button type="button" aria-label={`Decrease ${label.toLowerCase()}`} disabled={!value || broken} onClick={() => change(-step)} className={stepButton}>
          <Minus size={20} aria-hidden="true" />
        </button>
        <button type="button" aria-label={`Increase ${label.toLowerCase()}`} disabled={broken} onClick={() => change(step)} className={stepButton}>
          <Plus size={20} aria-hidden="true" />
        </button>
      </div>
    </div>
  )
}
const stepButton = `inline-flex size-11 items-center justify-center rounded-full bg-surface-2 text-ink disabled:opacity-40 ${focus}`
