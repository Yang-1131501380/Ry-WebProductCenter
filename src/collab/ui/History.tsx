import { useCallback, useEffect, useMemo, useRef, useState, type RefObject } from 'react'
import type { HocuspocusProvider } from '@hocuspocus/provider'
import './history.css'

type Item = {
  revision: number
  created_at: string
  author: string
  badge: string
}
type Preview = {
  revision: number
  stamp: string
  html: string
  changeCount: number
}
type Group = { entries: Item[] }
type Bucket = { name: string; groups: Group[] }

export function historyBucket(date: Date, now: Date) {
  const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  const daysAgo = (days: number) => new Date(midnight.getFullYear(), midnight.getMonth(), midnight.getDate() - days)
  const weekday = (midnight.getDay() + 6) % 7
  if (date >= midnight) return '今天'
  if (date >= daysAgo(1)) return '昨天'
  if (date >= daysAgo(weekday)) return '本周'
  if (date >= daysAgo(weekday + 7)) return '上周'
  return `${date.getFullYear() === now.getFullYear() ? '' : `${date.getFullYear()}年`}${date.getMonth() + 1}月`
}

export function groupHistory(items: Item[], now = new Date()): Bucket[] {
  const buckets: Bucket[] = []
  for (const item of items) {
    const date = new Date(item.created_at)
    const name = historyBucket(date, now)
    let bucket = buckets.at(-1)
    if (bucket?.name !== name) {
      bucket = { name, groups: [] }
      buckets.push(bucket)
    }
    const group = bucket.groups.at(-1)
    const first = group?.entries[0]
    // A folded group's entire span is at most ten minutes.
    if (first && first.author !== '系统' &&
        first.author === item.author && +new Date(first.created_at) - +date <= 600_000) {
      group.entries.push(item)
    } else bucket.groups.push({ entries: [item] })
  }
  return buckets
}

const timestamp = new Intl.DateTimeFormat('zh-CN', {
  month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
})
const colors = ['#466fcc', '#268365', '#8a57ad', '#b0662a', '#227c9c']
let nextRequest = 0

function TimelineEntry({ item, latest, selected, count, busy, onSelect }: {
  item: Item; latest: boolean; selected: boolean; count?: number; busy: boolean; onSelect: () => void
}) {
  let hash = 0
  for (const char of item.author) hash = (hash * 31 + (char.codePointAt(0) ?? 0)) % colors.length
  const color = colors[hash]
  const parts = timestamp.formatToParts(new Date(item.created_at))
  const part = (type: Intl.DateTimeFormatPartTypes) => parts.find(p => p.type === type)?.value
  return (
    <button type="button" className="history-entry" disabled={busy} aria-current={selected ? 'true' : undefined} onClick={onSelect}>
      <span className="history-entry-heading">
        <time dateTime={item.created_at}>{part('month')}月{part('day')}日 {part('hour')}:{part('minute')}</time>
        {latest && <span className="history-badge history-badge-latest">最近更新</span>}
      </span>
      <span className="history-entry-meta">
        <span className="history-author-dot" style={{ backgroundColor: color }} />
        <span>{item.author}</span>
        {item.badge && <span className="history-badge">{item.badge}</span>}
        {count && <span className="history-badge">{count} 条</span>}
      </span>
    </button>
  )
}

function Timeline({ items, selected, busy, onSelect }: {
  items: Item[]; selected: number | undefined; busy: boolean; onSelect: (item: Item) => void
}) {
  const [expanded, setExpanded] = useState<Set<number>>(new Set())
  const buckets = useMemo(() => groupHistory(items), [items])
  return buckets.map(bucket => (
    <section className="history-bucket" key={bucket.name}>
      <h3>{bucket.name}</h3>
      {bucket.groups.map(({ entries: [first, ...children] }) => {
        const open = expanded.has(first.revision)
        return (
          <div key={first.revision} className="history-timeline-group">
            <div className="history-timeline-row">
              {children.length > 0 && <button type="button" className="history-toggle" aria-expanded={open}
                aria-label={open ? '折叠连续记录' : '展开连续记录'} onClick={() => setExpanded(previous => {
                  const next = new Set(previous)
                  if (next.has(first.revision)) next.delete(first.revision)
                  else next.add(first.revision)
                  return next
                })}>{open ? '▾' : '▸'}</button>}
              <TimelineEntry item={first} busy={busy} latest={first === items[0]}
                selected={selected === first.revision || (!open && children.some(item => item.revision === selected))}
                count={children.length ? children.length + 1 : undefined} onSelect={() => onSelect(first)} />
            </div>
            {open && <div className="history-subentries">{children.map(item => (
              <TimelineEntry key={item.revision} item={item} busy={busy} latest={false} selected={selected === item.revision} onSelect={() => onSelect(item)} />
            ))}</div>}
          </div>
        )
      })}
    </section>
  ))
}

function HistoryToolbar({ onClose, onRestore, onJump, busy, active, total, canRestore }: {
  onClose?: () => void; onRestore: () => void; onJump: (index: number) => void
  busy: boolean; active: number; total: number; canRestore: boolean
}) {
  return (
      <header className="history-toolbar">
        <button type="button" className="history-back" onClick={onClose}>← 返回文档</button>
        <button type="button" className="history-restore" disabled={!canRestore} onClick={onRestore}>还原此历史记录</button>
        <div className="history-navigation">
          <span aria-live="polite">编辑记录 {total ? active + 1 : 0}/{total}</span>
          <button type="button" disabled={busy || active <= 0} onClick={() => onJump(active - 1)}>上一项</button>
          <button type="button" disabled={busy || active + 1 >= total} onClick={() => onJump(active + 1)}>下一项</button>
        </div>
      </header>
  )
}

function HistoryDocument({ pane, doc, title, preview, error, busy, onRetry }: {
  pane: RefObject<HTMLElement | null>; doc: RefObject<HTMLDivElement | null>
  title?: string; preview: Preview | null; error: string; busy: boolean; onRetry: () => void
}) {
  return (
      <main ref={pane} className="history-document-pane" aria-label="历史正文" aria-busy={busy}>
        {error && <div className="history-message" role="alert">{error} <button type="button" onClick={onRetry}>重试</button></div>}
        {(busy) && <p className="history-message" role="status">正在读取…</p>}
        {!preview && !busy && !error && <p className="history-message">近 30 天没有保存记录。</p>}
        {preview && <article className="chapter-sheet history-document">
          {title && <h1 className="chapter-title">{title}</h1>}
          {preview.html ? <div key={preview.revision} ref={doc} className="chapter-prose" data-site-content dangerouslySetInnerHTML={{ __html: preview.html }} /> : <p>此版本正文为空。</p>}
        </article>}
      </main>
  )
}

export function History({ provider, nickname, title, onClose }: {
  provider: HocuspocusProvider
  nickname: string
  title?: string
  onClose?: () => void
}) {
  const [items, setItems] = useState<Item[]>([])
  const [more, setMore] = useState(false)
  const [preview, setPreview] = useState<Preview | null>(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const [selected, setSelected] = useState<number>()
  const [busy, setBusy] = useState(false)
  const [active, setActive] = useState(-1)
  const doc = useRef<HTMLDivElement>(null)
  const pane = useRef<HTMLElement>(null)
  const page = useRef<AbortController | null>(null)
  const pending = useRef<number | null>(null)
  const close = useRef(onClose)
  useEffect(() => { close.current = onClose }, [onClose])

  const send = useCallback((action: 'preview' | 'restore', item: { revision: number; stamp?: string; nickname?: string }) => {
    if (!provider.isSynced) {
      setError('请连接服务端后查看历史')
      return
    }
    const requestId = ++nextRequest
    pending.current = requestId
    setError('')
    setBusy(true)
    if (action === 'preview') {
      setSelected(item.revision)
      setPreview(null)
      setActive(-1)
    }
    provider.sendStateless('history:' + JSON.stringify({ action, requestId, ...item }))
  }, [provider])

  const load = useCallback(async (before?: number) => {
    page.current?.abort()
    const controller = new AbortController()
    page.current = controller
    setLoading(true)
    setError('')
    try {
      const id = provider.configuration.name.split(':')[0]
      const response = await fetch(`/api/chapters/${id}/history${before ? `?before=${before}` : ''}`, { signal: controller.signal })
      if (!response.ok) throw Error('无法读取章节历史')
      const data: { items: Item[]; more: boolean } = await response.json()
      if (controller.signal.aborted) return
      setItems(previous => before ? [...previous, ...data.items] : data.items)
      setMore(data.more)
      if (!before && data.items[0]) send('preview', { revision: data.items[0].revision })
    } catch {
      if (!controller.signal.aborted) setError('无法读取章节历史，请检查连接后重试')
    } finally {
      if (!controller.signal.aborted) setLoading(false)
    }
  }, [provider, send])

  useEffect(() => {
    const receive = ({ payload }: { payload: string }) => {
      const receipt = JSON.parse(payload)
      if (receipt.type === 'rollback-complete') {
        pending.current = null
        setBusy(false)
        setPreview(null)
        close.current?.()
        return
      }
      if (receipt.type !== 'history' || receipt.requestId !== pending.current) return
      pending.current = null
      setBusy(false)
      if (receipt.error) {
        setError(receipt.error)
        setPreview(null)
      } else {
        setPreview(receipt)
        pane.current?.scrollTo({ top: 0 })
      }
    }
    const disconnected = () => {
      pending.current = null
      setBusy(false)
      setPreview(null)
      setActive(-1)
      setError('连接已断开，请重连后重新查看')
    }
    provider.on('stateless', receive)
    provider.on('disconnect', disconnected)
    void load()
    return () => {
      provider.off('stateless', receive)
      provider.off('disconnect', disconnected)
      page.current?.abort()
      pending.current = null
    }
  }, [provider, load])

  const total = preview?.changeCount ?? 0
  const jump = (index: number) => {
    const target = doc.current?.querySelector<HTMLElement>(`[data-history-change="${index}"]`)
    if (!target) return
    doc.current?.querySelector('[data-history-active]')?.removeAttribute('data-history-active')
    target.setAttribute('data-history-active', '')
    setActive(index)
    target.scrollIntoView({ behavior: 'smooth', block: 'center' })
  }
  const restore = () => {
    if (preview && window.confirm('确认还原此历史记录？这将替换整个章节的当前正文，通知协作者，并生成一条新记录。')) {
      send('restore', { revision: preview.revision, stamp: preview.stamp, nickname })
    }
  }

  return (
    <section className="history-overlay chapter-page" aria-label="章节历史">
      <HistoryToolbar onClose={onClose} onRestore={restore} onJump={jump} busy={busy || loading}
        active={active} total={total} canRestore={Boolean(preview && !busy && !loading && preview.revision !== items[0]?.revision)} />
      <h2 className="history-sidebar-heading">历史记录</h2>
      <HistoryDocument pane={pane} doc={doc} title={title} preview={preview} error={error}
        busy={busy || loading} onRetry={() => void load()} />
      <aside className="history-sidebar" aria-label="历史时间线">
        <Timeline items={items} selected={selected} busy={busy || loading} onSelect={item => send('preview', { revision: item.revision })} />
        {more && <button type="button" className="history-more" disabled={loading || busy} onClick={() => void load(items.at(-1)?.revision)}>加载更早记录</button>}
      </aside>
    </section>
  )
}
