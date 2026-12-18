import { liveQuery } from 'dexie'
import { useEffect, useState } from 'react'
import type { Photo } from '@/body/db'
import { newId, useStore, type BodyStore } from '@/body/store'
import type { DayKey } from '@/lib/dates'

const MAX_EDGE = 1600

/** Drawn again at a sensible size, which also drops the place and camera details phones put in photos. */
async function clean(file: File): Promise<Blob> {
  const url = URL.createObjectURL(file)
  try {
    const image = new Image()
    image.src = url
    await image.decode()
    const scale = Math.min(1, MAX_EDGE / Math.max(image.naturalWidth, image.naturalHeight))
    const canvas = document.createElement('canvas')
    canvas.width = Math.round(image.naturalWidth * scale)
    canvas.height = Math.round(image.naturalHeight * scale)
    canvas.getContext('2d', { alpha: false })!.drawImage(image, 0, 0, canvas.width, canvas.height)
    const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, 'image/jpeg', 0.86))
    if (!blob) throw new Error('The photo could not be read')
    return blob
  } finally {
    URL.revokeObjectURL(url)
  }
}

export async function addPhoto(store: BodyStore, file: File, date: DayKey) {
  const image = await clean(file)
  await store.db.photos.add({ id: newId(), date, addedAt: new Date().toISOString(), image })
  // Photos have no other copy, so ask the browser not to clear them when space runs low.
  void navigator.storage?.persist?.()
}

export const removePhoto = (store: BodyStore, id: string) => store.db.photos.delete(id)

export type ShownPhoto = Omit<Photo, 'image'> & { url: string }

/** Every photo, oldest first, with an address an <img> can use. null while loading, 'error' when unreadable. */
export function usePhotos(): ShownPhoto[] | null | 'error' {
  const store = useStore()
  const [photos, setPhotos] = useState<ShownPhoto[] | null | 'error'>(null)
  useEffect(() => {
    const urls = new Map<string, string>()
    const watching = liveQuery(() => store.db.photos.orderBy('date').toArray()).subscribe({
      next: (rows) => {
        for (const [id, url] of urls) if (!rows.some((row) => row.id === id)) { URL.revokeObjectURL(url); urls.delete(id) }
        setPhotos(rows.map(({ image, ...row }) => {
          if (!urls.has(row.id)) urls.set(row.id, URL.createObjectURL(image))
          return { ...row, url: urls.get(row.id)! }
        }).sort((a, b) => a.date.localeCompare(b.date) || a.addedAt.localeCompare(b.addedAt)))
      },
      error: () => setPhotos('error'),
    })
    return () => {
      watching.unsubscribe()
      for (const url of urls.values()) URL.revokeObjectURL(url)
    }
  }, [store])
  return photos
}
