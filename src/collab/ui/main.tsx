import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { headingSlug } from '../../core/markdown/heading-slug.mjs'
import { Chapter, type SyncStatus } from './Chapter'
import { Icon } from './icons'
import { ProductBar, productLines } from './ProductBar'
import { ProductManagement } from './ProductManagement'
import { Tree } from './Tree'
import { Publication, usePublication } from './Publication'
import { BatchRecovery } from '../resources/BatchRecovery'
import { useTree } from './useTree'
import './workbench.css'
import './desktop.css'

const loginUrl = '/api/auth/feishu'
const selectionKey = 'collab.selectedChapter'
function useEditorAlignment(chapterId: string, hasManual: boolean) {
  const workbench = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const root = workbench.current
    const bar = root?.querySelector<HTMLElement>('.product-bar')
    const column = root?.querySelector<HTMLElement>('.editor-column')
    const pane = column?.querySelector('.workbench-scroll')
    if (!root || !bar || !column || !pane) return
    const article = pane.querySelector('.workbench-chapter')
    const brand = bar.querySelector('.brand')
    const nav = bar.querySelector<HTMLElement>('.product-nav')
    const actions = bar.querySelector('.product-bar-actions')
    const session = bar.querySelector('.session-tools')
    function align() {
      if (!root || !column || !article) return
      const left = (article.querySelector('.chapter-prose') ?? article).getBoundingClientRect().left
      root.style.setProperty('--editor-inset', `${Math.max(0, left - column.getBoundingClientRect().left)}px`)
      if (!bar || !brand || !nav) return
      const style = getComputedStyle(bar)
      const start = brand.getBoundingClientRect().right + parseFloat(style.columnGap)
      const following = [actions, session].filter(element => element !== null)
      const reserve = following.reduce((width, element) => width + element.getBoundingClientRect().width + parseFloat(style.columnGap), 0)
      const end = bar.getBoundingClientRect().right - parseFloat(style.paddingRight) - reserve
      const labelInset = parseFloat(getComputedStyle(nav.querySelector('summary') ?? nav).paddingLeft)
      const offset = Math.max(0, Math.min(left - start - labelInset, end - start - nav.offsetWidth))
      root.style.setProperty('--product-nav-offset', `${offset}px`)
    }
    align()
    const observer = new ResizeObserver(align)
    for (const element of [bar, column, pane, article, brand, nav, actions, session]) if (element) observer.observe(element)
    return () => {
      observer.disconnect()
      root.style.removeProperty('--editor-inset')
      root.style.removeProperty('--product-nav-offset')
    }
  }, [chapterId, hasManual])
  return workbench
}

function App() {
  const { auth, items, manuals, error, refresh, recheckAuth, signedOut } = useTree()
  const user = auth.state === 'verified' ? auth.user : null
  const [selected, select] = useState(() => location.hash.slice(1).split('#')[0] || sessionStorage.getItem(selectionKey) || '')
  const [managingProducts, manageProducts] = useState(false)
  const [status, report] = useState<SyncStatus>('Connecting')
  const [mode, setMode] = useState<'read' | 'edit'>('read')
  const [pendingExit, setPendingExit] = useState(false)
  const [exitError, setExitError] = useState('')
  const [historyOpen, setHistoryOpen] = useState(false)
  const closeHistory = useCallback(() => setHistoryOpen(false), [])
  const editing = mode === 'edit'
  const [toolbar, setToolbar] = useState(() => localStorage.getItem('collab.toolbar') !== 'closed')
  const [toolSlot, setToolSlot] = useState<HTMLDivElement | null>(null)
  const [peerSlot, setPeerSlot] = useState<HTMLDivElement | null>(null)
  const [sectionSlot, setSectionSlot] = useState<HTMLUListElement | null>(null)
  const [outlineSlot, setOutlineSlot] = useState<HTMLDivElement | null>(null)
  const [contextSlot, setContextSlot] = useState<HTMLDivElement | null>(null)
  const [retrySlot, setRetrySlot] = useState<HTMLDivElement | null>(null)
  const [panelOpen, showPanel] = useState(true)
  const [panel, setPanel] = useState<'outline' | 'resources'>('outline')
  const [resourceSlot, setResourceSlot] = useState<HTMLDivElement | null>(null)
  const showResources = useCallback(() => { setPanel('resources'); showPanel(true) }, [])
  const [manualChoice, chooseManual] = useState('')
  const toggleToolbar = () => setToolbar(value => {
    localStorage.setItem('collab.toolbar', value ? 'closed' : 'open')
    return !value
  })
  const [loggedOut, setLoggedOut] = useState(false)
  const [loggingOut, setLoggingOut] = useState(false)
  const [logoutError, setLogoutError] = useState('')
  const onDeleted = useCallback(() => { closeHistory(); void refresh() }, [closeHistory, refresh])
  const chapters = new Map(items.map((chapter) => [chapter.chapter_id, chapter]))
  const defaultManual = manuals.find(m => m.language === 'zh-CN' && productLines.includes(m.product_line || '') && items.some(i => i.manual_id === m.manual_id))
  // Keep an already-open chapter visible during a network failure, but never after sign-out.
  const showTree = Boolean(user) || auth.state === 'unavailable'
  const id = !showTree ? '' : manualChoice && !selected ? items.find(item => item.manual_id === manualChoice && !item.parent_id)?.chapter_id || '' : [selected, sessionStorage.getItem(selectionKey) || ''].find(
    (candidate) => chapters.has(candidate),
  ) || (items.find(i => i.manual_id === defaultManual?.manual_id && !i.parent_id) || items.find(i => manuals.some(m => m.manual_id === i.manual_id && m.language === 'zh-CN')) || items[0])?.chapter_id || ''
  const chapter = chapters.get(id)
  const manual = showTree ? manuals.find(m => m.manual_id === (chapter?.manual_id || manualChoice)) || manuals[0] : undefined
  const workbench = useEditorAlignment(id, Boolean(manual))
  const siteDownloads = new Map(manuals.flatMap(m => {
    const target = m.site_download_chapter_id
    return target && chapters.has(target) ? [[m.language, target] as const] : []
  }))
  const autoLogin = auth.state === 'signed-out' && !loggedOut
  const syncStatus = user ? status : 'Offline'
  const publication = usePublication(Boolean(user), id, syncStatus)
  const pending = publication.error ? undefined : publication.data?.pending
  const manualChapterIds = items.filter(item => item.manual_id === manual?.manual_id).map(item => item.chapter_id)
  const authMessage = auth.state === 'checking' ? '正在检查登录状态…' : autoLogin ? '正在跳转飞书登录…' :
    auth.state === 'unavailable' ? '无法连接工作台，请检查网络后重试。' : '未认证，请使用飞书登录。'

  function finishEditing() {
    setMode('read')
    setPanel('outline')
    setPendingExit(false)
  }
  function exitEditing() {
    setExitError('')
    if (chapter && syncStatus === 'Syncing') {
      if (navigator.onLine) setPendingExit(true)
      else setExitError('保存尚未确认，重连后再退出编辑。')
    }
    else if (chapter && syncStatus === 'SaveError') setExitError('保存失败，重试保存后再退出编辑。')
    else finishEditing()
  }
  useEffect(() => {
    if (!pendingExit) return
    if (!chapter || !navigator.onLine || syncStatus === 'Offline' || syncStatus === 'Connecting' || syncStatus === 'SaveError') {
      setPendingExit(false)
      setExitError(syncStatus === 'SaveError' ? '保存失败，重试保存后再退出编辑。' : '保存尚未确认，重连后再退出编辑。')
    } else if (syncStatus === 'Saved') finishEditing()
  }, [chapter, pendingExit, syncStatus])

  useEffect(() => {
    if (!chapter || syncStatus === 'Offline' || syncStatus === 'Connecting') setHistoryOpen(false)
  }, [chapter, syncStatus])

  useEffect(() => {
    if (autoLogin && navigator.onLine) location.assign(loginUrl)
  }, [autoLogin])
  useEffect(() => {
    if (!chapter || !editing || !['Syncing', 'SaveError', 'Offline'].includes(syncStatus)) return
    const warn = (e: BeforeUnloadEvent) => e.preventDefault()
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [syncStatus, chapter, editing])
  useEffect(() => {
    if (id) sessionStorage.setItem(selectionKey, id)
  }, [id])

  function scrollAnchor(anchor: string) {
    if (!anchor) return
    try {
      const decoded = decodeURIComponent(anchor)
      const used = new Set<string>()
      for (const heading of document.querySelectorAll('.chapter-prose .tiptap :is(h1,h2,h3,h4,h5,h6)')) {
        const base = headingSlug(heading.textContent || '') || 'section'
        let slug = heading.id || base, count = 1
        while (!heading.id && used.has(slug)) slug = `${base}-${count++}`
        used.add(slug)
        if (slug === decoded) { heading.scrollIntoView({ block: 'start' }); return true }
      }
    } catch { /* malformed fragment */ }
  }
  useEffect(() => {
    const anchor = location.hash.split('#')[2]
    if (!anchor || !id) return
    const observer = new MutationObserver(() => { if (scrollAnchor(anchor)) observer.disconnect() })
    const body = document.querySelector('.workbench-scroll')
    if (body) observer.observe(body, { childList: true, subtree: true, attributeFilter: ['id'] })
    if (scrollAnchor(anchor)) observer.disconnect()
    const timer = window.setTimeout(() => observer.disconnect(), 5000)
    return () => { observer.disconnect(); clearTimeout(timer) }
  }, [id])

  function open(next: string, nextManual = '', anchor = '') {
    if (next === id && (!nextManual || nextManual === manual?.manual_id)) {
      if (anchor) { history.replaceState(null, '', '#' + next + '#' + anchor); scrollAnchor(anchor) }
      return true
    }
    if (editing && chapter && syncStatus !== 'Saved' && !confirm('正文尚未确认保存，仍要切换？')) return false
    setPanel('outline')
    document.querySelector('.workbench-scroll')?.scrollTo(0, 0)
    report('Connecting')
    closeHistory()
    setPendingExit(false)
    setExitError('')
    chooseManual(nextManual || chapters.get(next)?.manual_id || manual?.manual_id || '')
    select(next)
    history.replaceState(null, '', next ? '#' + next + (anchor ? '#' + anchor : '') : location.pathname)
    return true
  }

  function switchManual(manualId: string, pair = false) {
    const destination = manuals.find(m => m.manual_id === manualId)
    const candidates = items.filter(item => item.manual_id === manualId && item.chapter_id !== destination?.site_download_chapter_id)
    const match = pair && chapter?.source_chapter_id ? candidates.find(item => item.source_chapter_id === chapter.source_chapter_id) : undefined
    const roots = candidates.filter(item => !item.parent_id).sort((a, b) => a.position - b.position)
    const first = roots.find(item => item.source_chapter_id === 'index') || roots[0]
    open((match || first)?.chapter_id || '', manualId)
  }

  function switchLanguage(lang: string) {
    if (!manual || manual.language === lang) return
    const pair = manuals.find(m => m.language === lang && m.manual_id === manual.counterpart_id)
    if (pair) switchManual(pair.manual_id, true)
  }

  function resolveTarget(href: string) {
    try {
      const url = new URL(href, location.href)
      if (url.origin !== location.origin) return null
      const [, hashId, anchor] = url.hash.split('#')
      const match = url.pathname === '/' && chapters.has(hashId) ? chapters.get(hashId) : items.find(item => item.route === url.pathname)
      if (match) return match.chapter_id + (anchor ? '#' + anchor : url.pathname !== '/' ? url.hash : '')
      if (href.startsWith('#') && id) return id + url.hash
    } catch { /* invalid URL */ }
    return null
  }
  async function logout() {
    setLoggingOut(true)
    setLogoutError('')
    try {
      const response = await fetch('/api/auth/logout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: '{}',
      })
      if (!response.ok && response.status !== 401) throw Error()
      setLoggedOut(true)
      finishEditing()
      closeHistory()
      signedOut()
    } catch {
      setLogoutError('注销失败，请检查网络后重试。')
    } finally {
      setLoggingOut(false)
    }
  }

  return (
    <div className="workbench" data-sidebar="open" ref={workbench}>
      <ProductBar editingProducts={managingProducts} manuals={manuals} manual={manual} choose={switchManual} language={switchLanguage} manageProducts={user ? () => manageProducts(true) : undefined}>
        <div className="session-tools">
          {editing ? <button onClick={exitEditing} disabled={pendingExit}>{pendingExit ? '正在保存…' : '退出编辑'}</button> :
            user && chapter && <button className="primary" disabled={syncStatus === 'Connecting' || syncStatus === 'Offline'} onClick={() => { setExitError(''); setMode('edit') }}>编辑</button>}
          {chapter && (editing || syncStatus === 'Offline' || syncStatus === 'SaveError') &&
            <output aria-label="正文保存状态" data-state={syncStatus} data-saved={syncStatus === 'Saved'}>
              {syncStatus === 'Saved' ? '已存数据库' : syncStatus === 'Syncing' ? '同步中' : syncStatus === 'SaveError' ? '保存失败' : syncStatus === 'Connecting' ? '连接中' : '连接已断开'}
            </output>}
          {user && chapter && <button disabled={syncStatus === 'Connecting' || syncStatus === 'Offline'} onClick={() => setHistoryOpen(true)}>历史记录</button>}
          {user ? <Publication id={chapter ? id : ''} {...publication} /> : <span>发布状态未知</span>}
          <div ref={setRetrySlot} className="retry-slot" />
          <div className="peer-slot" ref={setPeerSlot} />
          {auth.state === 'unavailable' && <button onClick={recheckAuth}>重试连接</button>}
          {!user && <a href={loginUrl}>飞书登录</a>}
          <button className="icon-button" title={panelOpen ? '收起右栏' : '展开右栏'} aria-label={panelOpen ? '收起右栏' : '展开右栏'} aria-expanded={panelOpen} aria-controls="workbench-inspector" onClick={() => showPanel(!panelOpen)}><Icon name="sidebar" /></button>
        </div>
      </ProductBar>
      {user && managingProducts && <ProductManagement close={() => manageProducts(false)} refresh={refresh} siteDownloads={siteDownloads} openChapter={open} />}
      <aside className="workbench-rail" id="workbench-sidebar">
        {manual && <Tree key={manual.manual_id} items={items} manual={manual} current={id} editable={editing && Boolean(user)} refresh={refresh} open={(target, anchor) => open(target, '', anchor ? encodeURIComponent(anchor) : '')} pending={pending} sectionSlot={setSectionSlot} />}
        {user && <div className="rail-account">
          {user.avatarUrl ? <img className="user-avatar" src={user.avatarUrl} alt="" /> : <span className="user-avatar avatar-initial">{Array.from(user.name)[0]}</span>}
          <span>{user.name}</span>
          <details className="account-settings"><summary aria-label="设置" title="设置"><Icon name="settings" /></summary>
            <div className="account-menu"><button disabled={loggingOut} onClick={() => void logout()}>注销</button></div>
          </details>
        </div>}
      </aside>
      <div className="workbench-main">
        <div className="workbench-columns" data-panel={panelOpen}>
        <div className="editor-column">
        <div className="toolbar-row" hidden={!editing || !chapter}>
          <div id="workbench-toolbar" className="toolbar-slot" aria-label="正文格式工具" hidden={!toolbar} ref={setToolSlot} />
          <button className="icon-button" aria-label="切换格式工具栏" title="切换格式工具栏" aria-controls="workbench-toolbar" aria-expanded={toolbar} onClick={toggleToolbar}><Icon name="settings" /></button>
        </div>
        <div className="context-slot" hidden={!editing || !chapter} ref={setContextSlot} />
        <main className="workbench-scroll">
          {(error || logoutError) && <p role="alert">{error || logoutError}</p>}
          {!user && !chapter && <p role="status">{authMessage}</p>}
          {exitError && <p role="alert">{exitError}</p>}
          {chapter ? (
            <Chapter
              key={id}
              id={id}
              title={chapter.title}
              language={manual?.language}
              currentGeneration={chapter.generation}
              mode={mode}
              user={user}
              report={report}
              toolSlot={toolSlot}
              peerSlot={peerSlot}
              contextSlot={contextSlot}
              outlineSlot={outlineSlot}
              sectionSlot={sectionSlot}
              retrySlot={retrySlot}
              historyOpen={historyOpen}
              closeHistory={closeHistory}
              resourcePanelSlot={resourceSlot}
              manualId={manual?.manual_id}
              manualChapterIds={manualChapterIds}
              showResources={showResources}
              onDeleted={onDeleted}
              recheckAuth={recheckAuth}
              resolveTarget={resolveTarget}
              openTarget={(target) => {
                const next = target.slice(0, 36)
                if (chapters.has(next)) open(next, '', target.includes('#') ? target.slice(target.indexOf('#') + 1) : '')
              }}
            />
          ) : user && <p role="status">暂无可打开的章节。</p>}
        </main>
        </div>
        <aside id="workbench-inspector" className="inspector" aria-label="章节工具" hidden={!panelOpen}>
          {editing && <div className="inspector-tabs" role="group" aria-label="选择右栏面板">
            <button aria-pressed={panel === 'outline'} onClick={() => setPanel('outline')}>本页大纲</button>
            <button aria-pressed={panel === 'resources'} onClick={showResources}>资源替换</button>
          </div>}
          <div className="inspector-body" hidden={editing && panel !== 'outline'}><div ref={setOutlineSlot} />{!chapter && <><h2>本页大纲</h2><p>打开章节后可查看大纲。</p></>}</div>
          {editing && <div className="inspector-body" hidden={panel !== 'resources'}>
            <div ref={setResourceSlot} />
            {!chapter && <p>打开章节后可替换资源。</p>}
            {user && <BatchRecovery onUnauthorized={recheckAuth} />}
          </div>}
        </aside>
        </div>
      </div>
    </div>
  )
}

function clearLegacyDocumentStorage() {
  for (const key of Object.keys(localStorage)) {
    if (/^collab\.(generation|draft|deleted):/.test(key)) localStorage.removeItem(key)
  }
  void navigator.serviceWorker?.getRegistrations().then(registrations =>
    Promise.all(registrations.map(registration => registration.unregister())),
  ).catch(() => { /* The cleanup worker also unregisters itself. */ })
  void window.caches?.keys().then(keys =>
    Promise.all(keys.filter(key => key.startsWith('collab-shell:')).map(key => caches.delete(key))),
  ).catch(() => { /* Best-effort legacy cleanup. */ })
  void window.indexedDB?.databases?.().then(databases => {
    for (const { name } of databases) if (name?.startsWith('collab.body:')) indexedDB.deleteDatabase(name)
  }).catch(() => { /* A legacy tab may still have the database open. */ })
}

clearLegacyDocumentStorage()
createRoot(document.getElementById('root')!).render(<App />)
