import { Extension } from '@tiptap/core'
import { isChangeOrigin } from '@tiptap/extension-collaboration'
import type { Node as PMNode } from '@tiptap/pm/model'
import { Plugin } from '@tiptap/pm/state'
import { Decoration, DecorationSet } from '@tiptap/pm/view'
import { fillHeadingAnchors } from '../chapter-tree.ts'

export type Section = { pos: number; end: number; node: PMNode; level: number; title: string; anchor: string; root: boolean }
const cache = new WeakMap<PMNode, Section[]>()
export function sections(doc: PMNode): Section[] {
  const known = cache.get(doc)
  if (known) return known
  const all: Section[] = [], parents: Section[] = []
  doc.descendants((node, pos, parent) => {
    if (node.type.name !== 'heading') return
    const root = parent === doc, level = Number(node.attrs.level)
    const item = { node, pos, end: root ? doc.content.size : pos + node.nodeSize, title: node.textContent, level, anchor: node.attrs.anchor || '', root }
    if (root) {
      while (parents.length && parents.at(-1)!.level >= level) parents.pop()!.end = pos
      parents.push(item)
    }
    all.push(item)
    return false
  })
  fillHeadingAnchors(all)
  cache.set(doc, all)
  return all
}
export function titleHeading(doc: PMNode, title: string) {
  for (let i = 0; i < doc.childCount; i++) {
    const n = doc.child(i)
    if (n.type.name === 'paragraph' && !n.content.size) continue
    return n.type.name === 'heading' && (n.attrs.level === 1 || n.textContent.trim() === title.trim()) ? n : null
  }
  return null
}
export function neighbor(items: Section[], s: Section, direction: 'up' | 'down') {
  if (!s.root) return
  const i = items.indexOf(s)
  const peer = direction === 'up' ? items.slice(0, i).reverse().find(v => v.root && v.level <= s.level) : items.find(v => v.pos === s.end)
  return peer?.level === s.level ? peer : undefined
}
const views = new WeakMap<PMNode, DecorationSet>()
// Unedited legacy headings get DOM anchors without writing to the shared document.
// A local rename pins its original anchor using the schema's existing attribute.
export const WorkbenchAnchors = Extension.create({
  name: 'workbenchAnchors',
  addProseMirrorPlugins() {
    return [new Plugin({
      props: { decorations: ({ doc }) => {
        let view = views.get(doc)
        if (!view) {
          view = DecorationSet.create(doc, sections(doc).filter(s => !s.node.attrs.anchor).map(s => Decoration.node(s.pos, s.pos + s.node.nodeSize, { id: s.anchor })))
          views.set(doc, view)
        }
        return view
      } },
      appendTransaction(transactions, oldState, state) {
        if (!transactions.some(t => t.docChanged) || transactions.some(isChangeOrigin)) return null
        const tr = state.tr
        for (const s of sections(oldState.doc)) {
          if (s.node.attrs.anchor || !s.title) continue
          let pos = s.pos, removed = false
          for (const t of transactions) { const mapped = t.mapping.mapResult(pos, 1); if (mapped.deleted) { removed = true; break }; pos = mapped.pos }
          const node = !removed && state.doc.nodeAt(pos)
          if (node && node.type === s.node.type && !node.attrs.anchor && node.textContent !== s.title) tr.setNodeAttribute(pos, 'anchor', s.anchor)
        }
        return tr.docChanged ? tr : null
      },
    })]
  },
})
