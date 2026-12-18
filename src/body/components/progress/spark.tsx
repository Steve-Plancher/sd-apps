/** A trend at a glance. The real chart, with numbers, is one tap away. */
export function Spark({ values }: { values: number[] }) {
  const list = values.slice(-40)
  if (list.length < 3) return null
  const min = Math.min(...list), max = Math.max(...list)
  const at = list.map((v, i) => [(i / (list.length - 1)) * 96 + 2, max === min ? 14 : 25 - ((v - min) / (max - min)) * 22] as const)
  const [x, y] = at.at(-1)!
  return (
    <svg aria-hidden="true" viewBox="0 0 102 28" className="h-7 w-[102px] shrink-0 overflow-visible">
      <polyline points={at.map((p) => p.join()).join(' ')} fill="none" stroke="var(--accent-soft)" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
      <circle cx={x} cy={y} r={3.5} fill="var(--accent)" />
    </svg>
  )
}
