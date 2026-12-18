import { BODY_BYTES } from './checks.ts'

const REQUEST_READ_MS = 5_000
export const MODEL_RESPONSE_BYTES = 256 * 1024

export class BodyError extends Error {
  constructor(readonly status: 400 | 408 | 413) {
    super(status === 413 ? 'Request too large' : 'Invalid request')
  }
}

export async function readText(message: Request | Response, limit: number, signal: AbortSignal): Promise<string> {
  if (Number(message.headers.get('content-length')) > limit) {
    void message.body?.cancel().catch(() => {})
    throw new BodyError(413)
  }
  if (!message.body) throw new BodyError(400)

  const reader = message.body.getReader()
  const decoder = new TextDecoder('utf-8', { fatal: true })
  const abort = () => { void reader.cancel().catch(() => {}) }
  signal.addEventListener('abort', abort, { once: true })

  let size = 0
  let body = ''
  try {
    signal.throwIfAborted()
    for (;;) {
      const { value, done } = await reader.read()
      signal.throwIfAborted()
      if (done) break
      size += value.byteLength
      if (size > limit) throw new BodyError(413)
      body += decoder.decode(value, { stream: true })
    }
    return body + decoder.decode()
  } catch (error) {
    abort()
    if (signal.aborted) throw new BodyError(408)
    throw error instanceof BodyError ? error : new BodyError(400)
  } finally {
    signal.removeEventListener('abort', abort)
    reader.releaseLock()
  }
}

export async function readJson(request: Request, deadline = AbortSignal.timeout(REQUEST_READ_MS)): Promise<unknown> {
  try {
    return JSON.parse(await readText(request, BODY_BYTES, AbortSignal.any([deadline, request.signal])))
  } catch (error) {
    throw error instanceof BodyError ? error : new BodyError(400)
  }
}
