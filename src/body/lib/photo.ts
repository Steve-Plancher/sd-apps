import { PHOTO_BYTES } from '../../../supabase/functions/body-ai/checks'

const MAX_EDGE = 1024

export async function prepareMealPhoto(file: File): Promise<string> {
  const url = URL.createObjectURL(file)
  try {
    const image = new Image()
    image.src = url
    await image.decode()
    const canvas = document.createElement('canvas')
    const context = canvas.getContext('2d', { alpha: false })
    if (!context) throw new Error('Photo processing is unavailable')

    const largest = Math.max(image.naturalWidth, image.naturalHeight)
    if (!largest) throw new Error('The photo is empty')

    for (const edge of [MAX_EDGE, 768, 512, 256]) {
      const scale = Math.min(1, edge / largest)
      canvas.width = Math.max(1, Math.round(image.naturalWidth * scale))
      canvas.height = Math.max(1, Math.round(image.naturalHeight * scale))
      context.fillStyle = 'white'
      context.fillRect(0, 0, canvas.width, canvas.height)
      context.drawImage(image, 0, 0, canvas.width, canvas.height)
      for (const quality of [0.86, 0.7, 0.5]) {
        const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', quality))
        if (!blob || blob.type !== 'image/jpeg' || blob.size >= PHOTO_BYTES) continue
        return await new Promise<string>((resolve, reject) => {
          const reader = new FileReader()
          reader.onload = () => resolve(String(reader.result))
          reader.onerror = () => reject(new Error('The photo could not be read'))
          reader.readAsDataURL(blob)
        })
      }
    }
    throw new Error('The photo could not be made small enough')
  } finally {
    URL.revokeObjectURL(url)
  }
}
