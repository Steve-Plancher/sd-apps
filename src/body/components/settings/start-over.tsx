import { Download } from 'lucide-react'
import { useId, useState, type FormEvent } from 'react'
import { field, quiet } from '@/body/components/settings/ui'
import { bodyHref } from '@/body/router'
import { useStore } from '@/body/store'
import { Sheet } from '@/components/ui/sheet'
import { cn } from '@/lib/utils'

type DownloadBackup = () => Promise<string>

export function StartOver({ download, disabled }: { download: DownloadBackup; disabled: boolean }) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <button type="button" disabled={disabled} onClick={() => setOpen(true)}
        className={cn(quiet, 'text-critical focus-visible:outline-2 focus-visible:outline-critical')}>Start over</button>
      {open && <EraseSheet download={download} onClose={() => setOpen(false)} />}
    </>
  )
}

function EraseSheet({ download, onClose }: { download: DownloadBackup; onClose: () => void }) {
  const store = useStore()
  const inputId = useId()
  const [confirmation, setConfirmation] = useState('')
  const [busy, setBusy] = useState<'backup' | 'erase' | null>(null)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const matches = confirmation.toUpperCase() === 'ERASE'

  async function saveBackup() {
    setBusy('backup')
    try { setMessage(await download()) } finally { setBusy(null) }
  }

  async function erase(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!matches || busy) return
    setBusy('erase')
    setError('')
    if (await store.eraseAll()) {
      window.location.hash = bodyHref.home
      onClose()
    } else {
      setError(store.error ?? 'Couldn’t erase your data. Try again.')
      setBusy(null)
    }
  }

  return (
    <Sheet title="Start over" onClose={() => { if (!busy) onClose() }}>
      <p className="text-[15px] text-ink-secondary">This erases everything in SDBT: workouts, meals, sleep, measurements, photos and your setup, on all your devices. SDSB isn't touched.</p>
      <button type="button" onClick={saveBackup} disabled={busy !== null}
        className={cn(quiet, 'my-2 -ml-3 px-3 focus-visible:outline-2 focus-visible:outline-accent')}>
        <Download size={18} aria-hidden="true" /> Download a backup first
      </button>
      <p role="status" className={message ? 'mb-3 text-[13px] text-ink-secondary' : 'sr-only'}>{message}</p>
      <form onSubmit={erase} className="space-y-3">
        <div>
          <label htmlFor={inputId} className="mb-1.5 block text-[15px] font-semibold">Type ERASE to confirm</label>
          <input id={inputId} type="text" className={field} value={confirmation} onChange={(e) => setConfirmation(e.target.value)}
            autoComplete="off" autoCapitalize="none" spellCheck={false} disabled={busy === 'erase'} />
        </div>
        {error && <p role="alert" className="text-[14px] text-critical">{error}</p>}
        <button type="submit" disabled={!matches || busy !== null}
          className="min-h-12 w-full rounded-xl bg-critical px-4 text-[16px] font-semibold text-surface-0 hover:bg-critical/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-critical disabled:opacity-50">
          {busy === 'erase' ? 'Erasing…' : 'Erase everything'}
        </button>
      </form>
    </Sheet>
  )
}
