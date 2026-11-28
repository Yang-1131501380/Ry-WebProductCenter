import { adminText as uiText } from '../../lib/locale'
import { useEffect, useRef, useState } from 'react'
import type { Editor } from '@tiptap/core'
import { insertCommand, insertCommands, menuPosition, slashMatch, type UploadPicker } from './commands'

type Match = NonNullable<ReturnType<typeof slashMatch>>
export default function SlashMenu({ editor, enabled, onOpen, onUpload }: { editor: Editor; enabled: boolean; onOpen: (open: boolean) => void; onUpload: UploadPicker }) {
  const [match, setMatch] = useState<Match | null>(null)
  const [index, setIndex] = useState(0)
  const [position, setPosition] = useState({ left: 0, top: 0 })
  const dismissed = useRef<number | null>(null)
  const composing = useRef(false)
  const lastQuery = useRef<string | null>(null)
  const menu = useRef<HTMLDivElement>(null)
  const query = match?.query.trim().toLocaleLowerCase() ?? ''
  const commands = insertCommands.filter(item => `${item.label} ${item.keywords}`.toLocaleLowerCase().includes(query))
  const close = () => { if (match) dismissed.current = match.from; setMatch(null); onOpen(false) }
  const run = (id: typeof insertCommands[number]['id']) => {
    const current = slashMatch(editor)
    if (!enabled || composing.current || editor.view.composing || !current || current.from !== match?.from || current.to !== match.to) return
    if (insertCommand(editor, id, current, onUpload)) close()
  }
  useEffect(() => {
    const update = () => {
      if (!enabled || composing.current || editor.view.composing) { if (!enabled) dismissed.current = null; setMatch(null); onOpen(false); return }
      const next = slashMatch(editor)
      if (!next) dismissed.current = null
      if (next && dismissed.current === next.from) return
      if (lastQuery.current !== (next?.query ?? null)) setIndex(0)
      lastQuery.current = next?.query ?? null
      setMatch(next)
      if (next) setPosition(menuPosition(editor, next.to))
      onOpen(!!next)
    }
    const begin = () => { composing.current = true; setMatch(null); onOpen(false) }
    const end = () => { composing.current = false; requestAnimationFrame(update) }
    const outside = (event: PointerEvent) => { if (!menu.current?.contains(event.target as Node) && !editor.view.dom.contains(event.target as Node)) { dismissed.current = slashMatch(editor)?.from ?? null; setMatch(null); onOpen(false) } }
    editor.on('transaction', update); editor.on('selectionUpdate', update)
    editor.view.dom.addEventListener('compositionstart', begin)
    editor.view.dom.addEventListener('compositionend', end)
    document.addEventListener('pointerdown', outside)
    document.addEventListener('scroll', update, true); window.addEventListener('resize', update)
    update()
    return () => {
      editor.off('transaction', update); editor.off('selectionUpdate', update)
      editor.view.dom.removeEventListener('compositionstart', begin); editor.view.dom.removeEventListener('compositionend', end)
      document.removeEventListener('pointerdown', outside); document.removeEventListener('scroll', update, true); window.removeEventListener('resize', update)
    }
  }, [editor, enabled, onOpen])
  useEffect(() => {
    const keydown = (event: KeyboardEvent) => {
      if (!match || !enabled || event.isComposing || event.keyCode === 229 || composing.current || editor.view.composing) return
      if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); close(); return }
      if (!commands.length) return
      if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        event.preventDefault(); event.stopPropagation(); setIndex(value => (value + (event.key === 'ArrowDown' ? 1 : -1) + commands.length) % commands.length)
      } else if (event.key === 'Enter') { event.preventDefault(); event.stopPropagation(); run(commands[index % commands.length].id) }
    }
    editor.view.dom.addEventListener('keydown', keydown, true)
    return () => editor.view.dom.removeEventListener('keydown', keydown, true)
  }, [editor, match, index, enabled, commands])
  useEffect(() => { menu.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' }) }, [index])
  if (!match || !enabled) return null
  return <div ref={menu} className="wo-insert-menu wo-floating-menu" role="listbox" aria-label={uiText("快捷插入", "Quick insert")} style={position} onMouseDown={event => event.preventDefault()}>
    <div className="wo-menu-caption">{uiText("插入内容 · ↑↓ 选择 · Enter 确认 · Esc 取消", "Insert content · ↑↓ Select · Enter Confirm · Esc Cancel")}</div>
    {commands.length ? commands.map((item, itemIndex) => <button type="button" role="option" aria-selected={itemIndex === index % commands.length} key={item.id} onMouseEnter={() => setIndex(itemIndex)} onClick={() => run(item.id)}>{item.label}</button>) : <span className="wo-menu-caption">{uiText("没有匹配的内容", "No matching content")}</span>}
  </div>
}
