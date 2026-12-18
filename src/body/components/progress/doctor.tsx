import { Clipboard, Printer } from 'lucide-react'
import { useState } from 'react'
import { doctorSummary, formatDay, validRange, type DateRange, type ProgressRecords } from '@/body/lib/progress'
import { addDays } from '@/body/lib/week'
import type { DayKey } from '@/lib/dates'
import { BackLink, button, panel, primary, RangeFields } from './ui'

export function DoctorSummary({ records, today }: { records: ProgressRecords; today: DayKey }) {
  const [range, setRange] = useState<DateRange>({ from: addDays(today, -29), through: today })
  const [status, setStatus] = useState('')
  const valid = validRange(range) && (!range.from || range.from <= today) && (!range.through || range.through <= today)
  const sections = valid ? doctorSummary(records, range, today) : []
  const dates = range.from ? `${formatDay(range.from)} – ${formatDay(range.through || today)}` : `Through ${formatDay(range.through || today)}`
  const title = 'Summary for my doctor'

  async function copy() {
    const text = [title, dates, ...sections.map(({ title, lines }) => [title, ...lines].join('\n'))].join('\n\n')
    try {
      await navigator.clipboard.writeText(text)
      setStatus('Summary copied.')
    } catch {
      setStatus('Copy is unavailable. You can select and copy the text below.')
    }
  }

  return <article className="print:[body:has(&)]:bg-transparent print:[body:has(&)_header]:hidden print:[body:has(&)_nav]:hidden print:[body:has(&)_main]:max-w-none print:[body:has(&)_main]:p-0 print:[body:has(&)_[role=alert]]:hidden print:[color-scheme:light] print:[--text-primary:CanvasText] print:[--text-secondary:CanvasText]">
    <BackLink />
    <h1 className="mb-4 text-[30px] leading-tight font-bold tracking-tight text-ink print:mb-1 print:text-2xl">{title}</h1>
    <div className={`${panel} mb-4 p-4 print:hidden`}>
      <RangeFields range={range} onChange={(next) => { setRange(next); setStatus('') }} today={today} />
      <div className="mt-3 flex gap-2">
        <button type="button" disabled={!valid} onClick={() => window.print()} className={primary}><Printer size={17} aria-hidden="true" /> Print</button>
        <button type="button" disabled={!valid} onClick={() => void copy()} className={button}><Clipboard size={17} aria-hidden="true" /> Copy</button>
      </div>
      <p role="status" className="mt-2 text-[14px] text-ink-secondary">{valid ? status : 'Choose dates in order, up to today.'}</p>
    </div>
    {valid && <div className={`${panel} p-4 text-ink split:p-5 print:border-0 print:p-0`}>
      <p className="mb-4 text-[15px] font-semibold">{dates}</p>
      <div className="space-y-4 print:space-y-3">
        {sections.map(({ title, lines }) => <section key={title} className="print:break-inside-avoid">
          <h2 className="text-[16px] font-bold print:text-sm">{title}</h2>
          <div className="mt-0.5 space-y-1 text-[15px] text-ink-secondary print:text-sm">
            {lines.map((line) => <p key={line}>{line}</p>)}
          </div>
        </section>)}
      </div>
    </div>}
  </article>
}
