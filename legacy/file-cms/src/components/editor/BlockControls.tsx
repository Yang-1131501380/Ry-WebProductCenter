import { adminText as uiText } from '../../lib/locale'
import { closeHistory } from '@tiptap/pm/history'
import { useEffect, useRef, useState } from 'react'
import type { Editor, JSONContent } from '@tiptap/core'
import { insertCommands, type InsertId, type UploadPicker } from './commands'
import { captureRange, forgetRange, moveTopLevelBlock, resolveRange, topLevelRange, type EditorRange } from './transactions'

type Hover = EditorRange & { left: number; top: number }
function blockContent(id: InsertId): JSONContent {
  const paragraph = { type: 'paragraph' }
  if (id === 'h1' || id === 'h2' || id === 'h3') return { type: 'heading', attrs: { level: Number(id[1]) } }
  if (id === 'bulletList' || id === 'orderedList') return { type: id, content: [{ type: 'listItem', content: [paragraph] }] }
  if (id === 'blockquote') return { type: id, content: [paragraph] }
  if (id === 'codeBlock') return { type: id }
  if (id === 'table') return { type: 'table', content: [0, 1, 2].map(row => ({ type: 'tableRow', content: [0, 1, 2].map(() => ({ type: row === 0 ? 'tableHeader' : 'tableCell', content: [paragraph] })) })) }
  return paragraph
}
export default function BlockControls({ editor, enabled, onOpen, onDragging, onUpload }: { editor: Editor; enabled: boolean; onOpen: (open: boolean) => void; onDragging: (drag: boolean) => void; onUpload: UploadPicker }) {
  const [hover, setHover] = useState<Hover | null>(null)
  const [open, setOpen] = useState(false)
  const [insert, setInsert] = useState<'before' | 'after' | null>(null)
  const [drop, setDrop] = useState<{ left: number; top: number; width: number } | null>(null)
  const controls = useRef<HTMLDivElement>(null)
  const tracked = useRef<string | null>(null)
  const stopDrag = useRef<(() => void) | null>(null)
  const hide = () => { setOpen(false); setInsert(null); onOpen(false) }
  const targetRange = () => tracked.current ? resolveRange(editor, tracked.current) : null
  const capture = (range: EditorRange) => { if (tracked.current) forgetRange(editor, tracked.current); tracked.current = captureRange(editor, range) }
  useEffect(() => {
    if (!enabled) { hide(); setHover(null); stopDrag.current?.() }
  }, [enabled])
  useEffect(() => {
    const point = (event: MouseEvent) => {
      if (!enabled || open || stopDrag.current || !editor.isEditable) return
      const element = event.target as HTMLElement
      let direct = element.closest('.tiptap > *') as HTMLElement | null
      if (!direct || direct.parentElement !== editor.view.dom) return
      const position = editor.view.posAtDOM(direct, 0)
      const range = topLevelRange(editor, Math.max(0, position))
      if (!range || editor.state.doc.nodeAt(range.from)?.type.name === 'rawHtml') { setHover(null); return }
      const rect = direct.getBoundingClientRect()
      setHover({ ...range, left: Math.max(2, rect.left - 73), top: rect.top + 1 })
    }
    const outside = (event: PointerEvent) => { if (!controls.current?.contains(event.target as Node)) { hide(); if (!editor.view.dom.contains(event.target as Node)) setHover(null) } }
    const escape = (event: KeyboardEvent) => { if (event.key === 'Escape') { hide(); stopDrag.current?.(); setHover(null) } }
    const scroll = () => { if (!open) setHover(null); stopDrag.current?.() }
    editor.view.dom.addEventListener('mousemove', point)
    document.addEventListener('pointerdown', outside); document.addEventListener('keydown', escape)
    document.addEventListener('scroll', scroll, true); window.addEventListener('resize', scroll)
    return () => {
      editor.view.dom.removeEventListener('mousemove', point)
      document.removeEventListener('pointerdown', outside); document.removeEventListener('keydown', escape)
      document.removeEventListener('scroll', scroll, true); window.removeEventListener('resize', scroll)
    }
  }, [editor, enabled, open])
  useEffect(() => () => { stopDrag.current?.(); if (tracked.current) forgetRange(editor, tracked.current) }, [editor])
  const toggle = (inserting = false) => {
    if (!hover || !enabled || !editor.isEditable) return
    capture(hover); setOpen(true); setInsert(inserting ? 'after' : null); onOpen(true)
  }
  const action = (kind: 'duplicate' | 'delete') => {
    const range = targetRange()
    if (!enabled || !editor.isEditable || !range) { hide(); return }
    const node = editor.state.doc.nodeAt(range.from)
    if (!node || node.type.name === 'rawHtml') return
    const chain = editor.chain().focus().command(({ tr }) => { closeHistory(tr); return true })
    if (kind === 'duplicate') chain.insertContentAt(range.to, node.toJSON()).run()
    else if (editor.state.doc.childCount === 1) chain.insertContentAt(range, { type: 'paragraph' }).run()
    else chain.deleteRange(range).run()
    hide(); setHover(null)
  }
  const add = (id: InsertId) => {
    const range = targetRange()
    if (!enabled || !editor.isEditable || !range) { hide(); return }
    const position = insert === 'before' ? range.from : range.to
    editor.chain().focus().command(({ tr }) => { closeHistory(tr); return true }).insertContentAt(position, blockContent(id)).setTextSelection(position + 1).run()
    if (id === 'image' || id === 'attachment') onUpload(id, { from: position + 1, to: position + 1 })
    hide(); setHover(null)
  }
  const beginDrag = (event: React.PointerEvent<HTMLButtonElement>) => {
    if (!enabled || !editor.isEditable || !hover || open || event.button !== 0) return
    event.preventDefault(); capture(hover)
    const start = { x: event.clientX, y: event.clientY }
    let active = false, target: number | null = null
    const finish = () => { document.removeEventListener('pointermove', move); document.removeEventListener('pointerup', end); document.removeEventListener('pointercancel', cancel); stopDrag.current = null; setDrop(null); onDragging(false) }
    const cancel = () => { finish(); setHover(null) }
    const move = (ev: PointerEvent) => {
      if (!editor.isEditable) { cancel(); return }
      if (!active && Math.hypot(ev.clientX - start.x, ev.clientY - start.y) < 6) return
      active = true; onDragging(true); target = null
      const bounds = editor.view.dom.getBoundingClientRect()
      if (ev.clientX < bounds.left - 80 || ev.clientX > bounds.right + 40 || ev.clientY < bounds.top - 24 || ev.clientY > bounds.bottom + 24) { setDrop(null); return }
      const blocks: { pos: number; rect: DOMRect }[] = []
      editor.state.doc.forEach((_node, offset) => {
        const dom = editor.view.nodeDOM(offset)
        if (dom instanceof HTMLElement) blocks.push({ pos: offset, rect: dom.getBoundingClientRect() })
      })
      let y = bounds.bottom
      target = editor.state.doc.content.size
      for (const block of blocks) if (ev.clientY < (block.rect.top + block.rect.bottom) / 2) { target = block.pos; y = block.rect.top; break }
      setDrop({ left: bounds.left, top: y, width: bounds.width })
    }
    const end = () => {
      const range = targetRange()
      if (active && range && target !== null && editor.isEditable) moveTopLevelBlock(editor, range, target)
      finish(); setHover(null)
    }
    stopDrag.current = cancel
    document.addEventListener('pointermove', move); document.addEventListener('pointerup', end); document.addEventListener('pointercancel', cancel)
  }
  if (!enabled || !hover) return null
  return <>
    <div ref={controls} className="wo-block-controls" style={{ left: hover.left, top: hover.top }} onMouseDown={event => { if ((event.target as HTMLElement).closest('button')) event.preventDefault() }}>
      <button type="button" aria-label={uiText("在块旁插入", "Insert beside block")} title={uiText("在下方插入", "Insert below")} onClick={() => toggle(true)}>＋</button>
      <button type="button" aria-label={uiText("块操作", "Block actions")} title={uiText("块操作", "Block actions")} aria-expanded={open} onClick={() => open ? hide() : toggle()}>⋮</button>
      <button type="button" aria-label={uiText("拖动块排序", "Drag to reorder blocks")} title={uiText("拖动顶层块排序", "Drag to reorder top-level blocks")} disabled={open} className="wo-block-grip" onPointerDown={beginDrag}>⠿</button>
      {open ? <div role="menu" aria-label={uiText("块菜单", "Block menu")} className="wo-block-menu">
        {insert ? <><button type="button" onClick={() => setInsert(null)}>{uiText("← 返回块操作", "← Back to block actions")}</button>{insertCommands.map(item => <button role="menuitem" type="button" key={item.id} onClick={() => add(item.id)}>{item.label}</button>)}</> : <>
          <button role="menuitem" type="button" onClick={() => setInsert('before')}>{uiText("在上方插入", "Insert above")}</button>
          <button role="menuitem" type="button" onClick={() => setInsert('after')}>{uiText("在下方插入", "Insert below")}</button>
          <button role="menuitem" type="button" onClick={() => action('duplicate')}>{uiText("复制为副本", "Duplicate")}</button>
          <button role="menuitem" type="button" className="wo-danger-tool" onClick={() => action('delete')}>{uiText("删除此块", "Delete block")}</button>
        </>}
      </div> : null}
    </div>
    {drop ? <div className="wo-block-drop" style={drop} /> : null}
  </>
}
