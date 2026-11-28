import { retireOfflineShell } from '../offline-shell.mjs'
import { bind, callbackPath, contentType, cookie, createHttpServer, json, origin, readCookie, sessionCookie, stateCookie, unauthorized } from './entry.ts'
import { authenticateSession, completeFeishuLogin, createFeishuAdapter, createOAuthState, consumeOAuthState, revokeSession } from './auth.ts'
import { spreadsheetPreview } from './spreadsheet-preview.ts'
import { chapterPreview } from './chapter-preview.ts'
import { publicationStatus } from './publication-status.ts'
import { versions } from './history.ts'
import { resourceRoute } from '../resources/storage.ts'
import { externalAttachmentPreview } from '../resources/attachment-preview.ts'
import { externalPreviewSource, previewSources } from '../resources/preview-source.ts'
import { createHash } from 'node:crypto'
import type { RowDataPacket } from 'mysql2/promise'
import { PreviewLimit } from '../resources/preview-render.mjs'
import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { projectRoot } from '../../core/filesystem/paths.mjs'
import { treeRequest } from './tree-route.ts'
import { chapters, pool } from './store.ts'
import { listWorkbenchManuals } from './products.ts'
import { productRequest } from './products-route.ts'
import { createSyncHandlers } from './sync.ts'
import type { IncomingMessage, ServerResponse, Server } from 'node:http'
import type { Hocuspocus } from '@hocuspocus/server'

const root = path.join(projectRoot, 'dist-collab')
const writes = new Set(['POST', 'PUT', 'PATCH', 'DELETE'])
const loginPath = '/api/auth/feishu'
async function localAttachmentBytes(digest: string, limit: number) {
  const [[row]] = await pool.execute<RowDataPacket[]>('SELECT SUM(OCTET_LENGTH(body)) bytes, COUNT(*) parts FROM collab_publish_local_chunks WHERE digest=?', [digest])
  if (!Number(row.parts)) return null
  if (Number(row.bytes) > limit || Number(row.parts) > Math.ceil(limit / (4 * 1024 * 1024))) throw new PreviewLimit()
  const [chunks] = await pool.execute<RowDataPacket[]>('SELECT body FROM collab_publish_local_chunks WHERE digest=? ORDER BY part', [digest])
  const data = Buffer.concat(chunks.map(chunk => chunk.body))
  if (createHash('sha256').update(data).digest('hex') !== digest) throw Error('Local attachment mismatch')
  return data
}

export function createCollabServer(config: { port?: number; host?: string; now?: () => Date; engine?: Hocuspocus; serveDevelopment?: (req: IncomingMessage, res: ServerResponse) => void; adapter?: ReturnType<typeof createFeishuAdapter> } = {}): Server {
  const appId = process.env.FEISHU_APP_ID || ''
  const appSecret = process.env.FEISHU_APP_SECRET || ''
  const redirectUri = process.env.FEISHU_REDIRECT_URI
  const adapter = config.adapter ?? createFeishuAdapter({ appId, appSecret, redirectUri })
  const clock = { now: config.now }
  const sync = createSyncHandlers(config)
  const server = createHttpServer(async (req, res) => {
    const url = new URL(req.url!, origin)
    const route = url.pathname
    if (url.origin !== origin.origin || !req.url?.startsWith('/')) return res.writeHead(400).end()
    if (req.method === 'GET' && route === loginPath) {
      if (!appId || (!appSecret && !config.adapter) || redirectUri !== new URL(callbackPath, origin).href)
        return json(res, 503, { error: 'LOGIN_UNAVAILABLE' })
      const { state, stateHash } = await createOAuthState(clock)
      res.setHeader('Set-Cookie', cookie(stateCookie, stateHash, callbackPath, 600))
      const target = new URL('https://accounts.feishu.cn/open-apis/authen/v1/authorize')
      target.search = new URLSearchParams({ client_id: appId, redirect_uri: redirectUri, response_type: 'code', state }).toString()
      return res.writeHead(302, { Location: target.href }).end()
    }
    if (req.method === 'GET' && route === callbackPath) {
      res.setHeader('Referrer-Policy', 'no-referrer')
      const clear = cookie(stateCookie, '', callbackPath, 0)
      if (!await consumeOAuthState(url.searchParams.get('state') ?? '', readCookie(req, stateCookie), clock))
        return json(res, 403, { error: 'LOGIN_FAILED' })
      res.setHeader('Set-Cookie', clear)
      try {
        const id = await completeFeishuLogin(url.searchParams.get('code') ?? '', appId, adapter, clock)
        res.setHeader('Set-Cookie', [cookie(sessionCookie, id, '/', 604800), clear])
        return res.writeHead(302, { Location: '/' }).end()
      } catch {
        return json(res, 403, { error: 'LOGIN_FAILED' })
      }
    }

    if (req.method === 'GET' && route === '/offline.js')
      return res.writeHead(200, { 'Cache-Control': 'no-store', 'Content-Type': 'text/javascript' }).end(retireOfflineShell)

    const file = route === '/' ? 'index.html'
      : /^\/assets\/[\w-]+\.(js|css|woff2)$/.test(route) ? route.slice(1) : null
    if (config.serveDevelopment && req.method === 'GET' && route !== '/' && !/^\/(api|sync|batches)(?:\/|$)/.test(route))
      return config.serveDevelopment(req, res)
    const publicAsset = req.method === 'GET' && route !== '/' && file !== null
    if (!publicAsset) {
      const session = await authenticateSession(readCookie(req, sessionCookie), clock)
      if (!session) {
        if (route === '/' && req.method === 'GET' && req.headers.accept?.includes('text/html'))
          return res.writeHead(302, { Location: new URL(loginPath, origin).href }).end()
        return unauthorized(res)
      }
      if (writes.has(req.method ?? '')) {
        if (req.headers.origin !== origin.origin) return res.writeHead(403).end()
        if (contentType(req) !== 'application/json') return res.writeHead(415).end()
      }
      if (route === '/api/auth/logout' && req.method === 'POST') {
        await revokeSession(session.sessionId, clock)
        res.setHeader('Set-Cookie', cookie(sessionCookie, '', '/', 0))
        return res.writeHead(204).end()
      }
      res.setHeader('Set-Cookie', cookie(sessionCookie, session.sessionId, '/', 604800))
      if (route.startsWith('/batches/')) return sync.batch(req, res, session)
      if (route === '/api/auth/me' && req.method === 'GET') {
        const { openId, name, avatarUrl } = session
        return json(res, 200, { openId, name, avatarUrl })
      }
      if (/^\/api\/resources(?:\/|$)/.test(route)) return resourceRoute(req, res, session.sessionHash)
      if (route === '/api/tree' && req.method === 'POST') return treeRequest(req, res, session.name)
      if (/^\/api\/products(?:\/|$)/.test(route)) return productRequest(req, res, route)
      if (req.method !== 'GET') return res.writeHead(405).end()
      if (route === '/api/publication-status') return json(res, 200, await publicationStatus())
      if (route === '/api/preview/sources') return json(res, 200, previewSources())
      if (route === '/api/preview') {
        const source = externalPreviewSource(url.searchParams.get('url') || '')
        if (!source) return json(res, 400, { error: 'ATTACHMENT_SOURCE_NOT_ALLOWED' })
        if ('resourceId' in source) {
          const encoding = url.searchParams.get('encoding')
          const query = encoding ? `?${new URLSearchParams({ encoding })}` : ''
          return res.writeHead(302, { Location: `/api/resources/${source.resourceId}/preview${url.searchParams.get('view') === 'pdf' ? '/pdf' : ''}${query}` }).end()
        }
        const digest = 'digest' in source ? source.digest : undefined
        return externalAttachmentPreview(res, source, url.searchParams, digest ? limit => localAttachmentBytes(digest, limit) : undefined)
      }
      if (route === '/api/spreadsheet-preview') {
        const html = await spreadsheetPreview(url.searchParams.get('source') || '')
        if (!html) return res.writeHead(404).end('Spreadsheet not registered')
        return res.writeHead(200, {
          'Content-Type': 'text/html; charset=utf-8',
          'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
          'Referrer-Policy': 'no-referrer',
          'Cache-Control': 'no-store',
          'X-Content-Type-Options': 'nosniff',
        }).end(html)
      }
      const preview = /^\/api\/chapters\/([0-9a-f-]{36})\/preview$/.exec(route)
      if (preview) {
        const html = await chapterPreview(preview[1])
        if (!html) return res.writeHead(404).end()
        return res.writeHead(200, {
          'Content-Type': 'text/html; charset=utf-8',
          'Content-Security-Policy': "default-src 'none'; img-src 'self' https: data:; media-src 'self' https: data:; frame-src 'self'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
          'Referrer-Policy': 'no-referrer',
        }).end(html)
      }
      const history = /^\/api\/chapters\/([0-9a-f-]{36})\/history$/.exec(route)
      if (history) {
        const before = Number(url.searchParams.get('before') ?? 4294967296)
        if (!Number.isSafeInteger(before) || before < 1) return res.writeHead(400).end()
        return json(res, 200, await versions(history[1], before))
      }
      if (route === '/api/chapters') return json(res, 200, { chapters: await chapters(), manuals: await listWorkbenchManuals(pool) })
    }
    if (config.serveDevelopment && req.method === 'GET' && route === '/') return config.serveDevelopment(req, res)
    if (!file) return res.writeHead(404).end()
    const body = await readFile(path.join(root, file))
    const type = file.endsWith('.js') ? 'text/javascript' : file.endsWith('.css') ? 'text/css' : file.endsWith('.woff2') ? 'font/woff2' : 'text/html; charset=utf-8'
    return res.writeHead(200, { 'Content-Type': type }).end(body)
  })
  const disconnect = sync.attach(server)
  const close = server.close.bind(server)
  server.close = callback => { disconnect(); return close(callback) }
  if (config.port !== undefined) server.listen(config.port, config.host ?? bind)
  return server
}
