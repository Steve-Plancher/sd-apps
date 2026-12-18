const HOME = '/#/today'
const BRAIN = /^#\/(?:today|tasks\/\d+|habits(?:\/\d+)?|insights|settings(?:\/history)?)$/
const BODY = /^#\/body(?:\/(?:home|training|nutrition|body|progress|settings)(?:\/[^/#?]+)?)?$/

export function pushTarget(value: unknown, origin: string): string {
  if (typeof value !== 'string' || value.length > 2048) return HOME
  try {
    const url = new URL(value, origin)
    if (url.origin !== origin || url.username || url.password || url.pathname !== '/' || url.search) return HOME
    if (!BRAIN.test(url.hash) && !BODY.test(url.hash)) return HOME
    decodeURIComponent(url.hash)
    return '/' + url.hash
  } catch {
    return HOME
  }
}

export function pushPayload(value: unknown, origin: string) {
  const data = value && typeof value === 'object' && !Array.isArray(value) ? value : {}
  const text = (key: string, max: number) => {
    const field: unknown = Reflect.get(data, key)
    return typeof field === 'string' ? field.slice(0, max) : undefined
  }
  return {
    title: text('title', 120) || 'SDSB',
    body: text('body', 1024) || '',
    tag: text('tag', 128),
    url: pushTarget(Reflect.get(data, 'url'), origin),
  }
}
