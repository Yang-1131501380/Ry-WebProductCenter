import { migrateImport } from './schema.ts'
import { readFile } from 'node:fs/promises'
import { contentRoot } from '../../core/filesystem/paths.mjs'
import { safePath } from '../../core/filesystem/resource-files.mjs'
import { digest } from './plan.ts'
import { prosemirrorJSONToYDoc } from '@tiptap/y-tiptap'
import * as Y from 'yjs'
import { editorSchema } from '../editor-schema.ts'
import { appendVersion } from '../server/history.ts'
import { assertUniqueRoutes, chapterRoute } from '../../core/content/collab-paths.mjs'

export const routeRows = `SELECT c.chapter_id,c.manual_id,m.directory,COALESCE(s.slug,c.chapter_id) slug
  FROM collab_chapters c JOIN collab_manual_sources m USING(manual_id)
  LEFT JOIN collab_chapter_sources s USING(chapter_id)`
export async function withImportLock(pool, work) {
  const db = await pool.getConnection()
  try {
    const [[result]] = await db.query("SELECT GET_LOCK(CONCAT('ry:import:',LEFT(SHA2(DATABASE(),256),40)),30) acquired")
    if (Number(result.acquired)!==1) throw Error('未取得导入／改址锁')
    return await work(db)
  } finally { db.destroy() }
}
export async function importReport(pool, report) {
  await migrateImport(pool, { legacyPaths: true })
  const schema=editorSchema()
  return withImportLock(pool,async db=>{
    const [routed] = await db.query(routeRows)
    const routes = new Map(routed.map(c=>[c.chapter_id,chapterRoute(c.directory,c.slug)]))
    const counts = {manuals:0,chapters:0,preserved:0,deleted:0}
    for (const m of report.manuals) {
      await db.beginTransaction()
      try {
        await db.execute('SELECT manual_id FROM collab_manuals WHERE manual_id=? FOR UPDATE',[m.id])
        const [[source]] = await db.execute('SELECT directory FROM collab_manual_sources WHERE manual_id=?',[m.id])
        if (!source) {
          await db.execute('INSERT INTO collab_manuals (manual_id,language,title) VALUES (?,?,?)',[m.id,m.locale,m.title])
          await db.execute('INSERT INTO collab_manual_sources VALUES (?,?,?,?)',[m.id,m.locale,m.sourceId,m.directory])
          counts.manuals++
        }
        for (const c of m.chapters) {
          const [[status]] = await db.execute('SELECT EXISTS(SELECT 1 FROM collab_chapters WHERE chapter_id=?) active, EXISTS(SELECT 1 FROM collab_deleted_chapters WHERE chapter_id=?) deleted',[c.id,c.id])
          if (status.active || status.deleted) { counts[status.active?'preserved':'deleted']++; continue }
          if (c.parentId && !routes.has(c.parentId)) { counts.deleted++; continue }
          const route = chapterRoute(source?.directory ?? m.directory,c.slug)
          assertUniqueRoutes([...routes.values(),route])
          const doc = prosemirrorJSONToYDoc(schema,c.body,'body')
          try {
            for (const key of new Set(c.references.filter(r=>r.status==='resource').map(r=>r.key))) {
              const asset = report.resources.find(r=>r.key===key)
              const [[prior]] = await db.execute('SELECT resource_id,sha256,owner_manual_id FROM collab_resources WHERE object_key=?',[key])
              if (prior) {
                if (prior.sha256!==asset.sha256 || (prior.owner_manual_id && prior.owner_manual_id!==m.id)) throw Error(`资源登记冲突：${key}`)
                if (prior.resource_id!==asset.id) {
                  for (const node of doc.getXmlFragment('body').createTreeWalker(()=>true)) if (node instanceof Y.XmlElement && node.getAttribute('resourceId')===asset.id) node.setAttribute('resourceId',prior.resource_id)
                }
              } else await db.execute('INSERT INTO collab_resources (resource_id,object_key,filename,bytes,qetag,sha256,owner_manual_id) VALUES (?,?,?,?,?,?,?)',[asset.id,key,asset.filename,asset.size,asset.etag,asset.sha256,m.id])
            }
            for (const local of c.references.filter(r=>r.status==='local-attachment')) {
              const bytes = await readFile(safePath(contentRoot,local.physicalFile))
              if (digest(bytes)!==local.sha256 || bytes.length!==local.bytes) throw Error(`本地交付摘要不符：${local.physicalFile}`)
              const chunkSize=4*1024*1024
              for (let offset=0; offset<bytes.length; offset+=chunkSize) await db.execute(
                'INSERT INTO collab_publish_local_chunks(digest,part,body) VALUES (?,?,?) ON DUPLICATE KEY UPDATE digest=digest',
                [local.sha256,offset/chunkSize,bytes.subarray(offset,offset+chunkSize)],
              )
            }
            const body = Buffer.from(Y.encodeStateAsUpdate(doc))
            const [siblings] = await db.execute('SELECT chapter_id,position FROM collab_chapters WHERE manual_id=? AND parent_id <=> ? ORDER BY position',[m.id,c.parentId])
            const ranks = new Map(m.chapters.filter(k=>k.parentId===c.parentId).map(k=>[k.id,k.position]))
            const next = siblings.find(k=>ranks.has(k.chapter_id) && ranks.get(k.chapter_id)>c.position)
            const position = next?.position ?? ((siblings.at(-1)?.position ?? -1)+1)
            if (next) await db.execute('UPDATE collab_chapters SET position=position+1 WHERE manual_id=? AND parent_id <=> ? AND position>=?',[m.id,c.parentId,position])
            await db.execute('INSERT INTO collab_chapters (chapter_id,manual_id,parent_id,title,position,body) VALUES (?,?,?,?,?,?)',[c.id,m.id,c.parentId,c.title,position,body])
            await db.execute('INSERT INTO collab_chapter_sources VALUES (?,?,?,?)',[c.id,m.id,c.sourceId,c.slug])
            await appendVersion(db,c.id,1,body,'文件版导入基线')
          } finally {doc.destroy()}
          routes.set(c.id,route)
          counts.chapters++
        }
        await db.commit()
      } catch(e) { await db.rollback();throw e }
    }
    for (const { references } of report.manuals.flatMap(m => m.chapters)) for (const ref of references) {
      if (!['local-attachment', 'existing-attachment'].includes(ref.status) || !/\.xlsx$/i.test(ref.filename)) continue
      await db.execute(`INSERT INTO collab_legacy_spreadsheets (href,filename,bytes,sha256) VALUES (?,?,?,?)
        ON DUPLICATE KEY UPDATE href=href`, [ref.url,ref.filename,ref.bytes,ref.sha256])
    }
    for (const m of report.manuals) {
      if (m.productLine) await db.execute(`INSERT INTO collab_manual_product_lines (manual_id,product_line)
        VALUES (?,?) ON DUPLICATE KEY UPDATE manual_id=manual_id`, [m.id,m.productLine])
      if (!m.translationOf) continue
      for (const [id, target] of [[m.id, m.translationOf], [m.translationOf, m.id]]) {
        await db.execute(`INSERT INTO collab_manual_counterparts (manual_id,counterpart_id)
          SELECT ?,? FROM DUAL WHERE EXISTS (SELECT 1 FROM collab_manuals WHERE manual_id=?)
          ON DUPLICATE KEY UPDATE manual_id=manual_id`, [id,target,target])
      }
    }
    // Shared, verified product artwork is imported even when no chapter uses it.
    for (const asset of report.resources.filter(r => r.catalogCard)) {
      await db.execute(`INSERT INTO collab_resources (resource_id,object_key,filename,bytes,qetag,sha256,owner_manual_id)
        VALUES (?,?,?,?,?,?,NULL) ON DUPLICATE KEY UPDATE resource_id=resource_id`,
        [asset.id,asset.key,asset.filename,asset.size,asset.etag,asset.sha256])
      const [[prior]] = await db.execute('SELECT sha256,bytes,owner_manual_id FROM collab_resources WHERE object_key=?',[asset.key])
      if (!prior || prior.sha256 !== asset.sha256 || Number(prior.bytes) !== asset.size || prior.owner_manual_id)
        throw Error(`卡片资源登记冲突：${asset.key}`)
    }
    for (const [pathname, chapterId] of Object.entries(report.legacyChapterPaths ?? {})) {
      if (!routes.has(chapterId)) continue
      await db.execute(`INSERT INTO collab_legacy_chapter_paths (pathname,chapter_id) VALUES (?,?)
        ON DUPLICATE KEY UPDATE pathname=pathname`, [pathname, chapterId])
    }
    return counts
  })
}
