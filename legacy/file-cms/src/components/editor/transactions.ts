import { closeHistory } from '@tiptap/pm/history'
import type { Editor } from '@tiptap/core'
import { Plugin, PluginKey, TextSelection } from '@tiptap/pm/state'
import type { Slice } from '@tiptap/pm/model'

export type EditorRange = { from: number; to: number }
type Tracked = EditorRange & { slice: Slice }
const key = new PluginKey<Map<string, Tracked>>('manual-tracked-ranges')
export function trackedRangesPlugin() {
  return new Plugin({
    key,
    state: {
      init: () => new Map<string, Tracked>(),
      apply(tr, previous) {
        const next = new Map<string, Tracked>()
        for (const [id, value] of previous) {
          const start = tr.mapping.mapResult(value.from, 1)
          const end = tr.mapping.mapResult(value.to, value.from === value.to ? 1 : -1)
          if (start.deletedAcross || end.deletedAcross || start.pos > end.pos) continue
          const slice = tr.doc.slice(start.pos, end.pos)
          if (!slice.eq(value.slice)) continue
          next.set(id, { from: start.pos, to: end.pos, slice })
        }
        const meta = tr.getMeta(key)
        if (meta?.add) next.set(meta.id, { ...meta.add, slice: tr.doc.slice(meta.add.from, meta.add.to) })
        if (meta?.remove) next.delete(meta.remove)
        return next
      }
    }
  })
}
export function captureRange(editor: Editor, range: EditorRange) {
  const id = crypto.randomUUID()
  editor.view.dispatch(editor.state.tr.setMeta(key, { id, add: range }).setMeta('addToHistory', false))
  return id
}
export function resolveRange(editor: Editor, id: string): EditorRange | null {
  if (editor.isDestroyed) return null
  return key.getState(editor.state)?.get(id) ?? null
}
export function forgetRange(editor: Editor, id: string) {
  if (!editor.isDestroyed) editor.view.dispatch(editor.state.tr.setMeta(key, { remove: id }).setMeta('addToHistory', false))
}
export function topLevelRange(editor: Editor, position: number): EditorRange | null {
  let result: EditorRange | null = null
  editor.state.doc.forEach((node, offset) => {
    if (position >= offset && position < offset + node.nodeSize) result = { from: offset, to: offset + node.nodeSize }
  })
  return result
}
export function moveTopLevelBlock(editor: Editor, range: EditorRange, target: number) {
  if (!editor.isEditable || target >= range.from && target <= range.to) return false
  const node = editor.state.doc.nodeAt(range.from)
  if (!node || node.type.name === 'rawHtml' || topLevelRange(editor, range.from)?.to !== range.to) return false
  let boundary = target === editor.state.doc.content.size
  editor.state.doc.forEach((_node, offset) => { if (offset === target) boundary = true })
  if (!boundary) return false
  const tr = editor.state.tr.delete(range.from, range.to)
  const insert = tr.mapping.map(target, -1)
  tr.insert(insert, node)
  tr.setSelection(TextSelection.near(tr.doc.resolve(Math.min(insert + 1, tr.doc.content.size))))
  editor.view.dispatch(closeHistory(tr).scrollIntoView())
  editor.view.focus()
  return true
}
