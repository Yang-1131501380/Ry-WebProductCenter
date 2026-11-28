import { constants } from 'node:fs'
import { access } from 'node:fs/promises'
import type { PoolConnection, RowDataPacket } from 'mysql2/promise'
import * as Y from 'yjs'
import { publishLockName } from '../publish/lock.ts'
import { publicationTarget, readRelease } from '../publish/links.mjs'
import { publicationStatus } from '../server/publication-status.ts'

const REQUIRED_ENV_KEYS = [
  'COLLAB_MARIADB_URL',
  'COLLAB_BIND',
  'COLLAB_PORT',
  'COLLAB_ORIGIN',
  'FEISHU_APP_ID',
  'FEISHU_APP_SECRET',
  'FEISHU_REDIRECT_URI',
  'COLLAB_QINIU_BUCKET',
  'COLLAB_QINIU_AK',
  'COLLAB_QINIU_SK',
  'COLLAB_QINIU_UPLOAD',
  'COLLAB_QINIU_PUBLIC_BASE',
] as const

const OPTIONAL_PATH_KEYS = ['COLLAB_WORK_DIR', 'COLLAB_PUBLISH_TARGET'] as const

type KeyCollision = { object_key: string; sha_count: number; sha256s: string }
type MissingRef = { source: string; id: string; resource_id: string }

export type AssetAuditResult = {
  ok: boolean
  checkedChapters: number
  checkedResources: number
  keyCollisions: KeyCollision[]
  missingReferences: MissingRef[]
}

function errorCode(error: unknown): string | null {
  if (error instanceof Error && 'code' in error && typeof error.code === 'string') return error.code
  return null
}

async function checkWritable(target: string | undefined) {
  if (!target) return { configured: false, writable: null }
  try {
    await access(target, constants.W_OK)
    return { configured: true, writable: true }
  } catch (error) {
    const code = errorCode(error) ?? (error instanceof Error ? error.message : String(error))
    return { configured: true, writable: false, error: code }
  }
}

async function inspectDatabase() {
  const { pool } = await import('../server/store.ts')
  const db = await pool.getConnection()
  try {
    const [[meta]] = await db.query<RowDataPacket[]>(
      'SELECT CURRENT_USER() AS currentUser, DATABASE() AS databaseName, VERSION() AS version',
    )
    const dbName = String(meta.databaseName ?? '')
    const [[locks]] = await db.query<RowDataPacket[]>(
      `SELECT
        IS_USED_LOCK(CONCAT('ry:content:', LEFT(SHA2(DATABASE(), 256), 40))) AS contentLockConnId,
        IS_USED_LOCK(?) AS publishLockConnId`,
      [publishLockName(dbName)],
    )
    const tables = ['collab_manuals', 'collab_chapters', 'collab_resources', 'collab_publish_runs'] as const
    const counts: Record<string, number | null> = {}
    for (const table of tables) {
      try {
        const [[row]] = await db.query<RowDataPacket[]>(`SELECT COUNT(*) AS n FROM \`${table}\``)
        counts[table] = Number(row.n)
      } catch (error) {
        if (errorCode(error) === 'ER_NO_SUCH_TABLE') {
          counts[table] = null
        } else {
          throw error
        }
      }
    }
    return {
      ok: true,
      currentUser: String(meta.currentUser ?? ''),
      database: dbName,
      version: String(meta.version ?? ''),
      locks: {
        contentLockConnId: locks.contentLockConnId ?? null,
        publishLockConnId: locks.publishLockConnId ?? null,
      },
      counts,
    }
  } finally {
    db.release()
  }
}

export async function runDoctor() {
  const env = Object.fromEntries(
    REQUIRED_ENV_KEYS.map((key) => [key, process.env[key]?.trim() ? 'OK' : 'MISSING']),
  )
  const paths = Object.fromEntries(
    await Promise.all(OPTIONAL_PATH_KEYS.map(async (key) => [key, await checkWritable(process.env[key]?.trim())])),
  )
  let database: Record<string, unknown>
  try {
    database = await inspectDatabase()
  } catch (error) {
    database = { ok: false, error: error instanceof Error ? error.message : String(error) }
  }
  const ok = Object.values(env).every((status) => status === 'OK') && database.ok === true
  const report = { ok, nodeVersion: process.version, env, paths, database }
  console.log(JSON.stringify(report, null, 2))
  if (!ok) throw Error('doctor 自检未通过，请根据上述字段排查配置或数据库连接')
}

export async function runStatus() {
  const [release, status] = await Promise.all([readRelease(publicationTarget()), publicationStatus()])
  const report = {
    release,
    pendingCount: status.count,
    pendingChapters: status.pending.length,
    totalChapters: status.chapters.length,
    recentRuns: status.runs.slice(0, 3),
    nightly: status.nightly,
    checkedAt: status.checkedAt,
  }
  console.log(JSON.stringify(report, null, 2))
}

function collectChapterResourceIds(body: Buffer) {
  const found = new Set<string>()
  const doc = new Y.Doc()
  try {
    Y.applyUpdate(doc, body)
    for (const node of doc.getXmlFragment('body').createTreeWalker(() => true)) {
      if (node instanceof Y.XmlElement && ['resourceBlock', 'inlineResource'].includes(node.nodeName)) {
        const resourceId = node.getAttribute('resourceId')
        if (resourceId) found.add(String(resourceId))
      }
    }
  } finally {
    doc.destroy()
  }
  return found
}

async function auditAssetsWithConnection(db: PoolConnection): Promise<AssetAuditResult> {
  const [collisions] = await db.query<(KeyCollision & RowDataPacket)[]>(
    `SELECT CONVERT(object_key USING utf8mb4) AS object_key,
      COUNT(DISTINCT sha256) AS sha_count,
      GROUP_CONCAT(DISTINCT sha256 ORDER BY sha256 SEPARATOR ',') AS sha256s
    FROM collab_resources
    GROUP BY object_key
    HAVING COUNT(DISTINCT sha256) > 1`,
  )
  const [resourceRows] = await db.query<({ resource_id: string } & RowDataPacket)[]>(
    'SELECT resource_id FROM collab_resources',
  )
  const resourceIds = new Set(resourceRows.map((row) => String(row.resource_id)))
  const [chapters] = await db.query<({ chapter_id: string; body: Buffer } & RowDataPacket)[]>(
    'SELECT chapter_id, body FROM collab_chapters ORDER BY chapter_id',
  )
  const missingReferences: MissingRef[] = []
  for (const chapter of chapters) {
    for (const resourceId of collectChapterResourceIds(chapter.body)) {
      if (!resourceIds.has(resourceId)) {
        missingReferences.push({ source: 'chapter', id: String(chapter.chapter_id), resource_id: resourceId })
      }
    }
  }
  const keyCollisions = collisions.map((row) => ({
    object_key: String(row.object_key),
    sha_count: Number(row.sha_count),
    sha256s: String(row.sha256s),
  }))
  return {
    ok: keyCollisions.length === 0 && missingReferences.length === 0,
    checkedChapters: chapters.length,
    checkedResources: resourceIds.size,
    keyCollisions,
    missingReferences,
  }
}

export async function auditAssets(connection?: PoolConnection): Promise<AssetAuditResult> {
  if (connection) return auditAssetsWithConnection(connection)
  const { pool } = await import('../server/store.ts')
  const db = await pool.getConnection()
  try {
    await db.query('SET TRANSACTION ISOLATION LEVEL REPEATABLE READ')
    await db.query('START TRANSACTION READ ONLY')
    try {
      const result = await auditAssetsWithConnection(db)
      await db.commit()
      return result
    } catch (error) {
      await db.rollback()
      throw error
    }
  } finally {
    db.release()
  }
}

export async function runAuditAssets() {
  const result = await auditAssets()
  console.log(JSON.stringify(result, null, 2))
  if (!result.ok) {
    throw Error(
      `资源一致性校验失败：${result.keyCollisions.length} 处对象键哈希冲突，${result.missingReferences.length} 处悬空资源引用`,
    )
  }
}
