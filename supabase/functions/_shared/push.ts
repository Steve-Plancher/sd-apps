const PROVIDERS = [
  'fcm.googleapis.com',
  'updates.push.services.mozilla.com',
  'push.services.mozilla.com',
  'web.push.apple.com',
  'notify.windows.com',
]
// Disallow raw URL controls and separators that can change the parsed authority.
// oxlint-disable-next-line no-control-regex
const AUTHORITY = /^https:\/\/[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)*(?::0*443)?(?:[/?][^\x00-\x20\x7f#\\]*)?$/i

export function pushEndpoint(endpoint: string): URL | null {
  const authority = AUTHORITY.exec(endpoint)
  if (!authority || authority[0] !== endpoint) return null
  try {
    const url = new URL(endpoint)
    return url.protocol === 'https:' && !url.port && !url.username && !url.password &&
      PROVIDERS.some((host) => url.hostname === host || url.hostname.endsWith(`.${host}`)) ? url : null
  } catch {
    return null
  }
}

type PushRequest = { method: string; headers: Record<string, string | number>; body?: Uint8Array | null }

/** Send the encrypted request without automatically following redirects. */
export async function deliverPush(endpoint: URL, request: PushRequest, send = fetch): Promise<number> {
  const headers = new Headers()
  for (const [name, value] of Object.entries(request.headers)) headers.set(name, String(value))
  const response = await send(endpoint, {
    method: request.method,
    headers,
    body: request.body ? Uint8Array.from(request.body) : null,
    redirect: 'error',
    signal: AbortSignal.timeout(10_000),
  })
  void response.body?.cancel().catch(() => {})
  return response.status
}
