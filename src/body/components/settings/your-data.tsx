import { Download, Upload } from 'lucide-react'
import { useRef, useState } from 'react'
import { card, note, quiet } from '@/body/components/settings/ui'
import { dayKey } from '@/body/lib/week'
import { useStore } from '@/body/store'
import type { SyncState } from '@/body/sync'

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

  const download = () => {
    const url = URL.createObjectURL(new Blob([JSON.stringify(store.backup())], { type: 'application/json' }))
    const a = document.createElement('a')
    a.href = url
    a.download = `sdbt-backup-${dayKey()}.json`
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 10000)
    setMessage('Backup downloaded. It holds your health data, so keep it somewhere private.')
  }
  const restore = async (file: File) => {
    try {
      const n = store.restore(JSON.parse(await file.text()))
      setMessage(store.error ?? (n ? `Restored ${n} ${n === 1 ? 'record' : 'records'}.` : 'Everything in that backup is already here.'))
    } catch {
      setMessage('That isn’t an SDBT backup file, so nothing changed.')
    }
  }

  return (
    <>
      <div className={`${card} p-2`}>
        <p className="px-2 py-2 text-[15px] text-ink-secondary">{SYNC_TEXT[sync]}</p>
        <div className="flex flex-wrap">
          <button type="button" onClick={download} className={quiet}><Download size={18} aria-hidden="true" /> Download backup</button>
          <button type="button" onClick={() => picker.current?.click()} className={quiet}><Upload size={18} aria-hidden="true" /> Restore</button>
        </div>
        <input ref={picker} type="file" accept="application/json,.json" className="hidden" tabIndex={-1} aria-label="Backup file"
          onChange={(e) => {
            const file = e.target.files?.[0]
            e.target.value = ''
            if (file) void restore(file)
          }} />
      </div>
      <p role="status" className={message ? note : 'sr-only'}>{message}</p>
    </>
  )
}
