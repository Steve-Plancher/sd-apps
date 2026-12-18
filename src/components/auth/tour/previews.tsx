import { ArrowLeftRight, Check } from 'lucide-react'
import { useReducedMotion } from 'motion/react'
import * as m from 'motion/react-m'
import { useState, type CSSProperties } from 'react'
import { SdbtMark, SdsbMark } from '@/components/brand/logo'
import { Button } from '@/components/ui/button'

const preview = 'grid min-h-44 place-items-center rounded-[20px] bg-linear-to-br from-accent/10 to-surface-2 p-4 split:min-h-60'
const bodyMark = { '--accent': 'var(--holo-ember)', '--accent-soft': 'var(--holo-fat)' } as CSSProperties

export function SwitchPreview() {
  const [body, setBody] = useState(false)
  const still = useReducedMotion()
  const Mark = body ? SdbtMark : SdsbMark

  return (
    <div className={preview}>
      <div className="w-full max-w-64 overflow-hidden rounded-2xl border border-border bg-surface-1 shadow-sm">
        <div className="border-b border-border px-1 py-0.5">
          <Button type="button" size="sm" className="w-full justify-start rounded-xl px-2.5"
            aria-label={`${body ? 'SDBT' : 'SDSB'} preview. Switch to ${body ? 'SDSB' : 'SDBT'}`}
            onClick={() => setBody((shown) => !shown)}>
            <span style={body ? bodyMark : undefined}><Mark size={24} /></span>
            <span className="text-ink">{body ? 'SDBT' : 'SDSB'}</span>
            <ArrowLeftRight aria-hidden="true" size={16} className="ml-auto text-ink-muted" />
          </Button>
        </div>
        <div aria-hidden="true" className="grid h-24 place-items-center bg-surface-2 split:h-32">
          <m.span key={String(body)} className="rounded-2xl bg-surface-1 p-1.5"
            style={body ? bodyMark : undefined}
            initial={still ? false : { rotateY: -85, transformPerspective: 360 }}
            animate={{ rotateY: 0 }} transition={{ duration: 0.28, ease: 'easeOut' }}>
            <Mark size={60} />
          </m.span>
        </div>
      </div>
    </div>
  )
}

const rings = [24, 37, 50]

export function RingsPreview() {
  const [done, setDone] = useState(false)

  return (
    <div className={preview}>
      <button type="button" aria-pressed={done} onClick={() => setDone((checked) => !checked)}
        className="grid min-h-11 min-w-11 justify-items-center gap-1 rounded-2xl px-4 py-1 focus-visible:outline-2 focus-visible:outline-accent">
        <svg aria-hidden="true" viewBox="0 0 116 116" className="size-28 split:size-36" fill="none" strokeWidth="5.5">
          {rings.map((radius, index) => (
            <g key={radius} transform="rotate(-90 58 58)">
              <circle cx="58" cy="58" r={radius} stroke="var(--track)" />
              <circle cx="58" cy="58" r={radius} stroke={index === 0 ? 'var(--accent-soft)' : 'var(--accent)'}
                pathLength="100" strokeLinecap="round" strokeDasharray={`${done ? 100 : 78 - index * 13} 100`}
                className="motion-safe:transition-[stroke-dasharray] motion-safe:duration-300 motion-safe:ease-out" />
            </g>
          ))}
          <circle cx="58" cy="58" r="5" fill="var(--accent)" />
        </svg>
        <span className="flex items-center gap-2 text-[14px] font-semibold text-ink">
          <span className="grid size-5 place-items-center rounded-full border border-accent text-accent">
            {done && <Check size={14} aria-hidden="true" />}
          </span>
          Tick a habit
        </span>
      </button>
    </div>
  )
}

export function BodyPreview() {
  return (
    <div className="grid min-h-44 place-items-center overflow-hidden rounded-[20px] bg-holo-back split:min-h-60">
      <img src="/body/muscles/male/chest.webp" width={144} height={144} alt=""
        className="size-40 object-contain split:size-52" />
    </div>
  )
}
