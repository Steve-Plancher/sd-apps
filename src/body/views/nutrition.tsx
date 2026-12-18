import { PageTitle } from '@/components/layout/app-shell'

export function NutritionView({ id: _id }: { id?: string }) {
  return (
    <>
      <PageTitle title="Nutrition" />
      <div className="rounded-2xl border border-border bg-surface-1 p-5">
        <p className="text-[16px] font-semibold text-ink">Not built yet</p>
        <p className="mt-1 text-[15px] text-ink-secondary">Describe or photograph a meal here to log it.</p>
      </div>
    </>
  )
}
