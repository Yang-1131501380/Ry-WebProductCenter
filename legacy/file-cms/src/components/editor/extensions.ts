import { adminText as uiText } from '../../lib/locale'
import { Node, Mark, Extension, mergeAttributes } from '@tiptap/core'
import StarterKit from '@tiptap/starter-kit'
import { Table, TableCell, TableHeader, TableRow, TableView } from '@tiptap/extension-table'
import Image from '@tiptap/extension-image'
import Link from '@tiptap/extension-link'
import Highlight from '@tiptap/extension-highlight'
import CodeBlock from '@tiptap/extension-code-block'
import { Plugin } from '@tiptap/pm/state'
import { closeHistory } from '@tiptap/pm/history'
import { columnResizing, columnResizingPluginKey } from '@tiptap/pm/tables'
import type { Node as PMNode } from '@tiptap/pm/model'
import { Decoration, DecorationSet } from '@tiptap/pm/view'
import { noteTitle, tablePresentation } from '../../../../shared/content/manual-layout.mjs'
import { fromEditorDocument } from '../../../editor/markdown.mjs'
import { trackedRangesPlugin } from './transactions'
import { ManualAttachment } from './attachments'
import { normalizeTableHTML, tableTextHTML } from './table-transfer'
type Alignment = 'left' | 'center' | 'right'

const ManualNote = Node.create({
  name: 'manualNote', group: 'block', content: 'block+', defining: true,
  addAttributes: () => ({ title: { default: '说明', rendered: false } }),
  parseHTML: () => [{
    tag: 'div.manual-note[data-note-title]', contentElement: '.manual-note__body',
    getAttrs: element => {
      const title = noteTitle(`[!NOTE] ${element.getAttribute('data-note-title')}`)
      return title ? { title } : false
    }
  }],
  renderHTML: ({ node }) => [
    'div', { class: 'manual-note', role: 'note', 'data-note-title': node.attrs.title },
    ['div', { class: 'manual-note__title', contenteditable: 'false' }, node.attrs.title],
    ['div', { class: 'manual-note__body' }, 0]
  ]
})

const RawHtml = Node.create({
  name: 'rawHtml', group: 'block', atom: true,
  addAttributes: () => ({ html: { default: '' } }),
  parseHTML: () => [{ tag: 'pre[data-raw-html]' }],
  renderHTML: ({ HTMLAttributes }) => ['pre', mergeAttributes(HTMLAttributes, { 'data-raw-html': '' }), HTMLAttributes.html]
})
// 外部网页常用 rgb()/rgba() 或三位缩写，Markdown 只接受 #rrggbb；
// 无法转换的颜色不建标记，否则序列化会因颜色为空而失败。
function hexColor(value: string | null | undefined): string | null {
  const text = value?.trim() ?? ''
  const long = text.match(/^#([a-f\d]{6})$/i)
  if (long) return `#${long[1].toLowerCase()}`
  const short = text.match(/^#([a-f\d])([a-f\d])([a-f\d])$/i)
  if (short) return `#${short[1]}${short[1]}${short[2]}${short[2]}${short[3]}${short[3]}`.toLowerCase()
  const rgb = text.match(/^rgba?\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})\s*(?:,\s*[\d.]+\s*)?\)$/i)
  if (rgb) return `#${[rgb[1], rgb[2], rgb[3]].map(part => Math.min(255, Number(part)).toString(16).padStart(2, '0')).join('')}`
  return null
}
const TextColor = Mark.create({
  name: 'textColor',
  addAttributes: () => ({ color: { default: null } }),
  parseHTML: () => [{ tag: 'span', getAttrs: element => { const color = hexColor((element as HTMLElement).style.color); return color ? { color } : false } }],
  renderHTML: ({ HTMLAttributes }) => ['span', mergeAttributes({ style: HTMLAttributes.color ? `color:${HTMLAttributes.color}` : '' }), 0]
})
const ManualImage = Image.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      assetId: { default: null, rendered: false },
      displaySrc: { default: null, rendered: false },
      align: { default: 'center', renderHTML: attributes => ({ 'data-align':attributes.align }) },
      width: { default: null, parseHTML: element => element.hasAttribute('data-intrinsic-size') ? null : Number((element as HTMLElement).getAttribute('width')) || null },
      height: { default: null, parseHTML: element => element.hasAttribute('data-intrinsic-size') ? null : Number((element as HTMLElement).getAttribute('height')) || null }
    }
  },
  renderHTML({ node, HTMLAttributes }) {
    const sizing = node.attrs.width ? `--manual-image-width:${node.attrs.width}px;${node.attrs.height ? `--manual-image-ratio:${node.attrs.width / node.attrs.height};` : ''}` : ''
    const margin = `margin-left:${node.attrs.align === 'left' ? '0' : 'auto'};margin-right:${node.attrs.align === 'right' ? '0' : 'auto'};`
    return ['img', mergeAttributes(HTMLAttributes, { src: node.attrs.displaySrc ?? node.attrs.src, 'data-image-size':node.attrs.width ? 'custom' : null, style:sizing + margin })]
  }
}).configure({ inline: true, allowBase64: false })
const ManualLink = Link.extend({ addAttributes() { return { ...this.parent?.(), title: { default: null } } } }).configure({ openOnClick: false, autolink: false, linkOnPaste: false })
const ManualCode = CodeBlock.extend({ addAttributes() { return { ...this.parent?.(), markdownMeta: { default: null } } } })
const ManualCell = TableCell.extend({ content: 'paragraph+', addAttributes() { return { ...this.parent?.(), markdownAlign: { default: null } } } })
const ManualHeader = TableHeader.extend({ content: 'paragraph+', addAttributes() { return { ...this.parent?.(), markdownAlign: { default: null } } } })

class ManualTableView extends TableView {
  constructor(...args: ConstructorParameters<typeof TableView>) { super(...args); this.decorate() }
  decorate() {
    this.dom.dataset.align = this.node.attrs.align ?? 'left'
    this.dom.dataset.resized = String(this.node.firstChild?.content.content.some(cell => cell.attrs.colwidth?.some(Boolean)) ?? false)
    // Tiptap sets min-width for automatic columns but leaves their last fixed
    // width behind. Clear it so undo/reset also restores the rendered width.
    let column = 0
    this.node.firstChild?.forEach(cell => {
      for (let index = 0; index < cell.attrs.colspan; index++, column++) {
        if (!cell.attrs.colwidth?.[index]) (this.colgroup.children[column] as HTMLElement | undefined)?.style.removeProperty('width')
      }
    })
  }
  update(node: PMNode) { const updated = super.update(node); if (updated) this.decorate(); return updated }
}
const ManualTable = Table.extend({
  addProseMirrorPlugins() {
    const plugins = this.parent?.() ?? []
    plugins.unshift(new Plugin({ props: {
      transformPastedHTML(html, view) {
        let firstRowHeader = true
        const position = view.state.selection.$from
        for (let depth = position.depth; depth > 0; depth--) if (position.node(depth).type.name === 'table') { firstRowHeader = position.index(depth) === 0; break }
        return normalizeTableHTML(html, firstRowHeader)
      },
      handleDOMEvents: { paste(view, event) {
        if (!view.editable || event.defaultPrevented || view.state.selection.$from.parent.type.spec.code) return false
        const data = event.clipboardData
        if (!data || /<table[\s>]|<img[\s>]/i.test(data.getData('text/html')) || data.files.length) return false
        const html = tableTextHTML(data.getData('text/plain'))
        if (!html) return false
        event.preventDefault()
        return view.pasteHTML(html, event)
      } }
    } }))
    // A chapter first mounts read-only while its lease/data is being loaded.
    // Tiptap otherwise omits columnResizing permanently at that point.
    if (!plugins.some(plugin => plugin.spec.key === columnResizingPluginKey)) plugins.unshift(columnResizing({
      handleWidth: this.options.handleWidth, cellMinWidth: this.options.cellMinWidth,
      defaultCellMinWidth: this.options.cellMinWidth, View: this.options.View,
      lastColumnResizable: this.options.lastColumnResizable
    }))
    plugins.push(new Plugin({
      appendTransaction(transactions, previous, next) {
        const resizingBefore = !!columnResizingPluginKey.getState(previous)?.dragging
        const resizingAfter = !!columnResizingPluginKey.getState(next)?.dragging
        if (resizingBefore !== resizingAfter || transactions.some(tr => tr.docChanged && tr.getMeta('uiEvent') === 'drop')) return closeHistory(next.tr)
        return null
      },
      props: { handleDOMEvents: {
        dragstart(view) { view.dispatch(closeHistory(view.state.tr)); return false }
      } }
    }))
    plugins.push(new Plugin({ props: { decorations(state) {
      const decorations: Decoration[] = []
      state.doc.descendants((node, position) => {
        if (node.type.name !== 'table') return
        const rows: { text: string; image: boolean; position: number; node: PMNode }[][] = []
        node.forEach((row, rowOffset) => {
          const cells: typeof rows[number] = []
          row.forEach((cell, cellOffset) => {
            let image = false
            cell.descendants(child => { if (child.type.name === 'image') image = true })
            cells.push({ text:cell.textBetween(0, cell.content.size, '\n', child => child.type.name === 'hardBreak' ? '\n' : ''), image, position:position + rowOffset + cellOffset + 2, node:cell })
          })
          rows.push(cells)
        })
        const presentation = tablePresentation(rows)
        rows.forEach(row => row.forEach((cell, index) => {
          const kind = presentation.kinds[index]
          if (kind !== 'default') decorations.push(Decoration.node(cell.position, cell.position + cell.node.nodeSize, { class:`markdown-table__cell--${kind}` }))
        }))
        const sum = (node.firstChild?.content.content.flatMap(cell => cell.attrs.colwidth ?? [0]) ?? []).reduce((left:number, right:number) => left + right, 0)
        decorations.push(Decoration.node(position, position + node.nodeSize, { class:[presentation.imagePair && 'manual-image-pair', presentation.imageComparison && 'manual-image-comparison'].filter(Boolean).join(' '), style:`--manual-table-min-width:${sum ? `${sum}px` : presentation.minimum}` }))
      })
      return DecorationSet.create(state.doc, decorations)
    } } }))
    return plugins
  },
  addNodeView() { return null }, // The resizing plugin owns the table NodeView.
  addAttributes() {
    return {
      ...this.parent?.(),
      align: {
        default: null,
        parseHTML: element => (element as HTMLElement).dataset.tableAlign || null,
        renderHTML: attributes => {
          const align = attributes.align as Alignment | null
          if (!align) return {}
          return { 'data-table-align': align, style: `width:fit-content;max-width:100%;margin-left:${align === 'right' || align === 'center' ? 'auto' : '0'};margin-right:${align === 'left' || align === 'center' ? 'auto' : '0'}` }
        }
      }
    }
  }
})

// Markdown is the storage contract, not a best-effort export. Reject unsafe
// transactions before they enter history or trigger autosave (including paste).
export function createManualExtensions(onRejected: (message: string) => void) {
  const StorageGuard = Extension.create({
    name: 'manualStorageGuard',
    addProseMirrorPlugins() {
      const editor = this.editor
      return [trackedRangesPlugin(), new Plugin({
        filterTransaction(transaction) {
          if (!transaction.docChanged) return true
          if (!editor.isEditable && !transaction.getMeta('manualExternalContent')) return false
          try {
            transaction.doc.descendants(node => {
              if (node.type.name === 'table') node.forEach((row, _pos, index) => {
                row.forEach(cell => {
                  if (cell.type.name !== (index === 0 ? 'tableHeader' : 'tableCell')) throw new Error(uiText("Markdown 表格固定首行为表头，不能取消或混用表头。", "Markdown tables require the first row to be the header. Mixed header rows are not supported."))
                  if (cell.attrs.colwidth?.some((width: number) => !Number.isInteger(width) || width < 0 || width > 8192)) throw new Error(uiText("表格列宽不能超过 8192px。", "Column width cannot exceed 8192px."))
                })
              })
            })
            fromEditorDocument(transaction.doc.toJSON())
            return true
          } catch (failure) {
            queueMicrotask(() => onRejected(failure instanceof Error ? failure.message : uiText("此操作不能保存为 Markdown。", "This action cannot be saved as Markdown.")))
            return false
          }
        }
      })]
    }
  })
  return [
    StarterKit.configure({ link: false, codeBlock: false, underline: false }),
    ManualLink, ManualImage, ManualAttachment, ManualCode, Highlight.configure({ multicolor: true }), TextColor, RawHtml, ManualNote,
    ManualTable.configure({ resizable: true, cellMinWidth: 70, View: ManualTableView, allowTableNodeSelection: true }), TableRow, ManualCell, ManualHeader,
    StorageGuard
  ]
}
