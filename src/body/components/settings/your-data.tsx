import { Download, Upload } from 'lucide-react'
import { useRef, useState } from 'react'
import { StartOver } from '@/body/components/settings/start-over'
import { card, note, primary, quiet } from '@/body/components/settings/ui'
import { readBackupFile } from '@/body/lib/valid-record'
import { dayKey } from '@/body/lib/week'
import { useStore, type RestorePreview } from '@/body/store'
import type { SyncState } from '@/body/sync'
import { Sheet } from '@/components/ui/sheet'

const SYNC_TEXT: Record<SyncState, string> = {
  off: 'Saved on this device only, in this browser. Clearing the browser’s data would erase it, so download a backup now and then.',
  syncing: 'Saved on this device. Syncing now.',
  saved: 'Saved on this device and on your server.',
  waiting: 'Saved on this device. It will sync when your server can be reached.',
}

/** Where the data is, and a backup file that works with or without the server. */
export function YourData({ sync }: { sync: SyncState }) {
  const store = useStore()
  const picker = useRef<HTMLInputElement>(null)
  const [message, setMessage] = useState('')
  const [restoring, setRestoring] = useState(false)
  const [preview, setPreview] = useState<RestorePreview | null>(null)

  const download = async () => {
    try {
      const url = URL.createObjectURL(new Blob([JSON.stringify(await store.backup())], { type: 'application/json' }))
      const a = document.createElement('a')
      a.href = url
      a.download = `sdbt-backup-${dayKey()}.json`
      a.hidden = true
      document.body.append(a)
      a.click()
      a.remove()
      setTimeout(() => URL.revokeObjectURL(url), 10000)
      return 'Backup download started. It holds your health data, so keep it somewhere private.'
    } catch {
      return 'Couldn’t download your backup. Try again.'
    }
  }
  const unreadable = 'This file couldn’t be restored. Choose an SDBT backup file.'
  const readBackup = async (file: File) => {
    setRestoring(true)
    setMessage('')
    try {
      const parsed = await readBackupFile(file)
      if (parsed.tooLarge) setMessage('This backup is larger than 20 MB.')
      else setPreview(await store.previewRestore(parsed.data))
    } catch {
      setMessage(unreadable)
    } finally { setRestoring(false) }
  }

  const restore = async () => {
    if (!preview || restoring) return
    setRestoring(true)
    try {
      const n = await store.restorePreview(preview)
      setMessage(store.error ?? (n ? `Restored ${n} ${n === 1 ? 'record' : 'records'}.` : 'Everything in that backup is already here.'))
    } catch {
      setMessage(store.error ?? unreadable)
    } finally {
      setPreview(null)
      setRestoring(false)
    }
  }

  return (
    <>
      <div className={`${card} p-2`}>
        <p className="px-2 py-2 text-[15px] text-ink-secondary">{SYNC_TEXT[sync]}</p>
        <div className="flex flex-wrap">
          <button type="button" onClick={async () => setMessage(await download())} disabled={restoring} className={quiet}><Download size={18} aria-hidden="true" /> Download backup</button>
          <button type="button" onClick={() => picker.current?.click()} disabled={restoring} className={quiet}><Upload size={18} aria-hidden="true" /> Restore</button>
        </div>
        <input ref={picker} type="file" accept="application/json,.json" className="hidden" tabIndex={-1} aria-label="Backup file"
          onChange={(e) => {
            const file = e.target.files?.[0]
            e.target.value = ''
            if (file) void readBackup(file)
          }} />
        <div className="mt-2 border-t border-border pt-2">
          <StartOver download={download} disabled={restoring} />
        </div>
      </div>
      {preview && <Sheet title="Restore backup" onClose={() => { if (!restoring) setPreview(null) }}>
        <p className="mb-4 text-[15px] text-ink-secondary">This adds or updates {preview.added} records and removes {preview.removed}. {preview.skipped} couldn't be read.</p>
        <div className="flex gap-2">
          <button type="button" className={quiet} disabled={restoring} onClick={() => setPreview(null)}>Cancel</button>
          <button type="button" className={primary} disabled={restoring} onClick={() => void restore()}>Restore</button>
        </div>
      </Sheet>}
      <p role="status" className={message ? note : 'sr-only'}>{message}</p>
    </>
  )
}
