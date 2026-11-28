import { chapterOrder, type ChapterTreeNode } from '../chapter-tree.ts'
import { attachmentPreviewUrl } from '../resources/attachment-links.ts'
import { externalPreviewSource } from '../resources/preview-source.ts'
import type { JSONContent } from '@tiptap/core'
import type { RowDataPacket } from 'mysql2/promise'
import { readStyleFiles } from '../../core/styles.mjs'
import { exportChapterMarkdown, readSavedChapter } from '../export-markdown.ts'
import { exportResource, isResource, renderChapterPage, resourceKind } from '../chapter-render.ts'
import { pool } from './store.ts'

const uuid = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/
const escape = (value: string) => value.replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]!)
const decodeAnchor = (value: string) => { try { return decodeURIComponent(value) } catch { return value } }
const css = () => readStyleFiles([
  'src/core/theme/variables.css',
  'src/core/content/manual-typography.css',
  'src/core/content/manual-tables.css',
  'src/core/content/manual-media.css',
  'src/core/content/collab-chapter.css',
])

async function savedChapter(id: string) {
  const db = await pool.getConnection()
  try {
    await db.query('START TRANSACTION WITH CONSISTENT SNAPSHOT, READ ONLY')
    const [[chapter]] = await db.execute<RowDataPacket[]>(`SELECT c.body,c.title,c.manual_id,m.language,m.title manual_title FROM collab_chapters c JOIN collab_manuals m USING(manual_id) WHERE c.chapter_id=?`, [id])
    if (!chapter) return null
    const body = readSavedChapter(chapter.body)
    const ids = new Set<string>()
    function collect(node: JSONContent) {
      if (isResource(node) && uuid.test(node.attrs?.resourceId)) ids.add(node.attrs!.resourceId)
      for (const mark of node.marks ?? []) {
        if (mark.type !== 'link' || typeof mark.attrs?.href !== 'string' || !mark.attrs.href.startsWith('/api/resources/')) continue
        const source = externalPreviewSource(mark.attrs.href)
        if (source?.resourceId) ids.add(source.resourceId)
      }
      node.content?.forEach(collect)
    }
    collect(body)
    const [rows] = ids.size ? await db.execute<RowDataPacket[]>(
      `SELECT resource_id,filename FROM collab_resources WHERE resource_id IN (${[...ids].map(() => '?').join(',')}) AND (owner_manual_id IS NULL OR owner_manual_id=?)`, [...ids, chapter.manual_id],
    ) : [[] as RowDataPacket[]]
    const [tree] = await db.execute<(RowDataPacket & ChapterTreeNode & { title: string })[]>(
      'SELECT chapter_id,manual_id,parent_id,position,title FROM collab_chapters WHERE manual_id=?', [chapter.manual_id],
    )
    const chapters = chapterOrder(tree, chapter.manual_id)
    return { body, chapters, manualTitle: String(chapter.manual_title), title: String(chapter.title), locale: String(chapter.language), assets: new Map(rows.map(r => [r.resource_id, r.filename])) }
  } finally {
    try { await db.rollback() } finally { db.release() }
  }
}

export async function chapterPreview(id: string) {
  if (!uuid.test(id)) return null
  const chapter = await savedChapter(id)
  if (!chapter) return null
  const { title, locale, assets, body, manualTitle, chapters } = chapter
  function map(node: JSONContent): JSONContent {
    if (isResource(node)) {
      const resource = node.attrs?.resourceId
      const filename = assets.get(resource)
      if (!filename || !['media', 'attachment'].includes(resourceKind(node))) {
        const text = { type: 'text', text: `资源不可用：${node.attrs?.filename || '未登记资源'}` }
        return node.type === 'inlineResource' ? text : { type: 'paragraph', content: [text] }
      }
      const url = `/api/resources/${resource}`
      return exportResource(node, resourceKind(node) === 'attachment' ? attachmentPreviewUrl(url, filename) || url : url, filename)
    }
    const marks = node.marks?.map(mark => {
      const target = mark.type === 'link' && mark.attrs?.chapterTarget
      const chapterId = typeof target === 'string' ? target.slice(0, 36) : ''
      if (!uuid.test(chapterId)) {
        const href = mark.type === 'link' && mark.attrs?.href
        if (typeof href !== 'string') return mark
        const source = externalPreviewSource(href)
        if (!source || (source.resourceId && !assets.has(source.resourceId))) return mark
        return { ...mark, attrs: { ...mark.attrs, href: attachmentPreviewUrl(href, node.text) || href } }
      }
      const anchor = target.includes('#') ? target.slice(target.indexOf('#')) : ''
      return { ...mark, attrs: { ...mark.attrs, href: `/api/chapters/${chapterId}/preview${anchor.startsWith('#') ? '#' + encodeURIComponent(decodeAnchor(anchor.slice(1))) : ''}` } }
    })
    return { ...node, ...(marks ? { marks } : {}), ...(node.content ? { content: node.content.map(map) } : {}) }
  }
  const [{ html, hasOwnTitle, headings }, styles] = await Promise.all([renderChapterPage(exportChapterMarkdown(map(body)), id, locale, title, true), css()])
  const safeTitle = escape(title)
  const index = chapters.findIndex(({ node }) => node.chapter_id === id)
  const previous = index > 0 && chapters[index - 1]?.node
  const next = index >= 0 && chapters[index + 1]?.node
  const en = locale === 'en', chapterLabel = en ? 'Chapters' : '章节目录'
  const href = (chapterId: string) => `/api/chapters/${chapterId}/preview`
  const tree = `<nav class="published-tree" aria-label="${chapterLabel}"><strong>${escape(manualTitle)}</strong>${chapters.map(({ node, depth }) =>
    `<a href="${href(node.chapter_id)}" style="padding-inline-start:${depth * 1.05}em"${node.chapter_id === id ? ' aria-current="page"' : ''}>${escape(node.title)}</a>`).join('')}</nav>`
  const neighbors = previous || next ? `<nav class="chapter-neighbors" aria-label="${en ? 'Chapter navigation' : '章节翻页'}">${previous ?
    `<a href="${href(previous.chapter_id)}">${en ? 'Previous' : '上一页'} · ${escape(previous.title)}</a>` : ''}${next ?
    `<a href="${href(next.chapter_id)}">${en ? 'Next' : '下一页'} · ${escape(next.title)}</a>` : ''}</nav>` : ''
  const outline = headings.length ? `<aside class="published-outline"><details open><summary>${en ? 'On this page' : '本页目录'}</summary><nav>${headings.filter(h => h.anchor).map(h =>
    `<a href="#${encodeURIComponent(h.anchor!)}" style="padding-inline-start:${(h.level - 1) * .65}em">${escape(h.text)}</a>`).join('')}</nav></details></aside>` : ''
  return `<!doctype html><html lang="${escape(locale)}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${safeTitle} · 草稿预览</title><style>${styles}</style></head><body class="chapter-page"><aside class="draft-ribbon"><details open><summary>草稿预览 · 尚未发布</summary><a href="/#${id}">返回编辑</a></details></aside><div class="published-chapter draft-chapter">${tree}<main class="chapter-sheet" data-chapter="${id}">${hasOwnTitle ? '' : `<h1 class="chapter-title">${safeTitle}</h1>`}<article class="chapter-prose manual-page" data-site-content>${html}</article>${neighbors}</main>${outline}</div></body></html>`
}
