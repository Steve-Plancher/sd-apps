import { PageTitle } from '@/components/layout/app-shell'

export function ProgressView({ id: _id }: { id?: string }) {
  return (
    <>
      <PageTitle title="Progress" />
      <div className="rounded-2xl border border-border bg-surface-1 p-5">
        <p className="text-[16px] font-semibold text-ink">Not built yet</p>
        <p className="mt-1 text-[15px] text-ink-secondary">Visits, strength and body trends will be here.</p>
      </div>
    </>
  )
}
