import { parseArgs } from 'node:util'
import type { RowDataPacket } from 'mysql2/promise'
import * as Y from 'yjs'
import { chapterRoute } from '../../core/content/collab-paths.mjs'
import { pool } from '../server/store.ts'
import { appendVersion } from '../server/history.ts'
import { repairSoftwareLinks, softwareTargets } from './hand-software-links.ts'

// Apply in a maintenance window with the sync service stopped. No reimport.
try {
  const { values } = parseArgs({ options: { apply: { type: 'boolean' } } })
  const db = await pool.getConnection()
  const doc = new Y.Doc()
  try {
    await db.beginTransaction()
    const [rows] = await db.execute<RowDataPacket[]>(`SELECT c.chapter_id,c.generation,c.body FROM collab_chapters c
      JOIN collab_chapter_sources s USING(chapter_id) JOIN collab_manual_sources m ON m.manual_id=c.manual_id
      WHERE m.locale='zh-CN' AND m.source_id='hand-software' AND s.source_id='index' FOR UPDATE`)
    if (rows.length !== 1) throw Error('测试库中未找到唯一的中文《睿研智控灵巧手上位机》章节')
    const chapter = rows[0]
    const [destinations] = await db.execute<RowDataPacket[]>(`SELECT m.source_id,c.chapter_id,m.directory,s.slug FROM collab_chapters c
      JOIN collab_chapter_sources s USING(chapter_id) JOIN collab_manual_sources m ON m.manual_id=c.manual_id
      WHERE m.locale='zh-CN' AND s.source_id='software' AND m.source_id IN (${softwareTargets.map(() => '?').join(',')})`, softwareTargets.map(([manual]) => manual))
    const targets = new Map(destinations.map(row => [row.source_id, { id: String(row.chapter_id), route: chapterRoute(row.directory, row.slug) }]))
    Y.applyUpdate(doc, chapter.body)
    const preview = repairSoftwareLinks(doc, targets, false)
    if (!values.apply || preview.some(row => row.status === 'missing-target' || row.status === 'ambiguous')) {
      console.table(preview)
      await db.rollback()
      if (values.apply) throw Error('存在缺失目标或重复占位，未修改正文')
    } else {
      const changes = repairSoftwareLinks(doc, targets, true)
      if (changes.some(change => change.status === 'linked')) {
        const body = Buffer.from(Y.encodeStateAsUpdate(doc))
        await appendVersion(db, chapter.chapter_id, chapter.generation, body, '迁移六型号上位机旧链接', chapter.body)
        await db.execute('UPDATE collab_chapters SET body=? WHERE chapter_id=? AND generation=?', [body, chapter.chapter_id, chapter.generation])
      }
      await db.commit()
      console.table(changes)
    }
  } catch (error) { await db.rollback(); throw error }
  finally { doc.destroy(); db.release() }
} catch (error) {
  console.error(error instanceof Error ? error.message : '迁移失败')
  process.exitCode = 1
} finally { await pool.end() }
