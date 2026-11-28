import { createServer, type IncomingMessage, type ServerResponse } from 'node:http'

export const origin = new URL(process.env.COLLAB_ORIGIN ?? 'http://127.0.0.1:18300')
if (!['http:', 'https:'].includes(origin.protocol) || (process.env.COLLAB_ORIGIN && origin.origin !== process.env.COLLAB_ORIGIN))
  throw new Error('COLLAB_ORIGIN 必须为标准 HTTP(S) origin')
export const bind = process.env.COLLAB_BIND || '127.0.0.1'
if (bind !== '127.0.0.1') throw new Error('COLLAB_BIND 必须为 127.0.0.1')
export const port = Number(process.env.COLLAB_PORT || 18300)
export const sessionCookie = 'collab_session'
export const stateCookie = 'collab_oauth_state'
export const callbackPath = '/api/auth/feishu/callback'
export function cookie(name: string, value: string, path: string, maxAge: number) {
  return `${name}=${value}; Path=${path}; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${origin.protocol === 'https:' ? '; Secure' : ''}`
}
export function readCookie(req: IncomingMessage, name: string) {
  for (const part of (req.headers.cookie ?? '').split(';')) {
    const field = part.trim()
    if (field.startsWith(name + '=')) return field.slice(name.length + 1)
  }
  return ''
}
export function contentType(req: IncomingMessage) {
  return req.headers['content-type']?.split(';', 1)[0].trim().toLowerCase()
}
export function json(res: ServerResponse, status: number, data: unknown) {
  res.writeHead(status, { 'Content-Type': 'application/json' }).end(JSON.stringify(data))
}
export function unauthorized(res: ServerResponse) {
  json(res, 401, { error: 'UNAUTHORIZED' })
}
export async function readRequestBody(req: IncomingMessage, maxBytes: number): Promise<Buffer | null> {
  const chunks: Buffer[] = []
  let length = 0
  for await (const chunk of req.iterator({ destroyOnReturn: false })) {
    const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk)
    length += buf.length
    if (length > maxBytes) return null
    chunks.push(buf)
  }
  return Buffer.concat(chunks)
}
export function createHttpServer(handler: (req: IncomingMessage, res: ServerResponse) => Promise<unknown>) {
  return createServer((req, res) => {
    res.setHeader('Cache-Control', 'no-store')
    res.setHeader('Pragma', 'no-cache')
    res.setHeader('X-Content-Type-Options', 'nosniff')
    res.setHeader('X-Robots-Tag', 'noindex, nofollow, noarchive')
    void handler(req, res).catch(() => {
      if (res.headersSent) res.destroy()
      else json(res, 503, { error: 'SERVICE_UNAVAILABLE' })
    })
  })
}
