import { pool } from './store.ts'
import type { RowDataPacket } from 'mysql2'
import { batchRequest, readBatch, UnknownBatch } from '../resources/batch.ts'
import { handleHistory } from './history-command.ts'
import { pruneHistory } from './history.ts'
import { Hocuspocus } from '@hocuspocus/server'
import { WebSocketServer, type WebSocket } from 'ws'
import type { IncomingMessage, ServerResponse, Server } from 'node:http'
import * as Y from 'yjs'
import { acquire, commitBody as persist, frameGate, noteAuthor, ObsoleteRoom } from './durable-body.ts'
import { handleReplacement } from '../resources/replace.ts'
import { chapterRoom, checkRoom } from './generation.ts'
import { authenticateSession, type SessionUser } from './auth.ts'
import { contentType, json, origin, readCookie, readRequestBody, sessionCookie } from './entry.ts'

async function admit(room: string, body = false) {
  const release = await acquire(chapterRoom(room).id)
  try { return await checkRoom(room, body) } finally { release() }
}
export type AuthContext = Readonly<{ authUser: Readonly<Pick<SessionUser, 'openId' | 'name' | 'avatarUrl' | 'sessionId'>> }>
function createEngine() {
  const engine: Hocuspocus = new Hocuspocus({
    ...frameGate,
    async onAuthenticate({ documentName, context }) {
      if (!(context as AuthContext).authUser) throw new Error('unauthorized')
      await admit(documentName)
    },
    async onLoadDocument({ documentName, document }) {
      Y.applyUpdate(document, (await admit(documentName, true)).body)
    },
    async onChange({ document, connection }) {
      if (connection) noteAuthor(document, (connection.context as AuthContext).authUser.name)
    },
    async onStoreDocument({ document }) {
      try { await persist(document) } catch (error) {
        if (error instanceof ObsoleteRoom) return
        document.broadcastStateless(JSON.stringify({ type: 'save-error' }))
        throw new Error('章节写入 MariaDB 失败')
      }
    },
    async onStateless({ document, connection, payload }) {
      const { name } = (connection.context as AuthContext).authUser
      if (payload.startsWith('batch:')) {
        connection.sendStateless(await batchRequest(engine, document.name, payload.slice(6), name))
      } else if (payload.startsWith('history:')) {
        await handleHistory(document, connection, payload.slice(8), name)
      } else if (payload.startsWith('resource:')) {
        await handleReplacement(document, connection, payload.slice(9), name)
      } else if (payload === 'checkpoint') {
        try { await persist(document) } catch { connection.sendStateless(JSON.stringify({ type: 'save-error' })) }
      }
    },
  })
  return engine
}

export function createSyncHandlers(config: { now?: () => Date; engine?: Hocuspocus }) {
  const now = config.now ?? (() => new Date())
  const engine = config.engine ?? createEngine()
  const ws = new WebSocketServer({ noServer: true, maxPayload: 8 * 1024 * 1024 })
  const active = new Map<WebSocket, string>()
  let checking = false
  // API and CLI commit revocations to MariaDB. Check only hashes for active peers.
  const monitor = setInterval(async () => {
    if (checking || (!active.size && !engine.documents.size)) return
    checking = true
    try {
      if (active.size) {
        const peers = [...active.entries()]
        const hashes = [...new Set(peers.map(([, digest]) => digest))]
        const [rows] = await pool.query<RowDataPacket[]>(
          'SELECT session_hash FROM collab_sessions WHERE session_hash IN (?) AND revoked_at IS NULL AND expires_at > ?', [hashes, now()],
        )
        const valid = new Set(rows.map(row => row.session_hash))
        for (const [peer, digest] of peers) {
          if (valid.has(digest)) continue
          active.delete(peer)
          peer.close(1008, 'Session ended')
        }
      }
      const rooms = [...engine.documents.keys()]
      if (!rooms.length) return
      const ids = rooms.map(room => chapterRoom(room).id)
      const [rows] = await pool.query<RowDataPacket[]>('SELECT chapter_id FROM collab_deleted_chapters WHERE chapter_id IN (?)', [ids])
      const removed = new Set(rows.map(row => row.chapter_id))
      for (const room of rooms) {
        if (!removed.has(chapterRoom(room).id)) continue
        engine.documents.get(room)?.broadcastStateless(JSON.stringify({ type: 'chapter-deleted' }))
        engine.closeConnections(room)
      }
    } catch { console.error('协同会话状态检查失败') } finally { checking = false }
  }, 3000).unref()
  let pruning = false
  async function sweep() {
    if (pruning) return
    pruning = true
    try {
      await pruneHistory()
      await pool.execute('DELETE FROM collab_oauth_states WHERE expires_at <= ? LIMIT 1000', [now()])
      await pool.execute('DELETE FROM collab_sessions WHERE expires_at <= ? LIMIT 1000', [now()])
    } catch { console.error('协同过期数据清理失败') } finally { pruning = false }
  }
  const prune = setInterval(sweep, 3600000).unref()
  async function batch(req: IncomingMessage, res: ServerResponse, user: SessionUser) {
    if (req.headers.origin !== origin.origin) return res.writeHead(403).end()
    if (contentType(req) !== 'application/json') return res.writeHead(415).end()
    const match = /^\/batches\/([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})$/.exec(req.url ?? '')
    if (!match) return res.writeHead(404).end()
    if (req.method !== 'GET' && req.method !== 'POST') return res.writeHead(405).end()
    let retry = false
    if (req.method === 'POST') {
      const body = await readRequestBody(req, 1024)
      if (body === null) return res.writeHead(413, { Connection: 'close' }).end()
      try {
        const command = body.length ? JSON.parse(body.toString()) : { retry: true }
        if (typeof command?.retry !== 'boolean') return res.writeHead(400).end()
        retry = command.retry
      } catch { return res.writeHead(400).end() }
    }
    try { return json(res, 200, await readBatch(engine, match[1], retry, user.name)) }
    catch (error) { if (error instanceof UnknownBatch) return res.writeHead(404).end(); throw error }
  }
  function attach(server: Server) {
    server.on('upgrade', async (req, socket, head) => {
      const reject = (status: string) => socket.end(`HTTP/1.1 ${status}\r\nConnection: close\r\n\r\n`)
      const onSocketError = () => socket.destroy()
      socket.on('error', onSocketError)
      if (req.url !== '/sync' || req.headers.origin !== origin.origin) return reject('403 Forbidden')
      try {
        const user = await authenticateSession(readCookie(req, sessionCookie), { now })
        if (!user) return reject('401 Unauthorized')
        if (socket.destroyed) return
        ws.handleUpgrade(req, socket, head, peer => {
          socket.off('error', onSocketError)
          active.set(peer, user.sessionHash)
          const { openId, name, avatarUrl, sessionId } = user
          const context: AuthContext = Object.freeze({ authUser: Object.freeze({ openId, name, avatarUrl, sessionId }) })
          const client = engine.handleConnection(peer, new Request(new URL('/sync', origin)), context)
          peer.on('message', (data, binary) => {
            if (!active.has(peer)) return
            if (binary && Buffer.isBuffer(data)) client.handleMessage(data)
            else peer.close(1003)
          })
          peer.on('pong', () => client.touch())
          peer.on('close', () => { active.delete(peer); client.handleClose() })
          peer.on('error', () => peer.terminate())
        })
      } catch (error) {
        console.error('协同 WebSocket 鉴权或升级失败：', error)
        reject('500 Internal Server Error')
      }
    })
    server.once('listening', () => void sweep())
    server.once('close', () => { clearInterval(monitor); clearInterval(prune); ws.close() })
    return () => { for (const peer of ws.clients) peer.terminate() }
  }
  return { batch, attach }
}
