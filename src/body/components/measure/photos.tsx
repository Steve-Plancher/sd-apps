import { ChevronsLeftRight, ImagePlus, Trash2 } from 'lucide-react'
import { useRef, useState, type CSSProperties } from 'react'
import { Sheet } from '@/body/components/exercise-media'
import { dateLabel } from '@/body/lib/measure'
import { dayKey } from '@/body/lib/week'
import { addPhoto, removePhoto, usePhotos, type ShownPhoto } from '@/body/photos'
import { useStore } from '@/body/store'
import { focus, panel, primary, secondary } from './fields'

export function ProgressPhotos() {
  const store = useStore()
  const photos = usePhotos()
  const picker = useRef<HTMLInputElement>(null)
  const [date, setDate] = useState(dayKey())
  const [message, setMessage] = useState('')
  const [chosen, setChosen] = useState<{ before?: string; after?: string }>({})
  const [removing, setRemoving] = useState<ShownPhoto | null>(null)
  const list = Array.isArray(photos) ? photos : []
  const before = list.find((p) => p.id === chosen.before) ?? list[0]
  const after = list.find((p) => p.id === chosen.after) ?? list.at(-1)

  const add = async (file: File) => {
    try {
      await addPhoto(store, file, date > dayKey() || !date ? dayKey() : date)
      setMessage('Photo saved on this device.')
    } catch {
      setMessage('This photo couldn’t be saved. Try another one.')
    }
  }
  const remove = async () => {
    if (!removing) return
    try {
      await removePhoto(store, removing.id)
      setMessage('Photo deleted.')
    } catch {
      setMessage('This photo couldn’t be deleted. Try again.')
    }
    setRemoving(null)
  }

  return (
    <div className="space-y-3">
      {before && after && before.id !== after.id && (
        <section aria-label="Compare two photos" className={panel}>
          <Compare before={before} after={after} />
          <div className="mt-3 grid grid-cols-2 gap-2">
            {([['before', 'Before', before], ['after', 'After', after]] as const).map(([key, label, photo]) => (
              <label key={key} className="grid gap-1 text-[14px] font-semibold text-ink-secondary">{label}
                <select value={photo.id} onChange={(e) => setChosen({ ...chosen, [key]: e.target.value })}
                  className={`min-h-11 w-full rounded-xl border border-border-strong bg-surface-2 px-3 text-base font-normal text-ink ${focus}`}>
                  {list.map((p) => <option key={p.id} value={p.id}>{dateLabel(p.date)}</option>)}
                </select>
              </label>
            ))}
          </div>
        </section>
      )}
      <section aria-label="Add a photo" className={panel}>
        <p className="text-[15px] text-ink-secondary">
          Photos stay on this device. They aren’t sent to your server or put in the backup file, so deleting the app deletes them.
        </p>
        <label className="mt-3 grid gap-1 text-[14px] font-semibold text-ink-secondary">Date taken
          <input type="date" value={date} max={dayKey()} onChange={(e) => setDate(e.target.value)}
            className={`min-h-11 w-full min-w-0 rounded-xl border border-border-strong bg-surface-2 px-3 text-base font-normal text-ink ${focus}`} />
        </label>
        <button type="button" onClick={() => picker.current?.click()} className={`${primary} mt-3 w-full gap-2`}>
          <ImagePlus size={19} aria-hidden="true" /> Add photo
        </button>
        <input ref={picker} type="file" accept="image/*" className="hidden" tabIndex={-1} aria-label="Photo"
          onChange={(e) => {
            const file = e.target.files?.[0]
            e.target.value = ''
            if (file) void add(file)
          }} />
        <p role="status" className={message ? 'mt-2 text-[15px] text-ink' : 'sr-only'}>{message}</p>
        {photos === 'error' && <p role="alert" className="mt-2 text-[15px] text-critical">The photos on this device couldn’t be read.</p>}
      </section>
      {list.length > 0 && (
        <ul aria-label="All photos" className="glass grid grid-cols-3 gap-1.5 rounded-[26px] p-1.5">
          {[...list].reverse().map((photo) => (
            <li key={photo.id} className="relative">
              <img src={photo.url} alt={`Photo from ${dateLabel(photo.date)}`} className="aspect-[3/4] w-full rounded-[20px] bg-holo-back object-cover" />
              <p className="py-1.5 text-center text-[13px] text-ink-secondary">{dateLabel(photo.date)}</p>
              <button type="button" onClick={() => setRemoving(photo)} aria-label={`Delete photo from ${dateLabel(photo.date)}`}
                className={`absolute top-1 right-1 grid size-11 place-items-center rounded-full bg-holo-back/70 text-holo-text ${focus}`}>
                <Trash2 size={17} aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      )}
      {removing && (
        <Sheet title="Delete this photo?" onClose={() => setRemoving(null)}>
          <p className="mb-4 text-[15px] text-ink-secondary">The photo from {dateLabel(removing.date)} has no other copy here. This can’t be undone.</p>
          <button type="button" className={`${primary} w-full`} onClick={() => void remove()}>Delete photo</button>
          <button type="button" className={`${secondary} mt-2 w-full`} onClick={() => setRemoving(null)}>Keep photo</button>
        </Sheet>
      )}
    </div>
  )
}

/** Drag anywhere across the picture. It is a real slider, so arrow keys and screen readers work too. */
function Compare({ before, after }: { before: ShownPhoto; after: ShownPhoto }) {
  const box = useRef<HTMLDivElement>(null)
  return (
    <div ref={box} style={{ '--cut': '50%' } as CSSProperties}
      className="relative aspect-[3/4] max-h-[62dvh] w-full overflow-hidden rounded-[20px] bg-holo-back has-focus-visible:outline-2 has-focus-visible:outline-accent">
      <img src={after.url} alt={`After, ${dateLabel(after.date)}`} className="absolute inset-0 h-full w-full object-contain" />
      <div className="absolute inset-0 bg-holo-back [clip-path:inset(0_calc(100%-var(--cut))_0_0)]">
        <img src={before.url} alt={`Before, ${dateLabel(before.date)}`} className="h-full w-full object-contain" />
      </div>
      <div aria-hidden="true" className="absolute inset-y-0 left-(--cut) w-0.5 -translate-x-1/2 bg-holo-text">
        <span className="absolute top-1/2 left-1/2 grid size-11 -translate-1/2 place-items-center rounded-full bg-holo-text text-holo-back"><ChevronsLeftRight size={20} /></span>
      </div>
      <span aria-hidden="true" className="absolute top-3 left-3 rounded-full bg-holo-back/70 px-3 py-1 text-[13px] font-semibold text-holo-text">{dateLabel(before.date)}</span>
      <span aria-hidden="true" className="absolute top-3 right-3 rounded-full bg-holo-back/70 px-3 py-1 text-[13px] font-semibold text-holo-text">{dateLabel(after.date)}</span>
      <input type="range" min={0} max={100} step={0.1} defaultValue={50} aria-label="How much of the before photo shows"
        onInput={(e) => box.current!.style.setProperty('--cut', `${e.currentTarget.value}%`)}
        className="scrub absolute inset-0 h-full w-full cursor-ew-resize touch-pan-y opacity-0" />
    </div>
  )
}
