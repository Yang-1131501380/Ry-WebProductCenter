import type { JSONContent } from '@tiptap/core'
import { prosemirrorJSONToYDoc } from '@tiptap/y-tiptap'
import type { Pool, PoolConnection, RowDataPacket } from 'mysql2/promise'
import * as Y from 'yjs'
import { assertUniqueRoutes, chapterRoute, docsMount } from '../../core/content/collab-paths.mjs'
import { editorSchema } from '../editor-schema.ts'
import { identity } from './plan.ts'

// Retired file-download metadata. This is only a one-time migration input.
const models = new Map([
  ['ry-h1-16-a2', 'RY-H1(16)-A2'], ['ry-h2-a1', 'RY-H2-A1'], ['ry-h5', 'RY-H5'], ['ry-h6', 'RY-H6'],
  ['ry-h1-16', 'RY-H1(16)'], ['ry-h2', 'RY-H2'], ['ry-j1-0102-120', 'RY-J1-0102-120'],
  ['ry-j1-0102-110', 'RY-J1-0102-110'], ['ry-j1-0102-90', 'RY-J1-0102-90'], ['ethercat', 'EtherCAT'],
])
const languages = ['zh-CN', 'en'] as const
type Language = typeof languages[number]
export type SnapshotSiteDownload = { language: string; chapter_id: string }
type ModelChapterLink = { chapterId: string; route: string }
const summaryHost = 'ry-h1-16-a2'
const downloadSlug = 'download-guide'
const summarySlug = 'download-center-guide'
const text = (value: string): JSONContent => ({ type: 'text', text: value })
const link = (label: string, href: string, chapterTarget?: string): JSONContent => ({
  ...text(label), marks: [{ type: 'link', attrs: { href, ...(chapterTarget && { chapterTarget }) } }],
})
const paragraph = (...content: JSONContent[]): JSONContent => ({ type: 'paragraph', content })
const heading = (label: string, anchor: string, level = 2): JSONContent => ({ type: 'heading', attrs: { level, anchor }, content: [text(label)] })

const englishCategoryHeadings: Record<string, [string, string]> = {
  'ry-h1-16-a2': ['Dexterous Hands', 'models-hands'],
  'ry-j1-0102-120': ['Grippers', 'models-grippers'],
  ethercat: ['Ecosystem', 'models-ecosystem'],
}

function appendSummaryModels(content: JSONContent[], en: boolean, modelLinks: ReadonlyMap<string, ModelChapterLink>) {
  const openLabel = en ? 'Open the model download guide' : '打开型号下载说明'
  for (const [id, name] of models) {
    const categoryHeading = en ? englishCategoryHeadings[id] : undefined
    if (categoryHeading) content.push(heading(categoryHeading[0], categoryHeading[1]))
    content.push(heading(name, id))
    const target = modelLinks.get(id)
    if (target) content.push(paragraph(link(openLabel, target.route, target.chapterId)))
  }
}

export function legacyDownloadGuide(language: Language, modelId?: string, modelLinks = new Map<string, ModelChapterLink>()) {
  const en = language === 'en'
  const title = modelId ? (en ? 'Download guide' : '下载说明') : (en ? 'Downloads' : '下载中心')
  const modelName = modelId ? models.get(modelId) : undefined
  if (modelId && !modelName) throw Error(`没有旧下载说明：${modelId}`)
  const content: JSONContent[] = [
    heading(title, 'downloads', 1),
    ...(modelId && modelName ? [heading(modelName, modelId)] : []),
    paragraph(text(en ? 'Applicable models: ' : '适用型号：'), text(modelName || [...models.values()].join(en ? ', ' : '、'))),
    paragraph(text(en ? 'Product manuals, software, SDKs and mechanical resources.' : '按型号查看产品手册、上位机、开发资料和机械安装资料。')),
  ]
  if (!modelId) appendSummaryModels(content, en, modelLinks)
  return { title, body: { type: 'doc', content } satisfies JSONContent }
}

export async function migrateDownloadSchema(db: Pick<PoolConnection, 'query'>) {
  await db.query(`CREATE TABLE IF NOT EXISTS collab_site_downloads (
    language VARCHAR(32) CHARACTER SET ascii COLLATE ascii_bin PRIMARY KEY,
    chapter_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`)
}

export async function listSnapshotSiteDownloads(db: Pick<PoolConnection, 'query'>): Promise<SnapshotSiteDownload[]> {
  const [rows] = await db.query<(RowDataPacket & SnapshotSiteDownload)[]>(
    'SELECT language,chapter_id FROM collab_site_downloads ORDER BY language')
  return rows.map(({ language, chapter_id }) => ({ language, chapter_id }))
}

type MigrationRow = { language: Language; path: string; status: string; chapter_id?: string }

// Run after the old manuals and product associations have been imported. A rerun
// fills newly mapped items without restoring edited bodies, cleared links or deletions.
export async function migrateDownloadChapters(pool: Pool): Promise<MigrationRow[]> {
  const { routeRows, withImportLock } = await import('./apply.ts')
  const { appendVersion } = await import('../server/history.ts')
  const schema = editorSchema()
  return withImportLock(pool, async (db: PoolConnection) => {
    await db.beginTransaction()
    try {
      const [routed] = await db.query<RowDataPacket[]>(routeRows)
      const routes = new Map(routed.map(row => [String(row.chapter_id), chapterRoute(row.directory, row.slug)]))
      const result: MigrationRow[] = []
      for (const language of languages) {
        const prefix = language === 'en' ? '/products/docs/en' : '/products/docs'
        const links = new Map<string, ModelChapterLink>()
        let summaryManual: string | null = null
        for (const modelId of models.keys()) {
          const path = `${prefix}/products/${modelId}/downloads.html`
          const [[product]] = await db.execute<RowDataPacket[]>(`SELECT manual_id,download_chapter_id FROM collab_product_locales
            WHERE product_id=? AND language=? FOR UPDATE`, [modelId, language])
          const manualId: string | null = product?.manual_id ?? null
          if (modelId === summaryHost) summaryManual = manualId
          const migrated = await migrateOne({ path, language, manualId, modelId, bound: product?.download_chapter_id,
            bind: id => db.execute(`UPDATE collab_product_locales SET download_chapter_id=? WHERE product_id=? AND language=?`, [id, modelId, language]) })
          result.push(migrated)
          const route = migrated.chapter_id ? routes.get(migrated.chapter_id) : undefined
          if (migrated.chapter_id && route)
            links.set(modelId, { chapterId: migrated.chapter_id, route })
        }
        const [[site]] = await db.execute<RowDataPacket[]>('SELECT chapter_id FROM collab_site_downloads WHERE language=? FOR UPDATE', [language])
        result.push(await migrateOne({ path: `${prefix}/downloads.html`, language, manualId: summaryManual, bound: site?.chapter_id, links,
          bind: id => db.execute('INSERT INTO collab_site_downloads (language,chapter_id) VALUES (?,?)', [language, id]) }))
      }
      await db.commit()
      return result

      async function migrateOne({ path, language, manualId, modelId, bound, links, bind }: {
        path: string; language: Language; manualId: string | null; modelId?: string; bound?: string | null
        links?: Map<string, ModelChapterLink>; bind: (id: string) => Promise<unknown>
      }): Promise<MigrationRow> {
        const row = { language, path }
        if (!manualId && !bound) return { ...row, status: 'manual-unmapped' }
        if (bound) {
          const [[linked]] = await db.execute<RowDataPacket[]>(`SELECT c.manual_id,m.language FROM collab_chapters c
            JOIN collab_manuals m USING(manual_id) WHERE c.chapter_id=?`, [bound])
          return linked?.language === language
            ? { ...row, status: 'preserved', chapter_id: bound } : { ...row, status: 'association-unmapped' }
        }
        const [[manual]] = await db.execute<RowDataPacket[]>(`SELECT language FROM collab_manuals WHERE manual_id=? FOR UPDATE`, [manualId])
        if (manual?.language !== language) return { ...row, status: 'manual-unmapped' }
        const id = identity('download-guide', language, modelId ?? 'site')
        const [[existing]] = await db.execute<RowDataPacket[]>(`SELECT
          EXISTS(SELECT 1 FROM collab_chapters WHERE chapter_id=?) AS active,
          EXISTS(SELECT 1 FROM collab_deleted_chapters WHERE chapter_id=?) AS deleted`, [id, id])
        if (existing.active || existing.deleted) return { ...row, status: existing.deleted ? 'chapter-deleted' : 'association-cleared' }
        const [[source]] = await db.execute<RowDataPacket[]>('SELECT directory FROM collab_manual_sources WHERE manual_id=?', [manualId])
        // Include the model ID in the slug, since several products can share a manual.
        const slug = modelId ? `${downloadSlug}-${modelId}` : summarySlug
        const route = source ? chapterRoute(source.directory, slug) : `${docsMount}${id}/`
        try { assertUniqueRoutes([...routes.values(), route]) } catch { return { ...row, status: 'route-conflict' } }
        const [[position]] = await db.execute<RowDataPacket[]>(`SELECT COALESCE(MAX(position),-1)+1 AS next_position
          FROM collab_chapters WHERE manual_id=? AND parent_id IS NULL`, [manualId])
        const guide = legacyDownloadGuide(language, modelId, links)
        const doc = prosemirrorJSONToYDoc(schema, guide.body, 'body')
        try {
          const body = Buffer.from(Y.encodeStateAsUpdate(doc))
          await db.execute('INSERT INTO collab_chapters (chapter_id,manual_id,title,position,body) VALUES (?,?,?,?,?)',
            [id, manualId, guide.title, position.next_position, body])
          await db.execute('INSERT INTO collab_chapter_sources (chapter_id,manual_id,source_id,slug) VALUES (?,?,?,?)', [id, manualId, id, slug])
          await appendVersion(db, id, 1, body, '旧下载说明迁移基线')
          await bind(id)
        } finally { doc.destroy() }
        routes.set(id, route)
        return { ...row, status: 'migrated', chapter_id: id }
      }
    } catch (error) { await db.rollback(); throw error }
  })
}
