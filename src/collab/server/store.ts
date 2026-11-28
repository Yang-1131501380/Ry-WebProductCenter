import { chapterRoute, docsMount } from '../../core/content/collab-paths.mjs'
import { chapterHeadings, type ChapterHeading } from '../chapter-tree.ts'
import { readSavedChapter } from '../export-markdown.ts'
import mariadb, { type RowDataPacket } from 'mysql2/promise'

const url = process.env.COLLAB_MARIADB_URL
if (!url) throw new Error('需要设置 COLLAB_MARIADB_URL（MariaDB 连接）')
export const pool = mariadb.createPool({ uri: url, connectionLimit: 4 })

type ChapterRow = RowDataPacket & {
  chapter_id: string; generation: number; manual_id: string; parent_id: string | null
  position: number; title: string; source_chapter_id: string | null; directory: string | null
  slug: string | null; manual_title: string; language: string; publish_digest: string
}

const headingCache = new Map<string, { digest: string; headings: ChapterHeading[] }>()

async function loadHeadings(rows: ChapterRow[]) {
  const stale = rows.filter(row => headingCache.get(row.chapter_id)?.digest !== row.publish_digest)
  // The directory is polled frequently. Only transfer and decode changed durable bodies.
  for (let offset = 0; offset < stale.length; offset += 8) {
    const ids = stale.slice(offset, offset + 8).map(row => row.chapter_id)
    const [bodies] = await pool.query<(RowDataPacket & { chapter_id: string; publish_digest: string; body: Buffer })[]>(
      'SELECT chapter_id,publish_digest,body FROM collab_chapters WHERE chapter_id IN (?)', [ids],
    )
    for (const row of bodies) {
      headingCache.set(row.chapter_id, { digest: row.publish_digest, headings: chapterHeadings(readSavedChapter(row.body)) })
    }
  }
}

export async function chapters(manualId?: string) {
  const [rows] = await pool.query<
    ChapterRow[]
  >(`SELECT c.chapter_id,c.generation,c.publish_digest,c.manual_id,c.parent_id,c.position,c.title,cs.source_id AS source_chapter_id,ms.directory,cs.slug,m.title AS manual_title,m.language
    FROM collab_chapters c JOIN collab_manuals m USING(manual_id) LEFT JOIN collab_manual_sources ms USING(manual_id) LEFT JOIN collab_chapter_sources cs ON cs.chapter_id=c.chapter_id
    ${manualId === undefined ? '' : 'WHERE c.manual_id=?'} ORDER BY m.language,m.title,c.position,c.chapter_id`,
    manualId === undefined ? [] : [manualId])
  await loadHeadings(rows)
  if (manualId === undefined) {
    const ids = new Set(rows.map(row => row.chapter_id))
    for (const id of headingCache.keys()) if (!ids.has(id)) headingCache.delete(id)
  }
  return rows.map(({ directory, slug, publish_digest, ...row }) => ({
    ...row,
    headings: headingCache.get(row.chapter_id)?.headings ?? [],
    route: directory ? chapterRoute(directory, slug || row.chapter_id) : `${docsMount}${row.chapter_id}/`,
  }))
}
export async function loadBody(id: string): Promise<Uint8Array> {
  const [rows] = await pool.execute<RowDataPacket[]>(
    'SELECT body FROM collab_chapters WHERE chapter_id=?',
    [id],
  )
  if (!rows.length) throw new Error('章节不存在')
  return rows[0].body
}
export async function manuals() {
  const [rows] = await pool.query<RowDataPacket[]>(`SELECT m.manual_id,m.title,m.language,
    COALESCE(NULLIF(p.line,''), ml.product_line, '通用') AS product_line,
    COALESCE(counterpart.manual_id, pair.manual_id) AS counterpart_id
    FROM collab_manuals m LEFT JOIN collab_manual_product_lines ml USING(manual_id)
    LEFT JOIN collab_manual_counterparts mcp USING(manual_id)
    LEFT JOIN collab_manuals counterpart ON counterpart.manual_id=mcp.counterpart_id
    LEFT JOIN collab_product_locales pl ON pl.manual_id=m.manual_id AND pl.language=m.language
      AND pl.product_id=(SELECT chosen.product_id FROM collab_product_locales chosen
        JOIN collab_products product USING(product_id) WHERE chosen.manual_id=m.manual_id AND chosen.language=m.language
        ORDER BY product.position,product.product_id LIMIT 1)
    LEFT JOIN collab_products p ON p.product_id=pl.product_id
    LEFT JOIN collab_product_locales pair ON pair.product_id=pl.product_id AND pair.language<>m.language
    ORDER BY m.language,product_line,m.title,m.manual_id`)
  return rows
}
