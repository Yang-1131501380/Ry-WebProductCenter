import { publicObjectUrl } from '../../core/content/collab-paths.mjs'
import { randomUUID } from 'node:crypto'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { pool } from '../server/store.ts'
import type { RowDataPacket } from 'mysql2'

import { qiniu, signGrant, statObject, uploadToken, verifyGrant } from './qiniu.ts'
import { json } from '../server/entry.ts'
import { attachmentPreview } from './attachment-preview.ts'
const uuid = /^[0-9a-f-]{36}$/
export async function migrateResources() {
  await pool.query(
    `CREATE TABLE IF NOT EXISTS collab_resource_commands (chapter_id CHAR(36) NOT NULL, request_id CHAR(36) NOT NULL, PRIMARY KEY(chapter_id,request_id)) ENGINE=InnoDB`,
  )
  await pool.query(`CREATE TABLE IF NOT EXISTS collab_resources (
    resource_id CHAR(36) PRIMARY KEY, object_key VARBINARY(750) NOT NULL UNIQUE,
    filename VARCHAR(255) NOT NULL, bytes BIGINT UNSIGNED NOT NULL,
    qetag CHAR(28) NOT NULL, sha256 CHAR(64) NOT NULL
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`)
  const [[column]] = await pool.query<RowDataPacket[]>("SHOW COLUMNS FROM collab_resources LIKE 'object_key'")
  if (column.Type !== 'varbinary(750)') await pool.query('ALTER TABLE collab_resources MODIFY object_key VARBINARY(750) NOT NULL')
  await pool.query('ALTER TABLE collab_resources ADD COLUMN IF NOT EXISTS owner_manual_id CHAR(36) NULL')
}
async function findResource(id: string) {
  if (!uuid.test(id)) throw Error('资源 ID 无效')
  const [rows] = await pool.execute<RowDataPacket[]>(
    'SELECT * FROM collab_resources WHERE resource_id=?',
    [id],
  )
  return rows[0] ?? null
}
export async function resource(id: string) {
  const row = await findResource(id)
  if (!row) throw Error('未找到已核验的资源')
  return row
}
export async function resourceRoute(
  req: IncomingMessage,
  res: ServerResponse,
  session: string,
) {
  const url = new URL(req.url!, 'http://localhost')
  const preview = /^\/api\/resources\/([0-9a-f-]{36})\/preview(\/pdf)?$/.exec(url.pathname)
  if (req.method === 'GET' && preview) {
    return attachmentPreview(res, preview[1], Boolean(preview[2]), async id => {
      const row = await findResource(id)
      if (!row) return null
      return {
        filename: String(row.filename ?? ''),
        bytes: Number(row.bytes),
        object_key: Buffer.isBuffer(row.object_key) ? row.object_key.toString('utf8') : String(row.object_key ?? ''),
        sha256: String(row.sha256 ?? ''),
        qetag: row.qetag == null ? undefined : String(row.qetag),
      }
    }, url.searchParams)
  }
  if (
    req.method === 'GET' &&
    /^\/api\/resources\/[0-9a-f-]{36}$/.test(url.pathname)
  ) {
    const row = await resource(url.pathname.slice('/api/resources/'.length))
    const base = new URL(process.env.COLLAB_QINIU_PUBLIC_BASE || 'https://img.ruiyanrobot.com')
    if (base.protocol !== 'https:') throw Error('资源域名无效')
    res
      .writeHead(302, {
        Location: publicObjectUrl(base.href,String(row.object_key)),
      })
      .end()
    return
  }
  if (req.method !== 'POST' || !['/api/resources', '/api/resources/upload-token'].includes(url.pathname)) return res.writeHead(404).end()
  const chunks: Buffer[] = []
  let length = 0
  for await (const chunk of req.iterator({ destroyOnReturn: false })) {
    length += chunk.length
    if (length > 4096) return res.writeHead(413, { Connection: 'close' }).end()
    chunks.push(chunk)
  }
  let input: Record<string, unknown>
  try { input = JSON.parse(Buffer.concat(chunks).toString()) } catch { return res.writeHead(400).end() }
  if (!input || typeof input !== 'object') return res.writeHead(400).end()
  const now = Math.floor(Date.now() / 1000)
  if (url.pathname.endsWith('/upload-token')) {
    const { chapterId, kind, filename, bytes } = input
    if (typeof chapterId !== 'string' || !uuid.test(chapterId) || (kind !== 'media' && kind !== 'attachment') ||
      typeof filename !== 'string' || !filename.trim() || filename.length > 255 || (/[/\\]/.test(filename) || Array.from(filename).some(ch => ch.charCodeAt(0) < 32)) ||
      typeof bytes !== 'number' || !Number.isSafeInteger(bytes) || bytes < 1) return res.writeHead(400).end()
    const [[owner]] = await pool.execute<RowDataPacket[]>('SELECT manual_id FROM collab_chapters WHERE chapter_id=?', [chapterId])
    if (!owner) return res.writeHead(409).end()
    const config = qiniu(), key = `collab/${randomUUID()}`, deadline = now + 3600
    const ticket = signGrant(config, { key, manualId: String(owner.manual_id), filename, bytes, deadline, session })
    return json(res, 200, { key, endpoint: config.endpoint, token: uploadToken(config, key, bytes, deadline), ticket })
  }
  if (typeof input.ticket !== 'string') return res.writeHead(400).end()
  const config = qiniu()
  const grant = verifyGrant(config, input.ticket, session, now)
  if (!grant) return res.writeHead(400).end()
  const remote = await statObject(config, grant.key)
  if (!remote || remote.bytes !== grant.bytes) return res.writeHead(409).end()
  await pool.execute(`INSERT INTO collab_resources (resource_id,object_key,filename,bytes,qetag,sha256,owner_manual_id)
    VALUES (?,?,?,?,?,'',?) ON DUPLICATE KEY UPDATE resource_id=resource_id`,
    [grant.key.slice('collab/'.length), grant.key, grant.filename, grant.bytes, remote.hash, grant.manualId])
  return json(res, 201, { resourceId: grant.key.slice('collab/'.length), filename: grant.filename })
}
