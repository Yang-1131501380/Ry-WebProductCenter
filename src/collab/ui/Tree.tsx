import { displayNavigationLabel } from '../../core/site/navigation-labels.mjs'
import { useEffect, useState } from 'react'
import { Icon } from './icons'
import { chapterTree, manualTree, type ChapterHeading } from '../chapter-tree.ts'
export type Manual = { manual_id: string; title: string; language: string; product_line?: string; counterpart_id?: string; download_chapter_id: string | null; site_download_chapter_id: string | null }
export type Item = {
  headings: ChapterHeading[]
  generation: number
  chapter_id: string
  manual_id: string
  parent_id: string | null
  position: number
  title: string
  route?: string
  source_chapter_id?: string | null
}

type Props = {
  items: Item[]
  current: string
  manual: Manual
  pending?: string[]
  sectionSlot: (el: HTMLUListElement | null) => void
  editable: boolean
  open: (id: string, anchor?: string) => void
  refresh: () => Promise<void>
}
export function Tree({
  items,
  current,
  manual: m,
  pending,
  sectionSlot,
  editable,
  open,
  refresh,
}: Props) {
  const [busy, setBusy] = useState(false),
    [error, setError] = useState('')
  const [folded, fold] = useState<Set<string>>(new Set())
  const [managing, setManaging] = useState(false)
  const [form, setForm] = useState<{ action: 'add' | 'rename'; fields: Record<string, unknown>; label: string } | null>(null)
  const [name, setName] = useState('')
  async function change(
    manual: Manual,
    action: string,
    fields: Record<string, unknown>,
  ) {
    if (!editable) return false
    setBusy(true)
    setError('')
    try {
      const r = await fetch('/api/tree', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          manual_id: manual.manual_id,
          action,
          ...fields,
        }),
      })
      if (!r.ok) throw Error((await r.text()) || '目录操作失败')
      await refresh()
      return true
    } catch (e) {
      setError(e instanceof Error ? e.message : '目录操作失败')
    } finally {
      setBusy(false)
    }
  }
  function add(parent_id: string | null) {
    setName(''); setForm({ action: 'add', fields: { parent_id }, label: parent_id ? '新增子章节' : '新增顶层章节' })
  }
  const all = items.filter(n => n.manual_id === m.manual_id)
  const selected = all.find(n => n.chapter_id === current)
  const actualTree = chapterTree(items, m.manual_id)
  const { tree: children, groups, download } = manualTree(items, m)
  const byId = new Map(all.map(n => [n.chapter_id, n]))
  const ancestors: string[] = []
  for (let parent = selected?.parent_id; parent && !ancestors.includes(parent); parent = byId.get(parent)?.parent_id) ancestors.push(parent)
  const path = ancestors.join('/')
  useEffect(() => {
    setForm(null)
    fold(old => new Set([...old].filter(id => id !== current && !path.split('/').includes(id))))
  }, [current, path])
  useEffect(() => {
    if (editable) return
    setManaging(false)
    setForm(null)
    setError('')
  }, [editable])
  const groupHasSelection = (n: Item) => current === n.chapter_id || ancestors.includes(n.chapter_id)
  function toggle(id: string) {
    fold(old => { const next = new Set(old); if (!next.delete(id)) next.add(id); return next })
  }
  function branch(n: Item): React.ReactNode {
    const nodes = children.get(n.chapter_id)
    return nodes?.length && !folded.has(n.chapter_id) ? <ul>{nodes.map(node => entry(node))}</ul> : null
  }
  const pendingDot = (n: Item) => pending?.includes(n.chapter_id) && <span className="pending-dot" role="img" aria-label="有未发布改动" title="有未发布改动" />
  const entry = (n: Item, label = displayNavigationLabel(n.title, m.language)): React.ReactNode => (
    <li key={n.chapter_id}>
      <div className="tree-row" data-active={current === n.chapter_id}>
        {children.get(n.chapter_id)?.length ? <button className="branch-toggle" aria-label={`展开或收起 ${n.title}`} aria-expanded={!folded.has(n.chapter_id)}
          onClick={() => toggle(n.chapter_id)}><Icon name={folded.has(n.chapter_id) ? 'right' : 'down'} /></button> : <span className="tree-index" aria-hidden="true" />}
        <button className="chapter-entry" aria-current={current === n.chapter_id ? 'page' : undefined} title={label} onClick={() => open(n.chapter_id)}>{label}</button>
        {pendingDot(n)}
      </div>
      {branch(n)}
    </li>
  )
  function sectionGroup(n: Item, title: string) {
    const expanded = !folded.has(n.chapter_id)
    return <li key={n.chapter_id}>
      <div className="tree-row manual-group-summary" data-active={current === n.chapter_id}>
        <button className="chapter-entry" aria-current={current === n.chapter_id ? 'page' : undefined} onClick={() => open(n.chapter_id)}>{title}</button>
        {pendingDot(n)}
        <button className="branch-toggle" aria-label={`展开或收起 ${title}`} aria-expanded={expanded} onClick={() => toggle(n.chapter_id)}><Icon name={expanded ? 'down' : 'right'} /></button>
      </div>
      {expanded && (current === n.chapter_id
        ? <ul className="manual-sections" ref={sectionSlot} />
        : <ul className="manual-sections">{n.headings.map(heading => <li key={heading.id}>
          <button onClick={() => open(n.chapter_id, heading.id)}>{heading.text}</button>
        </li>)}</ul>)}
      {expanded && branch(n)}
    </li>
  }
  const selectedGroup = groups.find(group => group.nodes.some(groupHasSelection))
  const siblings = selected?.parent_id
    ? actualTree.get(selected.parent_id) ?? []
    : (selectedGroup?.nodes ?? []).filter(node => node !== download)
  const index = siblings.findIndex(n => n.chapter_id === current)
  const move = (parent_id: string | null, before_id: string | null) => change(m, 'move', { chapter_id: current, parent_id, before_id })
  function eligible(n: Item) {
    for (let p: Item | undefined = n; p; p = p.parent_id ? byId.get(p.parent_id) : undefined) {
      if (p === selected) return false
    }
    return true
  }
  return <>
    <div className="manual-picker">
      <strong data-manual={m.manual_id} aria-label="当前手册">{m.title}</strong>

    </div>
    <div className="tree-heading"><strong>章节目录</strong>{editable && <button aria-expanded={managing} aria-label="编辑目录" onClick={() => { setManaging(!managing); setForm(null) }}><Icon name="pencil" />{managing ? '完成' : '编辑目录'}</button>}</div>
    <nav className="chapter-list manual-sidebar" aria-label="章节目录">
      {groups.length ? groups.map(group => <div key={group.id} className="manual-tree-group">
        {group.id === 'product' && <h2>{group.title}</h2>}
        <ul className="chapter-tree manual-chapters">{group.nodes.map(node => {
          if (group.sections) return sectionGroup(node, group.title)
          if (node === download) return entry(node, m.language === 'en' ? 'Download Center' : '下载中心')
          return entry(node, group.id === 'faq' ? group.title : undefined)
        })}</ul>
      </div>) : <p>暂无章节</p>}
    </nav>
    {editable && managing && <section className="tree-manager sidebar-manager" aria-labelledby="tree-manager-title">
      <div className="dialog-heading"><h2 id="tree-manager-title">管理目录</h2><button aria-label="关闭" onClick={() => setManaging(false)}><Icon name="close" /></button></div>
      {error && <p role="alert">{error}</p>}
      {form ? <form className="tree-name-form" onSubmit={e => {
        e.preventDefault(); if (name.trim()) void change(m, form.action, { ...form.fields, title: name.trim() }).then(ok => { if (ok) setForm(null) })
      }}><label>{form.label}<input autoFocus aria-label="章节名称" value={name} onChange={e => setName(e.target.value)} required /></label>
        <div><button type="submit" className="primary" disabled={busy || !name.trim()}>确定</button><button type="button" onClick={() => setForm(null)}>取消</button></div></form> : <fieldset disabled={busy}>
        <button onClick={() => add(null)}>新增顶层章节</button>
        {selected && <>
          <small>当前章节：{selected.title}</small>
          <button onClick={() => add(current)}>新增子章节</button>
          <button onClick={() => {
            setName(selected.title); setForm({ action: 'rename', fields: { chapter_id: current }, label: '重命名章节' })
          }}>重命名</button>
          <button disabled={index <= 0} onClick={() => move(selected.parent_id, siblings[index - 1].chapter_id)}>上移</button>
          <button disabled={index < 0 || index === siblings.length - 1} onClick={() => move(selected.parent_id, siblings[index + 2]?.chapter_id ?? null)}>下移</button>
          <label>移至{' '}
            <select aria-label="移至" value={selected.parent_id ?? ''} onChange={e => move(e.target.value || null, null)}>
              <option value="">手册顶层</option>
              {all.filter(node => node.chapter_id !== m.site_download_chapter_id && eligible(node)).map(n => <option key={n.chapter_id} value={n.chapter_id}>{n.title}</option>)}
            </select>
          </label>
          <button className="danger" disabled={actualTree.has(current)} title={actualTree.has(current) ? '请先移走子章节' : undefined} onClick={() => {
            if (confirm(`确定删除「${selected.title}」？章节标识不会复用。`)) void change(m, 'delete', { chapter_id: current })
          }}>删除章节</button>
        </>}
      </fieldset>}
    </section>}
  </>
}
