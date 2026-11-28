import { type JSONContent } from '@tiptap/core'
import { renderToHTMLString } from '@tiptap/static-renderer/pm/html-string'
import Image from '@tiptap/extension-image'
import StarterKit from '@tiptap/starter-kit'
import { yDocToProsemirrorJSON } from '@tiptap/y-tiptap'
import * as Y from 'yjs'
import { fromEditorDocument } from '../core/editor/markdown.mjs'
import { tableExtensions } from './table-extensions.ts'

const ExportImage = Image.extend({
  addAttributes() {
    return { ...this.parent?.(), align: {
      default: null,
      renderHTML: attrs => ['left', 'center', 'right'].includes(attrs.align) ? { 'data-align': attrs.align } : {},
    } }
  },
}).configure({ inline: true })

// GFM has exactly one header row and only inline cell content. Preserve other
// table shapes (including pasted tables with side headers) rather than flattening them.
function needsHtml(table: JSONContent) {
  return table.content?.some((row, index) => row.content?.some(cell =>
    cell.type !== (index === 0 ? 'tableHeader' : 'tableCell') ||
    (cell.attrs?.colspan ?? 1) !== 1 || (cell.attrs?.rowspan ?? 1) !== 1 ||
    cell.content?.some(block => block.type !== 'paragraph'),
  ))
}

function prepare(node: JSONContent): JSONContent {
  if (node.type === 'rawHtml') throw new Error('协同正文不支持原始 HTML 块。')
  if (node.type === 'table' && needsHtml(node)) {
    const html = renderToHTMLString({ content: node, extensions: [StarterKit, ExportImage, ...tableExtensions] })
    // A blank source line terminates a Markdown HTML block, even inside <pre>.
    return { type: 'rawHtml', attrs: { html: html.replace(/\r?\n/g, '&#10;') } }
  }
  return node.content ? { ...node, content: node.content.map(prepare) } : node
}

/** One-way publication from editor JSON; does not access the database or filesystem. */
export function exportChapterMarkdown(body: JSONContent): string {
  return fromEditorDocument(prepare(body))
}

/** Ticket 09: pass a frozen collab_chapters.body (full Yjs state update). */
export function readSavedChapter(state: Uint8Array): JSONContent {
  const doc = new Y.Doc()
  try {
    Y.applyUpdate(doc, state)
    return yDocToProsemirrorJSON(doc, 'body')
  } finally {
    doc.destroy()
  }
}

export function exportSavedChapterMarkdown(state: Uint8Array, mapBody: (node: JSONContent) => JSONContent = node => node): string {
  return exportChapterMarkdown(mapBody(readSavedChapter(state)))
}
