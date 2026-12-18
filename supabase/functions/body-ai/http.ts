import { BODY_BYTES } from './checks.ts'

export class BodyError extends Error {
  constructor(readonly status: 400 | 413) {
    super(status === 413 ? 'Request too large' : 'Invalid request')
  }
}

export async function readJson(request: Request): Promise<unknown> {
  if (Number(request.headers.get('content-length')) > BODY_BYTES) throw new BodyError(413)
  if (!request.body) throw new BodyError(400)

  const reader = request.body.getReader()
  const decoder = new TextDecoder('utf-8', { fatal: true })
  let size = 0
  let body = ''
  try {
    for (;;) {
      const { value, done } = await reader.read()
      if (done) break
      size += value.byteLength
      if (size > BODY_BYTES) throw new BodyError(413)
      body += decoder.decode(value, { stream: true })
    }
    return JSON.parse(body + decoder.decode())
  } catch (error) {
    void reader.cancel().catch(() => {})
    throw error instanceof BodyError ? error : new BodyError(400)
  } finally {
    reader.releaseLock()
  }
}
