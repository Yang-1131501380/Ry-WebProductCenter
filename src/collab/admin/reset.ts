import { randomUUID } from 'node:crypto'
import type { JSONContent } from '@tiptap/core'
import { prosemirrorJSONToYDoc } from '@tiptap/y-tiptap'
import type { PoolConnection, RowDataPacket } from 'mysql2/promise'
import * as Y from 'yjs'
import { chapterRoute } from '../../core/content/collab-paths.mjs'
import { isDownloadableFile } from '../../core/content/file-support.mjs'
import { loadModel } from '../../core/model/model-io.mjs'
import { projectRoot } from '../../core/filesystem/paths.mjs'
import { editorSchema } from '../editor-schema.ts'
import { allManuals, planImport } from '../import/plan.ts'
import { resourceNodeName } from '../resources/model.ts'
import { qiniu } from '../resources/qiniu.ts'
import { appendVersion } from '../server/history.ts'
import { ensureSchema } from '../server/migrate.ts'
import { insertProductLocales } from '../server/products.ts'
import { planLegacyProducts } from '../server/products-migration.ts'
import { lockContentRuntime } from '../server/runtime-lock.ts'
import { acquirePublishLock } from '../publish/lock.ts'
import { pool } from '../server/store.ts'
import { backupDatabase, localDatabase } from './backup.ts'
import { cardAsset, collectSeedAssets, syncSeedAssets, type SeedAsset } from './seed-assets.ts'

const schema = editorSchema()
const paragraph = (text: string): JSONContent => ({ type: 'paragraph', content: [{ type: 'text', text }] })
type Chapter = { id: string; title: string; slug: string; sourceId: string; position: number; parentId: string | null; body: JSONContent }
async function insertChapter(db: PoolConnection, manualId: string, chapter: Chapter) {
  const doc = prosemirrorJSONToYDoc(schema, chapter.body, 'body')
  try {
    const body = Buffer.from(Y.encodeStateAsUpdate(doc))
    await db.execute('INSERT INTO collab_chapters (chapter_id,manual_id,parent_id,title,position,body) VALUES (?,?,?,?,?,?)',
      [chapter.id, manualId, chapter.parentId, chapter.title, chapter.position, body])
    await db.execute('INSERT INTO collab_chapter_sources VALUES (?,?,?,?)', [chapter.id, manualId, chapter.sourceId, chapter.slug])
    await appendVersion(db, chapter.id, 1, body, '文件重置基线')
  } finally { doc.destroy() }
}

async function clearContent(db: PoolConnection) {
  // Self-referencing parent FK does not cascade. Clear it without disabling integrity checks.
  await db.query('UPDATE collab_chapters SET parent_id=NULL WHERE parent_id IS NOT NULL')
  for (const table of [
    'collab_resource_batch_done', 'collab_resource_batches', 'collab_resource_commands', 'collab_history',
    'collab_deleted_chapters', 'collab_chapter_sources', 'collab_manual_counterparts',
    'collab_manual_sources', 'collab_manual_product_lines', 'collab_site_downloads', 'collab_product_locales',
    'collab_product_migrations', 'collab_products', 'collab_chapters', 'collab_manuals', 'collab_legacy_spreadsheets',
    'collab_resources', 'collab_publish_runs', 'collab_publish_snapshots', 'collab_publish_local_chunks', 'collab_publish_bodies',
  ]) await db.query('DELETE FROM ??', [table])
  const [aliases] = await db.query<RowDataPacket[]>(`SELECT TABLE_NAME FROM information_schema.TABLES
    WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='collab_legacy_chapter_paths'`)
  if (aliases.length) await db.query('DELETE FROM collab_legacy_chapter_paths')
}

function downloadsFor(assets: SeedAsset[], product: string, language: string, category: string) {
  const files = new Map<string, SeedAsset>()
  for (const asset of assets) {
    const [locale, , group, owner, type, ...file] = asset.source?.split('/') ?? []
    if ((locale !== 'zh-CN' && locale !== language) || group !== category || (owner !== product && owner !== 'common') ||
      type === 'images' || !isDownloadableFile(asset.filename)) continue
    const key = [owner, type, ...file].join('/')
    if (locale === language || !files.has(key)) files.set(key, asset)
  }
  return [...files.values()]
}

export async function resetFromContent() {
  const target = localDatabase()
  const release = await lockContentRuntime()
  try {
    const db = await pool.getConnection()
    try {
      if (!(await acquirePublishLock(db))) throw Error('公开站发布正在运行，请在发布结束后重置')
      const [[server]] = await db.query<RowDataPacket[]>('SELECT VERSION() version')
      const versionMatch = /^(\d+)\.(\d+)\.\d+.*MariaDB/i.exec(String(server.version))
      if (!versionMatch || Number(versionMatch[1]) < 11 || (Number(versionMatch[1]) === 11 && Number(versionMatch[2]) < 4)) {
        throw Error(`重置需要 MariaDB 11.4 及以上版本，当前为 ${String(server.version)}`)
      }
      const backup = await backupDatabase(target)
      console.log(`数据库备份：${backup}`)
      const config = qiniu()
      const model = loadModel(projectRoot)
      const seed = await planImport(allManuals(), {}, config.base)
      if (!seed.manuals.length || seed.blockers.length) throw Error(`正文种子存在问题：${JSON.stringify(seed.blockers.slice(0, 10))}`)
      renewChapterIds(seed.manuals)
      const assets = [...await collectSeedAssets(), ...seed.resources.filter(asset => asset.catalogCard).map(cardAsset)]
      const manuals = seed.manuals.map(manual => ({ manual_id: manual.id, source_id: manual.sourceId, locale: manual.locale, directory: manual.directory }))
      const products = planLegacyProducts(model, manuals, assets.map(asset => ({ resource_id: asset.id, object_key: asset.key,
        filename: asset.filename, sha256: asset.sha256, bytes: asset.size }))).map(mapping => mapping.product)
      await ensureSchema()
      await db.beginTransaction()
      await clearContent(db)
      const uploaded = await syncSeedAssets(config, assets)
      for (const asset of assets) await db.execute(`INSERT INTO collab_resources
        (resource_id,object_key,filename,bytes,qetag,sha256,owner_manual_id) VALUES (?,?,?,?,?,?,NULL)`,
        [asset.id, asset.key, asset.filename, asset.size, asset.etag, asset.sha256])
      for (const m of seed.manuals) {
        await db.execute('INSERT INTO collab_manuals VALUES (?,?,?)', [m.id, m.locale, m.title])
        await db.execute('INSERT INTO collab_manual_sources VALUES (?,?,?,?)', [m.id, m.locale, m.sourceId, m.directory])
        await db.execute('INSERT INTO collab_manual_product_lines VALUES (?,?)', [m.id, m.productLine])
        for (const chapter of m.chapters) await insertChapter(db, m.id, chapter)
      }
      for (const m of seed.manuals.filter(m => m.translationOf)) {
        await db.execute('INSERT INTO collab_manual_counterparts VALUES (?,?),(?,?)', [m.id, m.translationOf, m.translationOf, m.id])
      }
      await insertProducts(db, seed, model, assets, products)
      await db.commit()
      console.log(`已重置 ${seed.manuals.length} 份手册、${seed.manuals.reduce((sum, m) => sum + m.chapters.length, 0)} 个正文和 ${products.length} 个产品；七牛核验 ${assets.length} 项、上传 ${uploaded} 项。`)
    } catch (error) { await db.rollback(); throw error }
    finally { db.destroy() }
  } finally { release() }
}

async function insertProducts(db: PoolConnection, seed: Awaited<ReturnType<typeof planImport>>, model: ReturnType<typeof loadModel>,
  assets: SeedAsset[], products: ReturnType<typeof planLegacyProducts>[number]['product'][]) {
  const links = new Map<string, JSONContent[]>()
  for (const product of products) {
    const category = model.catalog.products.find(p => p.slug === product.product_id)?.categoryId
    for (const locale of product.locales) {
      const manual = seed.manuals.find(manual => manual.id === locale.manual_id)
      if (!manual || !category) continue
      if (!locale.description) locale.description = manual.title
      const files = downloadsFor(assets, product.product_id, locale.language, category)
      if (!files.length) continue
      const id = randomUUID(), slug = `download-guide-${product.product_id}`
      const title = locale.language === 'en' ? 'Downloads' : '资料下载'
      const content = [paragraph(`${locale.name || product.product_id} · ${title}`), ...files.map(asset => ({
        type: resourceNodeName, attrs: { blockId: randomUUID(), resourceId: asset.id, kind: 'attachment', filename: asset.filename },
      }))]
      await insertChapter(db, manual.id, { id, sourceId: id, slug, title, position: manual.chapters.length + product.position,
        parentId: null, body: { type: 'doc', content } })
      locale.download_chapter_id = id
      const entries = links.get(locale.language) ?? []
      entries.push({ type: 'paragraph', content: [{ type: 'text', text: locale.name || product.product_id,
        marks: [{ type: 'link', attrs: { href: chapterRoute(manual.directory, slug), chapterTarget: id } }] }] })
      links.set(locale.language, entries)
    }
    await db.execute('INSERT INTO collab_products VALUES (?,?,?,?)', [product.product_id, product.line, product.position, product.card_resource_id])
    await insertProductLocales(db, product)
  }
  for (const [language, content] of links) {
    const host = seed.manuals.find(manual => manual.locale === language)
    if (!host) throw Error(`下载中心缺少 ${language} 手册`)
    const id = randomUUID(), title = language === 'en' ? 'Download center' : '下载中心'
    await insertChapter(db, host.id, { id, sourceId: id, slug: 'download-center-guide', title, parentId: null,
      position: 1_000_000, body: { type: 'doc', content: [paragraph(title), ...content] } })
    await db.execute('INSERT INTO collab_site_downloads VALUES (?,?)', [language, id])
  }
}

// Give replacement chapters fresh room IDs so browser-side Yjs drafts cannot
// reconnect to a reset chapter and reintroduce pre-reset content.
export function renewChapterIds(manuals: Awaited<ReturnType<typeof planImport>>['manuals']) {
  const chapters = manuals.flatMap(manual => manual.chapters)
  const ids = new Map(chapters.map(chapter => [chapter.id, randomUUID()]))
  function rewrite(node: JSONContent): JSONContent {
    for (const mark of node.marks ?? []) {
      const target: unknown = mark.attrs?.chapterTarget
      if (typeof target !== 'string') continue
      const id = ids.get(target.slice(0, 36))
      if (id) mark.attrs.chapterTarget = id + target.slice(36)
    }
    for (const child of node.content ?? []) rewrite(child)
    return node
  }
  for (const chapter of chapters) {
    chapter.id = ids.get(chapter.id) ?? chapter.id
    chapter.parentId = ids.get(chapter.parentId) ?? null
    rewrite(chapter.body)
  }
}
