import { createPortal } from 'react-dom'
import { useEffect, useRef, useState } from 'react'
import { useEditorState, type Editor } from '@tiptap/react'
import type { Slice } from '@tiptap/pm/model'
import { Icon } from './icons'
import { neighbor, sections, titleHeading, type Section } from './sections'
import './reading-navigation.css'

function locate(editor: Editor, pos: number) {
  const node = editor.view.nodeDOM(pos), pane = editor.view.dom.closest('.workbench-scroll')
  if (node instanceof HTMLElement && pane) pane.scrollTop += node.getBoundingClientRect().top - pane.getBoundingClientRect().top - 24
}
function scope(editor: Editor, s: Section) {
  let headings = 0, paragraphs = 0, images = 0, tables = 0
  editor.state.doc.nodesBetween(s.pos, s.end, (n, p, parent) => {
    if (p === s.pos) return
    if (n.type.name === 'heading') headings++
    if (n.type.name === 'paragraph' && parent === editor.state.doc && n.textContent) paragraphs++
    if (n.type.name === 'table') tables++
    if (n.type.name === 'inlineResource' || (n.type.name === 'resourceBlock' && n.attrs.kind === 'media')) images++
  })
  return ['本小节标题', headings && `${headings} 个子标题`, paragraphs && `${paragraphs} 段正文`, tables && `${tables} 张表格`, images && `${images} 张图片`].filter(Boolean).join('、')
}
export function Outline({ editor, title, locked, sectionSlot }: { editor: Editor; title: string; locked: boolean; sectionSlot: HTMLUListElement | null }) {
  const doc = useEditorState({ editor, selector: ({ editor }) => editor.state.doc, equalityFn: Object.is })
  const all = sections(doc), own = titleHeading(doc, title), items = all.filter(s => s.node !== own)
  const [visible, setVisible] = useState(''), [selected, select] = useState(''), [editing, edit] = useState(false)
  const [form, setForm] = useState<'add' | 'rename' | 'delete' | null>(null), [name, setName] = useState('')
  const pending = useRef<{ section: Section; slice: Slice; description: string } | null>(null)
  const [conflict, setConflict] = useState('')
  const dialog = useRef<HTMLDialogElement>(null)
  const active = items.find(s => s.anchor === (editing ? selected : visible)) || items[0]
  const minLevel = Math.min(6, ...items.map(s => s.level))
  useEffect(() => {
    const pane = editor.view.dom.closest('.workbench-scroll')
    if (!pane) return
    let frame = 0
    const measure = () => {
      const start = pane.getBoundingClientRect().top + 32
      let at = items[0]
      for (const s of items) {
        const el = editor.view.nodeDOM(s.pos)
        if (!(el instanceof Element) || el.getBoundingClientRect().top > start) break
        at = s
      }
      if (pane.scrollHeight > pane.clientHeight && pane.scrollTop + pane.clientHeight >= pane.scrollHeight - 1) at = items.at(-1)
      setVisible(at?.anchor || '')
    }
    const schedule = () => { cancelAnimationFrame(frame); frame = requestAnimationFrame(measure) }
    const resize = new ResizeObserver(schedule); resize.observe(pane); resize.observe(editor.view.dom)
    schedule(); pane.addEventListener('scroll', schedule, { passive: true })
    return () => { cancelAnimationFrame(frame); pane.removeEventListener('scroll', schedule); resize.disconnect() }
  }, [doc, editor, title])
  function focusSection(s: Section) {
    select(s.anchor)
    editor.commands.setTextSelection(s.pos + 1)
    locate(editor, s.pos)
  }
  function start(mode: 'add' | 'rename' | 'delete') {
    pending.current = active && mode !== 'add' ? { section: active, slice: doc.slice(active.pos, active.end), description: scope(editor, active) } : null
    setConflict(''); setForm(mode); setName(mode === 'rename' ? active?.title || '' : ''); dialog.current?.showModal()
  }
  function commit(direction?: 'up' | 'down') {
    if (!editor.isEditable || locked) return
    const { tr, doc, schema } = editor.state, entries = sections(doc)
    const target = direction ? active : pending.current?.section
    const s = target && entries.find(x => x.anchor === target.anchor && x.node.eq(target.node))
    if (!direction && form !== 'add' && (!s || (form === 'delete' && !doc.slice(s.pos, s.end).eq(pending.current!.slice)))) {
      setConflict('这个小节已被协作者修改，请关闭后重新选择。'); return
    }
    let dest: number | undefined
    if (!direction && form === 'add' && name.trim()) {
      dest = doc.content.size
      tr.insert(dest, [schema.nodes.heading.create({ level: 2 }, schema.text(name.trim())), schema.nodes.paragraph.create()])
    } else if (!s) return
    else if (direction) {
      const peer = neighbor(entries, s, direction)
      if (!peer || peer.node === own) return
      // Pin legacy generated anchors in the two subtrees before exchanging them.
      const lo = Math.min(s.pos, peer.pos), hi = Math.max(s.end, peer.end)
      for (const h of entries) if (h.pos >= lo && h.pos < hi && !h.node.attrs.anchor) tr.setNodeAttribute(h.pos, 'anchor', h.anchor)
      const section = tr.doc.slice(s.pos, s.end).content
      tr.delete(s.pos, s.end)
      dest = tr.mapping.map(direction === 'up' ? peer.pos : peer.end)
      tr.insert(dest, section)
    } else if (form === 'rename' && name.trim()) {
      if (!s.node.attrs.anchor) tr.setNodeAttribute(s.pos, 'anchor', s.anchor)
      tr.insertText(name.trim(), s.pos + 1, s.pos + s.node.nodeSize - 1); dest = s.pos
    } else if (form === 'delete') tr.delete(s.pos, s.end)
    else return
    editor.view.dispatch(tr); dialog.current?.close()
    if (dest !== undefined) { const next = sections(editor.state.doc).find(h => h.pos === dest); if (next) { select(next.anchor); locate(editor, dest) } }
  }
  const peer = (d: 'up' | 'down') => active && neighbor(all, active, d)
  return <nav className="chapter-outline" id="chapter-outline" aria-label="本页目录">
    {sectionSlot && createPortal(all.filter(s => s.level === 2).map(s => <li key={s.anchor}>
      <button type="button" aria-current={visible === s.anchor ? 'location' : undefined} onClick={() => focusSection(s)}>{s.title || '无标题'}</button>
    </li>), sectionSlot)}
    <div className="outline-head"><span><Icon name="outline" />本页大纲</span></div>
    <div className="outline-meta"><span className="outline-spacer" />{!locked && <button aria-label="编辑小节" aria-pressed={editing} onClick={() => { select(visible || items[0]?.anchor || ''); edit(!editing) }}><Icon name={editing ? 'check' : 'pencil'} />{editing ? '完成' : '编辑小节'}</button>}</div>
    <ol className="section-list">{items.map(s => <li key={s.anchor} data-top={s.level === minLevel} style={{ paddingInlineStart: Math.max(0, s.level - minLevel) * 12 }}>
      <button type="button" aria-current={s === active ? 'location' : undefined} onClick={() => focusSection(s)}>{s.title || '无标题'}</button>
    </li>)}</ol>
    {!items.length && <p className="empty-outline">添加小节标题后会出现在这里。</p>}
    {editing && !locked && <div className="section-editor">
      {active && <><small>当前小节</small><strong>{active.title || '无标题'}</strong>
        <div className="section-actions"><button aria-label={`改名 ${active.title}`} onClick={() => start('rename')}><Icon name="pencil" />改名</button>
          {(['up', 'down'] as const).map((d, i) => <button key={d} className="icon-button" aria-label={`${i ? '下移' : '上移'} ${active.title}`} title={i ? '下移整个小节' : '上移整个小节'} disabled={!peer(d) || peer(d)?.node === own} onClick={() => commit(d)}><Icon name={i ? 'arrowDown' : 'arrowUp'} /></button>)}
          <button className="danger icon-button" aria-label={`删除 ${active.title}`} title="删除小节" disabled={!active.root} onClick={() => start('delete')}><Icon name="bin" /></button></div></>}
      <button className="add-section" onClick={() => start('add')}><Icon name="plus" />新增小节</button>
    </div>}
    <dialog ref={dialog} className="compact-dialog" aria-labelledby="section-form-title" onClose={() => setForm(null)}><form onSubmit={e => { e.preventDefault(); commit() }}>
      <div className="dialog-heading"><h2 id="section-form-title">{form === 'rename' ? '重命名小节' : form === 'delete' ? '删除整个小节？' : '新增小节'}</h2><button type="button" className="icon-button" aria-label="关闭" onClick={() => dialog.current?.close()}><Icon name="close" /></button></div>
      {form === 'delete' ? pending.current && <p>将删除「{pending.current.section.title}」及其所属内容，包括{pending.current.description}。范围截止到下一个同级或上级标题。</p> : <label>小节标题<input key={form} autoFocus required value={name} onChange={e => setName(e.target.value)} /></label>}
      {conflict && <p role="alert">{conflict}</p>}
      <div className="form-actions"><button type="button" onClick={() => dialog.current?.close()}>取消</button><button type="submit" disabled={Boolean(conflict) || (form !== 'delete' && !name.trim())} className={form === 'delete' ? 'destructive' : 'primary'}>{form === 'delete' ? '删除整个小节' : '确定'}</button></div>
    </form></dialog>
  </nav>
}
