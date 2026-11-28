import { createHash } from 'node:crypto'
import { isDeepStrictEqual } from 'node:util'
import { diffArrays } from 'diff'
import type { JSONContent } from '@tiptap/core'
import { renderToHTMLString } from '@tiptap/static-renderer/pm/html-string'
import { editorExtensions, editorSchema } from '../editor-schema.ts'
import { readSavedChapter } from '../export-markdown.ts'
import * as Y from 'yjs'
import type { Connection, Document } from '@hocuspocus/server'
import type { RowDataPacket } from 'mysql2/promise'
import { acquire } from './durable-body.ts'
import { chapterRoom, replaceChapterGeneration } from './generation.ts'
import { appendVersion, readPreviewVersions, readVersion } from './history.ts'
import { pool } from './store.ts'

const extensions = editorExtensions()
let schema: ReturnType<typeof editorSchema> | undefined
const escape = (text: string) => text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')

type Highlight = 'added' | 'modified' | 'deleted'

// Serialize only nodes from the editor schema. Normalize URL and style inputs
// before serialization; the renderer escapes text and attribute values.
function previewNode(node: JSONContent): JSONContent {
  const attrs = { ...node.attrs }
  if (node.type === 'heading' && typeof attrs.anchor === 'string') attrs.anchor = `history-heading-${attrs.anchor}`
  if (node.type === 'tableCell' || node.type === 'tableHeader') {
    for (const span of ['colspan', 'rowspan']) {
      if (!Number.isInteger(attrs[span]) || attrs[span] < 1 || attrs[span] > 1000) attrs[span] = 1
    }
    if (Array.isArray(attrs.colwidth)) {
      attrs.colwidth = attrs.colwidth.map(width => Number.isInteger(width) && width > 0 && width <= 2000 ? width : 0)
    } else attrs.colwidth = null
  }
  const marks = node.marks?.map(mark => {
    if (mark.type === 'highlight') {
      const color = mark.attrs?.color
      return { type: 'highlight', attrs: { color: typeof color === 'string' && /^#[a-f\d]{6}$/i.test(color) ? color : null } }
    }
    if (mark.type !== 'link') return mark
    const href = typeof mark.attrs?.href === 'string' ? mark.attrs.href : ''
    const allowed = /^(?:https?:|mailto:|tel:|\/(?![/\\])|#)/i.test(href)
    return { type: 'link', attrs: { href: allowed ? href : '', target: '_blank', rel: 'noopener noreferrer' } }
  })
  return { ...node, attrs, marks, content: node.content?.map(previewNode) }
}

type PreviewBlock = { node: JSONContent; kind?: Highlight }

function renderBlocks(blocks: PreviewBlock[], author: string) {
  const content = (schema ??= editorSchema()).nodeFromJSON({
    type: 'doc', content: blocks.map(block => previewNode(block.node)),
  })
  const diffHighlights: Highlight[] = []
  const label = escape(author)
  const html = renderToHTMLString({ content, extensions, options: {
    nodeMapping: { doc: ({ children }) => (Array.isArray(children) ? children : [children]).map((child, i) => {
      const { node, kind } = blocks[i]
      const align = ['center', 'right'].find(value => value === node.attrs?.align)
      const block = node.type === 'table'
        ? `<div class="markdown-table" tabindex="0" role="region" aria-label="表格"${align ? ` data-align="${align}"` : ''}>${child}</div>`
        : child
      if (!kind) return block
      const index = diffHighlights.push(kind) - 1
      const deleted = kind === 'deleted'
      const body = deleted ? `<details><summary>查看删除内容</summary>${block}</details>` : block
      return `<div class="history-change" data-history-change="${index}" data-kind="${kind}"><span class="history-author-tag">${label} ${deleted ? '删除' : '修改'}</span>${body}</div>`
    }).join('') },
  } })
  return { html, diffHighlights, changeCount: diffHighlights.length }
}

type PreviewVersions = Awaited<ReturnType<typeof readPreviewVersions>>

export function buildHistoryPreview({ target, previous, ...revision }: PreviewVersions, stamp: string) {
  const current = readSavedChapter(target).content ?? []
  const before = previous ? readSavedChapter(previous).content ?? [] : current
  const changes = diffArrays(before, current, { comparator: isDeepStrictEqual, maxEditLength: 2000 }) ?? [
    { removed: true, added: false, value: before }, { added: true, removed: false, value: current },
  ]
  const blocks: PreviewBlock[] = []
  const add = (node: JSONContent, kind: Highlight) => blocks.push({ node, kind })
  let removed: JSONContent[] = [], inserted: JSONContent[] = []
  const flush = () => {
    inserted.forEach((block, index) => add(block, index < removed.length ? 'modified' : 'added'))
    removed.slice(inserted.length).forEach(block => add(block, 'deleted'))
    removed = []
    inserted = []
  }
  for (const change of changes) {
    if (change.removed) removed = change.value
    else if (change.added) inserted = change.value
    else {
      flush()
      for (const node of change.value) blocks.push({ node })
    }
  }
  flush()
  return { ...revision, stamp, ...renderBlocks(blocks, revision.author) }
}

export async function handleHistory(
  live: Document,
  peer: Connection,
  payload: string,
  author: string,
) {
  const { id, generation } = chapterRoom(live.name)
  const tell = (type: string, extra = {}) =>
    live.broadcastStateless(JSON.stringify({ type, ...extra }))
  let requestId: number | undefined
  const reply = (data: object) =>
    peer.sendStateless(JSON.stringify({ type: 'history', requestId, ...data }))
  const release = await acquire(id)
  let locked = false
  try {
    const c = JSON.parse(payload)
    if (Number.isSafeInteger(c.requestId)) requestId = c.requestId
    const db = await pool.getConnection()
    const draft = new Y.Doc()
    try {
      await db.beginTransaction()
      const [[row]] = await db.execute<RowDataPacket[]>(
        'SELECT generation,body FROM collab_chapters WHERE chapter_id=? FOR UPDATE',
        [id],
      )
      if (row?.generation !== generation)
        throw Error('章节代际已变化，请重新连接')
      if (
        !['preview', 'restore'].includes(c.action) ||
        !Number.isSafeInteger(c.revision)
      )
        throw Error('无效的版本')
      Y.applyUpdate(draft, row.body)
      Y.applyUpdate(draft, Y.encodeStateAsUpdate(live))
      const current = Buffer.from(Y.encodeStateAsUpdate(draft))
      const stamp = createHash('sha256').update(current).digest('hex')
      if (c.action === 'preview') {
        const versions = await readPreviewVersions(db, id, c.revision)
        await db.commit()
        reply(buildHistoryPreview(versions, stamp))
        return
      }
      if (c.stamp !== stamp) throw Error('当前正文已变化，请重新比较并确认')
      const target = await readVersion(db, id, c.revision)
      locked = true
      tell('rollback-lock')
      await appendVersion(db, id, generation, current, `回滚前正文 · ${author.slice(0, 32)}`, row.body)
      const next = await replaceChapterGeneration(
        db,
        id,
        generation,
        target,
        `恢复 #${c.revision} · ${author.slice(0, 32)}`,
      )
      await db.commit()
      locked = false
      tell('rollback-complete', { generation: next })
    } catch (e) {
      await db.rollback()
      throw e
    } finally {
      db.release()
      draft.destroy()
    }
  } catch (e) {
    if (locked) tell('rollback-unlock')
    reply({
      error:
        e instanceof Error && !('code' in e)
          ? e.message
          : '章节历史操作失败，请重试',
    })
  } finally {
    release()
  }
}
