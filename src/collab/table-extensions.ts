import { Extension } from '@tiptap/core'
import { Table, TableKit, TableView } from '@tiptap/extension-table'
import type { DOMOutputSpec, Node as ProseMirrorNode } from '@tiptap/pm/model'
import { Plugin } from '@tiptap/pm/state'
import { Decoration, DecorationSet } from '@tiptap/pm/view'
import { tablePresentation } from '../core/content/manual-layout.mjs'
import { resizedTableSizing } from '../core/content/chapter-render.mjs'

export { resizedTableSizing }

export const minColumnWidth = 32
export const maxColumnWidth = 2000

const alignments = ['left', 'center', 'right']
const cellStyles = Extension.create({
  name: 'manualCellStyles',
  addGlobalAttributes() {
    return [{ types: ['tableHeader', 'tableCell'], attributes: {
      markdownAlign: { default: null, renderHTML: a => !a.textAlign && alignments.includes(a.markdownAlign) ? { style: `text-align:${a.markdownAlign}` } : {} },
      textAlign: {
        default: null,
        parseHTML: el => el.style.textAlign || null,
        renderHTML: a => alignments.includes(a.textAlign) ? { style: `text-align:${a.textAlign}` } : {},
      },
      verticalAlign: {
        default: null,
        renderHTML: a => ['top', 'middle', 'bottom'].includes(a.verticalAlign) ? { style: `vertical-align:${a.verticalAlign}` } : {},
      },
      backgroundColor: {
        default: null,
        renderHTML: a => /^#[\da-f]{6}$/i.test(a.backgroundColor) ? { style: `background-color:${a.backgroundColor}` } : {},
      },
    } }]
  },
})

const presentations = new WeakMap<ProseMirrorNode, ReturnType<typeof tablePresentation>>()
function presentationFor(table: ProseMirrorNode) {
  let presentation = presentations.get(table)
  if (!presentation) {
    const rows = table.children.map(row => row.children.map(cell => {
      let image = false
      cell.descendants(node => {
        if (node.type.name === 'inlineResource' || node.type.name === 'image' ||
          (node.type.name === 'resourceBlock' && node.attrs.kind === 'media')) image = true
      })
      return { image, text: cell.textBetween(0, cell.content.size, '\n', node => node.type.name === 'hardBreak' ? '\n' : '') }
    }))
    presentation = tablePresentation(rows)
    presentations.set(table, presentation)
  }
  return presentation
}

function cellDecorations(doc: ProseMirrorNode) {
  const decorations: Decoration[] = []
  doc.descendants((table, pos) => {
    if (table.type.name !== 'table') return
    const { kinds } = presentationFor(table)
    table.forEach((row, rowOffset) => row.forEach((cell, cellOffset, column) => {
      const kind = kinds[column]
      if (kind === 'default' || !kind) return
      const start = pos + rowOffset + cellOffset + 2
      decorations.push(Decoration.node(start, start + cell.nodeSize, { class: `markdown-table__cell--${kind}` }))
    }))
  })
  return DecorationSet.create(doc, decorations)
}

function columnWidths(table: ProseMirrorNode): number[] {
  return table.firstChild?.children.flatMap(cell => Array.from({ length: cell.attrs.colspan }, (_, index) =>
    Number(cell.attrs.colwidth?.[index]) || 0,
  )) ?? []
}

class LayoutTableView extends TableView {
  constructor(...args: ConstructorParameters<typeof TableView>) {
    super(...args)
    this.syncLayout()
  }
  update(node: Parameters<TableView['update']>[0]) {
    if (!super.update(node)) return false
    this.syncLayout()
    return true
  }
  private syncLayout() {
    const { align } = this.node.attrs
    if (alignments.includes(align)) this.dom.dataset.align = this.table.dataset.align = align
    else {
      delete this.dom.dataset.align
      delete this.table.dataset.align
    }
    const { minimum, imagePair, imageComparison } = presentationFor(this.node)
    for (const col of this.colgroup.querySelectorAll('col')) col.style.removeProperty('min-width')
    const sizing = resizedTableSizing(columnWidths(this.node))
    this.table.style.removeProperty('min-width')
    this.table.style.setProperty('--manual-table-min-width', sizing?.minimum ?? minimum)
    this.table.style.setProperty('--collab-table-auto-columns', String(sizing?.autoColumns ?? 0))
    this.dom.classList.toggle('markdown-table--resized', Boolean(sizing))
    this.dom.classList.toggle('markdown-table--image-pair', imagePair)
    this.dom.classList.toggle('manual-image-pair', imagePair)
    this.table.classList.toggle('manual-image-comparison', imageComparison)
  }
}

const LayoutTable = Table.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      align: {
        default: null,
        parseHTML: el => el.getAttribute('data-align'),
        renderHTML: attrs => alignments.includes(attrs.align) ? { 'data-align': attrs.align } : {},
      },
    }
  },
  renderHTML({ node, HTMLAttributes }) {
    // Complex tables are exported as HTML. Keep their sizing metadata on the table.
    const { minimum, imagePair, imageComparison } = presentationFor(node)
    const widths = columnWidths(node)
    const sizing = resizedTableSizing(widths)
    const table: DOMOutputSpec[] = [['tbody', 0]]
    if (sizing) table.unshift(['colgroup', ...widths.map((width): DOMOutputSpec => ['col', width ? { style: `width:${width}px` } : {}])])
    return ['table', {
      ...HTMLAttributes,
      ...(imagePair ? { 'data-manual-image-pair': '' } : {}),
      ...(imageComparison ? { class: 'manual-image-comparison' } : {}),
      ...(sizing ? { 'data-manual-resized': '' } : {}),
      style: `--manual-table-min-width:${sizing?.minimum ?? minimum};--collab-table-auto-columns:${sizing?.autoColumns ?? 0}`,
    }, ...table]
  },
  addProseMirrorPlugins() {
    return [...this.parent?.() ?? [], new Plugin<DecorationSet>({
      state: {
        init: (_, state) => cellDecorations(state.doc),
        apply: (tr, current) => tr.docChanged ? cellDecorations(tr.doc) : current,
      },
      props: { decorations(state) { return this.getState(state) } },
    })]
  },
}).configure({ resizable: true, View: LayoutTableView, cellMinWidth: minColumnWidth })
export const tableExtensions = [TableKit.configure({ table: false }), LayoutTable, cellStyles]
