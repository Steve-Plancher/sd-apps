import { useReducedMotion } from 'motion/react'
import * as m from 'motion/react-m'
import { LAND } from '@/body/motion'

/** The week as marks: one per visit to the goal, and extra ones past it. The newest can fill in as you watch. */
export function WeekMarks({ visits, target, fillLast = false }: { visits: number; target: number; fillLast?: boolean }) {
  const still = useReducedMotion()
  return (
    <div aria-hidden="true" className="flex gap-1.5">
      {Array.from({ length: Math.min(7, Math.max(visits, target, 1)) }, (_, i) => (
        <span key={i} className="h-2 flex-1 overflow-hidden rounded-full bg-[rgb(255_226_205/0.17)]">
          {i < visits && (
            <m.span className="block h-full origin-left rounded-full bg-accent" initial={fillLast && i === visits - 1 && !still ? { scaleX: 0 } : false}
              animate={{ scaleX: 1 }} transition={{ ...LAND, stiffness: 120, damping: 22, delay: 0.5 }} />
          )}
        </span>
      ))}
    </div>
  )
}
