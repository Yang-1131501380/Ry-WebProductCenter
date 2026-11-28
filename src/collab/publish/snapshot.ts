import { assertUniqueRoutes, chapterRoute, docsMount } from '../../core/content/collab-paths.mjs'
import { createHash } from 'node:crypto'
import type { PoolConnection, RowDataPacket } from 'mysql2/promise'
import * as Y from 'yjs'
import { pool } from '../server/store.ts'
import { listSnapshotProducts, type SnapshotProduct } from '../server/products.ts'
import { legacyManualPaths, formalMount } from './routes.mjs'

export type Manual = { manual_id: string; language: string; title: string }
export type Chapter = {
  chapter_id: string
  manual_id: string
  parent_id: string | null
  position: number
  title: string
  digest: string
  route?: string
}
export type Resource = {
  resource_id: string
  object_key: string
  filename: string
  bytes: number
  sha256: string
  qetag: string
  owner_manual_id?: string | null
}
export type Manifest = {
  format: number
  publicOrigin?: string
  publicMount?: string
  products?: SnapshotProduct[]
  siteDownloads?: { language: string; chapter_id: string }[]
  legacyRoutes?: { path: string; chapter_id: string }[]
  assetBase: string
  manuals: Manual[]
  chapters: Chapter[]
  resources: Resource[]
}
export const hash = (data: string | Buffer) =>
  createHash('sha256').update(data).digest('hex')
export async function migratePublication() {
  await pool.query(`CREATE TABLE IF NOT EXISTS collab_publish_local_chunks (
    digest CHAR(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL, part SMALLINT UNSIGNED NOT NULL,
    body MEDIUMBLOB NOT NULL, PRIMARY KEY (digest,part)
  ) ENGINE=InnoDB`)
  await pool.query(`CREATE TABLE IF NOT EXISTS collab_publish_bodies (
    digest CHAR(64) PRIMARY KEY, body LONGBLOB NOT NULL) ENGINE=InnoDB`)
  await pool.query(`CREATE TABLE IF NOT EXISTS collab_publish_snapshots (
    fingerprint CHAR(64) CHARACTER SET ascii COLLATE ascii_bin PRIMARY KEY, manifest JSON NOT NULL, created_at DATETIME(3) DEFAULT CURRENT_TIMESTAMP(3)) ENGINE=InnoDB`)
  // Repair both interrupted initial migrations (parent only) and existing pairs.
  // A rerun also reinstates the FK after an interruption between ALTER operations.
  const [old] = await pool.query<RowDataPacket[]>(`SELECT TABLE_NAME AS t FROM information_schema.COLUMNS
    WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME IN ('collab_publish_snapshots','collab_publish_runs')
    AND COLUMN_NAME='fingerprint' AND COLLATION_NAME <> 'ascii_bin'`)
  const constraints = async () => (await pool.query<RowDataPacket[]>(`SELECT CONSTRAINT_NAME AS fk
    FROM information_schema.KEY_COLUMN_USAGE WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='collab_publish_runs'
    AND COLUMN_NAME='fingerprint' AND REFERENCED_TABLE_SCHEMA=DATABASE()
    AND REFERENCED_TABLE_NAME='collab_publish_snapshots' AND REFERENCED_COLUMN_NAME='fingerprint'`))[0]
  if (old.length) {
    for (const { fk } of await constraints())
      await pool.query('ALTER TABLE collab_publish_runs DROP FOREIGN KEY ??', [fk])
    for (const { t } of old) {
      const nullable = t === 'collab_publish_runs' ? 'NULL' : 'NOT NULL'
      await pool.query(`ALTER TABLE ?? MODIFY fingerprint CHAR(64) CHARACTER SET ascii COLLATE ascii_bin ${nullable}`, [t])
    }
  }
  await pool.query(`CREATE TABLE IF NOT EXISTS collab_publish_runs (
    run_id CHAR(36) PRIMARY KEY, started_at DATETIME(3) DEFAULT CURRENT_TIMESTAMP(3), finished_at DATETIME(3),
    status VARCHAR(16) NOT NULL, stage VARCHAR(16) NOT NULL, error_text VARCHAR(2000), fingerprint CHAR(64) CHARACTER SET ascii COLLATE ascii_bin,
    INDEX(started_at), FOREIGN KEY(fingerprint) REFERENCES collab_publish_snapshots(fingerprint)) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`)
  if (!(await constraints()).length)
    await pool.query(`ALTER TABLE collab_publish_runs ADD FOREIGN KEY(fingerprint) REFERENCES collab_publish_snapshots(fingerprint)`)
  const [columns] = await pool.query<RowDataPacket[]>(
    "SHOW COLUMNS FROM collab_publish_runs LIKE 'trigger_kind'",
  )
  if (!columns.length)
    await pool.query(
      `ALTER TABLE collab_publish_runs ADD trigger_kind VARCHAR(12) NOT NULL DEFAULT 'on-demand', ADD INDEX nightly_runs(trigger_kind,started_at)`,
    )

}

// persist=false reads exactly the same publishable view without creating a run or snapshot.
export async function capture(
  db: PoolConnection,
  persist = false,
  refCache?: Map<string, string[]>,
) {
  await db.query('SET TRANSACTION ISOLATION LEVEL REPEATABLE READ')
  await db.query('START TRANSACTION WITH CONSISTENT SNAPSHOT')
  try {
    const rows = async <T>(sql: string, args: string[] = []) =>
      (await db.execute<(T & RowDataPacket)[]>(sql, args))[0]
    const manuals = await rows<Manual>(
      'SELECT manual_id,language,title FROM collab_manuals ORDER BY manual_id',
    )
    const products = await listSnapshotProducts(db)
    // Read from the frozen transaction without importing the file-backed migration.
    const siteDownloads = await rows<NonNullable<Manifest['siteDownloads']>[number]>(
      'SELECT language,chapter_id FROM collab_site_downloads ORDER BY language',
    )
    const chapterRows = await rows<Chapter & { directory: string|null; slug: string; manual_source: string|null; chapter_source: string|null; locale: string|null }>(
      `SELECT c.chapter_id,c.manual_id,c.parent_id,c.position,c.title,c.publish_digest digest,
      m.directory, m.source_id manual_source, s.source_id chapter_source, m.locale,
      COALESCE(s.slug,c.chapter_id) slug FROM collab_chapters c
      LEFT JOIN collab_manual_sources m USING(manual_id) LEFT JOIN collab_chapter_sources s USING(chapter_id) ORDER BY c.chapter_id`,
    )
    const aliases = new Map(chapterRows.flatMap(row => legacyManualPaths(row).map(path => [path, row.chapter_id] as const)))
    const legacyRoutes = [...aliases].map(([path, chapter_id]) => ({ path, chapter_id }))
    const chapters = chapterRows.map(({directory,slug,manual_source,chapter_source,locale,...row}) => ({...row,route:directory ? chapterRoute(directory,slug) : `${docsMount}${row.chapter_id}/`}))
    assertUniqueRoutes(chapters.map(c=>c.route))
    const origin = new URL(process.env.COLLAB_PUBLIC_ORIGIN || 'https://www.ruirobot.cn')
    if (origin.protocol !== 'https:' || origin.href !== `${origin.origin}/`) throw Error('无效的协同站点公开 origin')
    const refs = new Set<string>()
    const chapterRefs = new Map<string, string[]>()
    for (const c of chapters) {
      const cached = !persist && refCache?.get(c.digest)
      if (cached) {
        chapterRefs.set(c.chapter_id, cached)
        for (const id of cached) refs.add(id)
        continue
      }
      const found = new Set<string>()
      const [{ body }] = await rows<{ body: Buffer }>(
        'SELECT body FROM collab_chapters WHERE chapter_id=?',
        [c.chapter_id],
      )
      const doc = new Y.Doc()
      try {
        Y.applyUpdate(doc, body)
        for (const node of doc
          .getXmlFragment('body')
          .createTreeWalker(() => true))
          if (node instanceof Y.XmlElement && ['resourceBlock','inlineResource'].includes(node.nodeName))
            found.add(String(node.getAttribute('resourceId')))
      } finally {
        doc.destroy()
      }
      const ids = [...found]
      chapterRefs.set(c.chapter_id, ids)
      for (const id of ids) refs.add(id)
      refCache?.set(c.digest, ids)
      if (persist)
        await db.execute(
          'INSERT INTO collab_publish_bodies VALUES (?,?) ON DUPLICATE KEY UPDATE digest=digest',
          [c.digest, body],
        )
    }
    const resources: Resource[] = []
    for (const {card_resource_id} of products) if (card_resource_id) refs.add(card_resource_id)
    const ids = [...refs].sort()
    for (let offset = 0; offset < ids.length; offset += 256) {
      const batch = ids.slice(offset, offset + 256)
      resources.push(
        ...(await rows<Resource>(
          `SELECT resource_id,CONVERT(object_key USING utf8mb4) object_key,filename,bytes,sha256,qetag,owner_manual_id FROM collab_resources
         WHERE resource_id IN (${batch.map(() => '?').join(',')}) ORDER BY resource_id`,
          batch,
        )),
      )
    }
    const manifest: Manifest = {
      format: 2,
      publicOrigin: origin.origin,
      publicMount: formalMount,
      products,
      siteDownloads,
      legacyRoutes,
      assetBase: refs.size
        ? (process.env.COLLAB_QINIU_PUBLIC_BASE || 'https://img.ruiyanrobot.com').replace(/\/$/, '')
        : '',
      manuals,
      chapters,
      resources,
    }
    const json = JSON.stringify(manifest),
      fingerprint = hash(json)
    if (persist)
      await db.execute(
        'INSERT INTO collab_publish_snapshots(fingerprint,manifest) VALUES (?,?) ON DUPLICATE KEY UPDATE fingerprint=fingerprint',
        [fingerprint, json],
      )
    await db.commit()
    return { manifest, fingerprint, chapterRefs }
  } catch (error) {
    await db.rollback()
    throw error
  }
}
