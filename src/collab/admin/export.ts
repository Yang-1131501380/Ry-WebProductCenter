import { flattenChapters } from '../../core/model/validate.mjs'
import { existsSync, readFileSync } from 'node:fs'
import { posix } from 'node:path'
import type { JSONContent } from '@tiptap/core'
import type { RowDataPacket } from 'mysql2/promise'
import { publicObjectUrl } from '../../core/content/collab-paths.mjs'
import { splitFrontmatter } from '../../core/editor/markdown.mjs'
import { contentRoot, projectRoot } from '../../core/filesystem/paths.mjs'
import { safePath } from '../../core/filesystem/resource-files.mjs'
import { loadModel, writeFileAtomic } from '../../core/model/model-io.mjs'
import { exportResource, isResource, resourceKind } from '../chapter-render.ts'
import { exportSavedChapterMarkdown } from '../export-markdown.ts'
import { pool } from '../server/store.ts'

type Chapter = RowDataPacket & { chapter_id: string; directory: string | null; language: string; slug: string | null;
  chapter_source: string | null; manual_source: string | null; body: Buffer }
type Resource = RowDataPacket & { resource_id: string; object_key: Buffer; filename: string }

function chapterFile(row: Chapter, model: ReturnType<typeof loadModel>) {
  const manual = model?.manuals[row.manual_source ?? '']
  const source = manual && flattenChapters(manual.chapters).find(chapter => chapter.id === row.chapter_source)
  if (source?.source && !source.fragments?.length) return String(source.source)
  const directory = row.directory?.replace(/^(.*\/products\/[^/]+\/[^/]+)\/(manual|host-software)$/, '$1/documents/$2')
  const root = directory && /^(zh-CN|en)\/products\/[^/]+\/[^/]+\/documents\/[^/]+$/.test(directory)
    ? directory : `${row.language === 'en' ? 'en' : 'zh-CN'}/products/hands/common/documents/workbench`
  const slug = row.slug && /^[a-z0-9-]+$/.test(row.slug) ? row.slug : row.chapter_id
  return `${root}/${slug}.md`
}

export async function exportContent() {
  const model = loadModel(projectRoot)
  const db = await pool.getConnection()
  try {
    await db.query('SET TRANSACTION ISOLATION LEVEL REPEATABLE READ')
    await db.query('START TRANSACTION WITH CONSISTENT SNAPSHOT, READ ONLY')
    const [chapters] = await db.query<Chapter[]>(`SELECT c.chapter_id,m.language,ms.directory,ms.source_id manual_source,
      cs.source_id chapter_source,cs.slug,c.body FROM collab_chapters c JOIN collab_manuals m USING(manual_id)
      LEFT JOIN collab_manual_sources ms USING(manual_id) LEFT JOIN collab_chapter_sources cs ON cs.chapter_id=c.chapter_id ORDER BY c.chapter_id`)
    const [rows] = await db.query<Resource[]>('SELECT resource_id,object_key,filename FROM collab_resources')
    await db.commit()
    const files = new Map(chapters.map(chapter => [chapter.chapter_id, chapterFile(chapter, model)]))
    if (new Set(files.values()).size !== files.size) throw Error('存在重复的 Markdown 导出目标，请先处理章节路径冲突')
    const resources = new Map(rows.map(row => [row.resource_id, row]))
    const base = process.env.COLLAB_QINIU_PUBLIC_BASE || 'https://img.ruiyanrobot.com'
    for (const chapter of chapters) {
      const file = chapterFile(chapter, model), absolute = safePath(contentRoot, file, { optional: true })
      const prefix = existsSync(absolute) ? splitFrontmatter(readFileSync(absolute, 'utf8')).prefix : ''
      writeFileAtomic(contentRoot, file, prefix + exportSavedChapterMarkdown(chapter.body, map))
      function map(node: JSONContent): JSONContent {
        if (isResource(node)) {
          const resource = resources.get(String(node.attrs?.resourceId))
          if (!resource) throw Error(`章节 ${chapter.chapter_id} 引用不存在的资源`)
          const url = publicObjectUrl(base, String(resource.object_key))
          return exportResource(node, resourceKind(node) === 'attachment' ? `${url}?attname=${encodeURIComponent(resource.filename)}` : url, resource.filename)
        }
        const marks = node.marks?.map(mark => {
          const target: unknown = mark.attrs?.chapterTarget
          if (mark.type !== 'link' || typeof target !== 'string') return mark
          const other = files.get(target.slice(0, 36))
          if (!other) return mark
          const route = posix.relative(posix.dirname(file), other).split('/').map(encodeURIComponent).join('/')
          return { ...mark, attrs: { ...mark.attrs, href: route + target.slice(36) } }
        })
        return { ...node, ...(marks && { marks }), ...(node.content && { content: node.content.map(map) }) }
      }
    }
    console.log(`已导出 ${files.size} 个 Markdown 文件至 content/。`)
  } finally { db.destroy() }
}
