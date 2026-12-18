import { Area, CartesianGrid, ComposedChart, Line, ResponsiveContainer, XAxis, YAxis } from 'recharts'
import { tidy } from '@/body/lib/units'
import { fromKey, type DayKey } from '@/lib/dates'

export type ChartPoint = { date: DayKey; value?: number | null; average?: number; band?: [number, number] }

export default function ProgressChart({ points, secondary = false, range = false }: { points: ChartPoint[]; secondary?: boolean; range?: boolean }) {
  const data = points.map((p) => ({ ...p, time: fromKey(p.date).getTime() }))
  const format = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric' })
  return <div aria-hidden="true" className="mt-3 min-w-0">
    <ResponsiveContainer width="100%" height={216}>
      <ComposedChart data={data} margin={{ top: 12, right: 15, left: 0, bottom: 4 }} accessibilityLayer={false}>
        <CartesianGrid vertical={false} stroke="var(--border)" />
        <XAxis type="number" dataKey="time" domain={['dataMin', 'dataMax']} minTickGap={38}
          tickFormatter={(time: number) => format.format(time)} tick={{ fill: 'var(--text-muted)', fontSize: 12 }} tickLine={false} axisLine={false} />
        <YAxis width={45} domain={['auto', 'auto']} tickFormatter={tidy}
          tick={{ fill: 'var(--text-muted)', fontSize: 12 }} tickLine={false} axisLine={false} />
        {range ? <Area type="linear" dataKey="band" stroke="var(--accent)" fill="var(--accent-soft)" fillOpacity={0.25} isAnimationActive={false} />
          : <Line type="linear" dataKey="value" stroke="var(--accent)" strokeWidth={2.5} dot={points.length > 24 ? false : { r: 3, fill: 'var(--accent)' }} isAnimationActive={false} />}
        {secondary && <Line type="linear" dataKey="average" stroke="var(--text-secondary)" strokeWidth={2} strokeDasharray="5 4" dot={false} isAnimationActive={false} />}
      </ComposedChart>
    </ResponsiveContainer>
  </div>
}
