import React, { useEffect, useRef, useState } from 'react'
import { adminEnglish, adminText as uiText } from '../lib/locale'
import { removeLegacyBrowserDrafts } from '../lib/collaboration'
import { ApiError, acquireEditorLease, releaseEditorLease, renewEditorLease, setEditorTarget, loadBootstrap, loadResource, loadAssets, renderPage, saveFormal, rebuildFormal, uploadManualAsset, type Bootstrap, type Selection, type ChapterEdit, type ChapterNode, type Operation, type RenderResult } from '../lib/editor'
import AdminDialog from './AdminDialog'
import ProductNavigation from './ProductNavigation'
import ChapterRichEditor from './ChapterRichEditor'
import ChapterNavigationEditor from './ChapterNavigationEditor'
import WorkbenchCanvas from './WorkbenchCanvas'
import { uploadFilename } from './editor/attachments'

type Status = 'saved' | 'unsaved' | 'saving' | 'build-failed' | 'failed'
export default function Workbench() {
  const [bootstrap, setBootstrap] = useState<Bootstrap | null>(null)
  const [selection, setSelection] = useState<Selection | null>(null)
  const [chapter, setChapter] = useState<ChapterEdit | null>(null)
  const [render, setRender] = useState<RenderResult | null>(null)
  const [assets, setAssets] = useState<Record<string, any>[]>([])
  const [status, setStatus] = useState<Status>('saved')
  const [busy, setBusy] = useState(false)
  const [leaseHeld, setLeaseHeld] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [query, setQuery] = useState('')
  const [language, setLanguage] = useState(adminEnglish() ? 'en' : 'zh-CN')
  const [toolsOpen, setToolsOpen] = useState(false)
  const [focusMode, setFocusMode] = useState(false)
  const [navigationHidden, setNavigationHidden] = useState(false)
  const [showCreate, setShowCreate] = useState(false)
  const [createForm, setCreateForm] = useState({ title: '', slug: '' })
  const current = useRef({ target: '', revision: '', manualRevision: '', operations: [] as Operation[], uploads: [] as Record<string, any>[], structural: false, valid: true, held: false, busy: false, epoch: 0 })
  const saveRef = useRef<() => Promise<void>>(async () => {})

  useEffect(() => {
    try { removeLegacyBrowserDrafts() } catch { setNotice('当前浏览器无法清除旧草稿恢复项；新编辑不会写入持久化草稿。') }
    void initialise()
    const timer = setInterval(() => {
      const state = current.current
      if (state.held && state.target) void renewEditorLease(state.target).catch(failure => { state.held = false; setLeaseHeld(false); setError(messageOf(failure)) })
    }, 30000)
    const beforeUnload = (event: BeforeUnloadEvent) => { if (current.current.operations.length || current.current.uploads.length || current.current.busy) { event.preventDefault(); event.returnValue = '' } }
    const keydown = (event: KeyboardEvent) => { if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 's') { event.preventDefault(); void saveRef.current() } }
    const pagehide = () => { if (current.current.target) void releaseEditorLease(current.current.target, { keepalive: true }).catch(() => {}) }
    window.addEventListener('beforeunload', beforeUnload)
    window.addEventListener('keydown', keydown)
    window.addEventListener('pagehide', pagehide)
    return () => { clearInterval(timer); window.removeEventListener('beforeunload', beforeUnload); window.removeEventListener('keydown', keydown); window.removeEventListener('pagehide', pagehide); pagehide() }
  }, [])

  async function initialise() {
    setBusy(true)
    try {
      const data = await loadBootstrap()
      setBootstrap(data)
      if (data.buildStatus === 'failed') setStatus('build-failed')
      const manual = data.manuals.find(item => (item.locale ?? 'zh-CN') === (adminEnglish() ? 'en' : 'zh-CN'))
      const page = data.pages.find(item => item.manualId === manual?.id && item.chapterId === 'index')
      if (page?.manualId && page.chapterId) await openSelection({ kind: 'chapter', manualId: page.manualId, chapterId: page.chapterId, pageId: page.id })
    } catch (failure) { setError(messageOf(failure)) }
    finally { setBusy(false) }
  }

  function discardBeforeNavigation() {
    const state = current.current
    if (state.busy) return false
    if ((state.operations.length || state.uploads.length) && !window.confirm(uiText('有未保存修改。离开会丢弃这些临时修改，继续？', 'Unsaved changes will be discarded. Continue?'))) return false
    state.operations = []; state.uploads = []; state.structural = false; state.valid = true
    return true
  }

  async function openSelection(next: Selection) {
    if (next.kind !== 'chapter') return
    const state = current.current, epoch = ++state.epoch
    setBusy(true); setError('')
    try {
      if (state.target) await releaseEditorLease(state.target).catch(() => {})
      state.held = false; setLeaseHeld(false)
      state.target = `chapter:${next.manualId}/${next.chapterId}`
      setEditorTarget(state.target)
      try { await acquireEditorLease(state.target); state.held = true; setLeaseHeld(true) }
      catch (failure) { setError(messageOf(failure)) }
      const [resource, rendered, loadedAssets] = await Promise.all([loadResource<any>(state.target), renderPage({ pageId: next.pageId }), loadAssets()])
      if (state.epoch !== epoch) return
      state.revision = resource.baseRevision; state.manualRevision = resource.manualRevision
      state.operations = []; state.uploads = []; state.structural = false; state.valid = true
      setSelection(next)
      setChapter({ manualId: next.manualId, chapterId: next.chapterId, title: resource.chapter.title, hidden: resource.chapter.hidden, navigationTitle: resource.chapter.navigationTitle ?? '', navigationGroup: resource.chapter.navigationGroup ?? '', navigationLabels: resource.chapter.navigationLabels ?? {}, markdown: resource.markdown ?? '', composed: !!resource.chapter.fragments, fragments: resource.fragments ?? [] })
      setRender(rendered); setAssets(loadedAssets)
      setStatus(previous => previous === 'build-failed' ? previous : 'saved')
    } catch (failure) { setError(messageOf(failure)) }
    finally { setBusy(false) }
  }

  function select(next: Selection) { if (discardBeforeNavigation()) void openSelection(next) }
  function changeChapter(patch: Partial<ChapterEdit>) {
    if (!chapter || !current.current.held || current.current.busy) return
    const next = { ...chapter, ...patch }
    setChapter(next)
    if (patch.markdown !== undefined) current.current.operations.push({ type: 'chapter.update', manualId: chapter.manualId, chapterId: chapter.chapterId, markdown: patch.markdown })
    const metadata = Object.fromEntries(Object.entries(patch).filter(([key]) => ['title', 'hidden', 'navigationTitle', 'navigationGroup', 'navigationLabels'].includes(key)))
    if (Object.keys(metadata).length) current.current.operations.push({ type: 'chapter.meta', manualId: chapter.manualId, chapterId: chapter.chapterId, ...metadata })
    setStatus('unsaved')
  }

  async function save() {
    const state = current.current
    if (state.busy || !state.held || !chapter || !selection) return
    if (!state.valid) { setError('请等待资源准备完成或修正编辑错误后保存。'); return }
    if (!state.operations.length && !state.uploads.length) { setNotice('没有未保存修改。'); return }
    state.busy = true; setBusy(true); setStatus('saving'); setError('')
    let target = state.target
    try {
      if (state.structural) {
        await releaseEditorLease(target)
        state.held = false; setLeaseHeld(false)
        target = `manual:${chapter.manualId}`
        setEditorTarget(target)
        await acquireEditorLease(target)
      }
      // 重复的输入事件在请求边界压缩，结构操作的相对顺序保持不变。
      const operations = [...state.uploads.map((asset): Operation => ({ type: 'asset.register', asset })), ...compactOperations(state.operations)]
      const result = await saveFormal(`manual:${chapter.manualId}`, state.structural ? state.manualRevision : state.revision, operations)
      state.operations = []; state.uploads = []; state.structural = false
      const data = await loadBootstrap(); setBootstrap(data)
      const page = data.pages.find(item => item.manualId === chapter.manualId && item.chapterId === chapter.chapterId) ?? data.pages.find(item => item.manualId === chapter.manualId && item.chapterId === 'index')
      setStatus(result.build === 'ready' ? 'saved' : 'build-failed')
      setNotice(result.build === 'ready' ? '正式文件与静态页面均已保存。' : '正式文件已保存，但构建失败；修改不会重复提交，请只重试构建。')
      if (result.message) setError(result.message)
      await releaseEditorLease(target).catch(() => {})
      state.target = ''; state.busy = false
      if (page?.manualId && page.chapterId) await openSelection({ kind: 'chapter', manualId: page.manualId, chapterId: page.chapterId, pageId: page.id })
    } catch (failure) {
      setStatus('failed'); setError(messageOf(failure))
      if (failure instanceof ApiError && ['LEASE_LOST', 'UNAUTHENTICATED'].includes(failure.code)) { state.held = false; setLeaseHeld(false) }
    } finally {
      if (target !== state.target) {
        await releaseEditorLease(target).catch(() => {})
        setEditorTarget(state.target)
      }
      state.busy = false; setBusy(false)
    }
  }
  saveRef.current = save

  async function rebuild() {
    if (current.current.busy) return
    current.current.busy = true; setBusy(true); setError('')
    try {
      const result = await rebuildFormal()
      if (result.build === 'ready') { setStatus(current.current.operations.length ? 'unsaved' : 'saved'); setNotice('当前正式版本已重新构建；未重新写入文件。') }
      else { setStatus('build-failed'); setError(result.message ?? '构建失败。') }
    } catch (failure) { setError(messageOf(failure)) }
    finally { current.current.busy = false; setBusy(false) }
  }

  function chapterCommand(kind: string) {
    if (!chapter || !bootstrap || busy || !leaseHeld) return
    if (current.current.uploads.length) { setError('请先点击保存，写入本页新增资源后再调整章节结构。'); return }
    const manual = bootstrap.manuals.find(item => item.id === chapter.manualId)
    const found = findNode(manual?.chapters ?? [], chapter.chapterId)
    if (!manual || !found) return
    let operation: Operation | undefined
    if (['add-sibling', 'add-child', 'duplicate'].includes(kind)) {
      const title = window.prompt('新章节名称', kind === 'duplicate' ? `${chapter.title} 副本` : '')
      if (!title?.trim()) return
      const slug = window.prompt('固定英文或拼音地址（以后改标题不改此地址）', '')?.trim()
      if (!slug || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) || /^chapter-[a-f0-9]{10}$/.test(slug)) { setError('请提供稳定的英文或拼音 slug。'); return }
      operation = kind === 'duplicate' ? { type: 'chapter.duplicate', manualId: manual.id, chapterId: chapter.chapterId, newChapterId: slug, title } : { type: 'chapter.create', manualId: manual.id, chapterId: slug, title, parentId: kind === 'add-child' ? chapter.chapterId : found.parent?.id ?? null }
    } else if (kind === 'delete') {
      if (!window.confirm(`将删除章节「${chapter.title}」。点击保存后才生效，继续？`)) return
      operation = { type: 'chapter.delete', manualId: manual.id, chapterId: chapter.chapterId }
    } else if (['up', 'down'].includes(kind)) {
      const siblings = found.parent?.children ?? manual.chapters
      const index = siblings.findIndex(item => item.id === chapter.chapterId) + (kind === 'up' ? -1 : 1)
      operation = { type: 'chapter.move', manualId: manual.id, chapterId: chapter.chapterId, parentId: found.parent?.id ?? null, index }
    }
    if (operation) { current.current.operations.push(operation); current.current.structural = true; setStatus('unsaved'); setNotice('章节结构变更已在本页暂存；点击保存才写入正式目录，离开将丢弃。') }
  }

  async function uploadChapterAsset(file: File, kind: 'image' | 'attachment') {
    if (!chapter || !current.current.held) throw new Error('请先取得章节编辑权。')
    if (current.current.structural) throw new Error('请先点击保存，写入章节结构变更后再添加资源。')
    const manual = bootstrap?.manuals.find(item => item.id === chapter.manualId)
    const target = current.current.target
    const result = await uploadManualAsset(chapter.manualId, uploadFilename(file, manual?.sourceDirectory ?? ''), kind)
    if (current.current.target !== target || !current.current.held) throw new Error('编辑范围已变化，未插入资源。')
    current.current.uploads.push(result.asset)
    setAssets(previous => [...previous, result.asset]); setStatus('unsaved')
    return result
  }

  async function saveNewManual(event: React.FormEvent) {
    event.preventDefault()
    if (!discardBeforeNavigation() || busy) return
    if (!createForm.title.trim() || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(createForm.slug)) { setError('请填写名称和固定英文标识。'); return }
    current.current.busy = true; setBusy(true)
    const oldTarget = current.current.target
    try {
      if (oldTarget) await releaseEditorLease(oldTarget)
      current.current.held = false; setLeaseHeld(false)
      setEditorTarget('site'); await acquireEditorLease('site')
      const baseline = await loadBootstrap()
      const result = await saveFormal('site', baseline.revision, [{ type: 'manual.create', manualId: language === 'en' ? `${createForm.slug}-en` : createForm.slug, title: createForm.title.trim(), locale: language === 'en' ? 'en' : 'zh-CN' }])
      setStatus(result.build === 'ready' ? 'saved' : 'build-failed'); setShowCreate(false)
      setBootstrap(await loadBootstrap()); setNotice('新手册正式文件已保存。')
    } catch (failure) { setError(messageOf(failure)) }
    finally { await releaseEditorLease('site').catch(() => {}); setEditorTarget(oldTarget); current.current.busy = false; setBusy(false); if (selection) await openSelection(selection) }
  }

  if (!bootstrap) return <main className="wb-loading"><p role="status">{error || '正在载入工作台…'}</p><button onClick={() => void initialise()}>重新载入</button></main>
  const manual = chapter ? bootstrap.manuals.find(item => item.id === chapter.manualId) : null
  const readOnly = busy || !leaseHeld
  const previewPath = bootstrap.pages.find(page => page.id === selection?.pageId)?.previewPath ?? '/'
  const labels: Record<Status, string> = { saved: '已保存', unsaved: '未保存', saving: '保存及构建中…', 'build-failed': '文件已保存，页面未就绪', failed: '保存失败（修改仍在本页）' }
  return <div className={`wb wb-content-mode${focusMode ? ' is-focus-mode' : ''}`}>
    {bootstrap.themeCss ? <style>{bootstrap.themeCss}</style> : null}
    <header className="wb-top">
      <button type="button" className="wb-icon-button wb-navigation-toggle" aria-label="资料目录" aria-expanded={!navigationHidden} onClick={() => setNavigationHidden(value => !value)}><WorkbenchIcon name="sidebar" /></button>
      <div className="wb-location"><em>{chapter?.title ?? '资料工作台'}</em></div>
      <div className="wb-navigation-tools">
        <form className="wb-header-search" role="search" onSubmit={event => { event.preventDefault(); setNavigationHidden(false) }}><input className="wb-search" aria-label="搜索手册或章节" placeholder="搜索手册或章节" value={query} onChange={event => setQuery(event.target.value)} /><button className="wb-search-submit" type="submit">搜索</button></form>
        <button type="button" className="wb-new-manual" disabled={busy} onClick={() => { if (discardBeforeNavigation()) setShowCreate(true) }}>＋ 新增手册</button>
      </div>
      <div className="wb-workflow"><div className="wb-workflow-controls">
        <div className="wb-save-state" role="status" data-status={status}><i aria-hidden="true" />{labels[status]}</div>
        <div className="wb-actions"><div className="wb-view-switch"><span className="wb-editing-label">编辑</span><a className="wb-page-preview-button" href={bootstrap.previewOrigin + previewPath} target="_blank" rel="noopener noreferrer">页面预览<WorkbenchIcon name="external" /></a></div>
          <button type="button" className="primary wb-save-button" disabled={readOnly} onClick={() => void save()}>保存</button>
          {status === 'build-failed' ? <button type="button" disabled={busy} onClick={() => void rebuild()}>重试构建</button> : null}
          <button type="button" className="wb-icon-button" aria-label="专注" aria-pressed={focusMode} onClick={() => setFocusMode(value => !value)}><WorkbenchIcon name="focus" /></button><button type="button" className="wb-icon-button wb-tools-button" aria-label="工作台信息" onClick={() => setToolsOpen(true)}><WorkbenchIcon name="settings" /></button>
        </div>
      </div><div className="wb-publish-hint"><span>点击保存或按 Ctrl/Cmd+S 才写入正式文件，并自动构建；未保存内容仅留在本页内存。</span></div></div>
    </header>
    <div className="wb-notices">{notice ? <p role="status">{notice}</p> : null}{error ? <p className="wb-error" role="alert">{error}</p> : null}
      {status === 'build-failed' ? <p className="wb-error" role="alert">正式文件已保存；新页面尚未就绪，上次完整产物仍保留。重试只构建当前正式版本。</p> : null}
    </div>
    <AdminDialog title="工作台信息" open={toolsOpen} onClose={() => setToolsOpen(false)}><p>LAN 身份与写入权限、同源校验和章节占用均在保存边界验证。保存不会创建 Git 提交。</p>
      <button disabled={busy} onClick={() => { if (discardBeforeNavigation()) { setToolsOpen(false); if (selection) void openSelection(selection) } }}>重新载入（丢弃临时修改）</button>
      <button disabled={busy} onClick={() => { if (discardBeforeNavigation()) setShowCreate(true) }}>新增手册</button>
      <button disabled={busy} onClick={() => { if (discardBeforeNavigation()) location.assign(`/admin?lang=${adminEnglish() ? 'zh-CN' : 'en'}`) }}>切换界面语言</button>
    </AdminDialog>
    <AdminDialog title="保存新手册" open={showCreate} onClose={() => setShowCreate(false)}><form onSubmit={event => void saveNewManual(event)}><input aria-label="新手册名称" value={createForm.title} onChange={event => setCreateForm({ ...createForm, title: event.target.value })} /><input aria-label="新手册标识" value={createForm.slug} onChange={event => setCreateForm({ ...createForm, slug: event.target.value })} /><button disabled={busy} type="submit">保存新手册</button></form></AdminDialog>
    <div className={`wb-body wb-content-body${navigationHidden || focusMode ? ' is-navigation-hidden' : ''}`}>
      <nav id="workbench-navigation" className="wb-pages" hidden={navigationHidden || focusMode}><div className="wb-content-language">{['zh-CN', 'en'].map(locale => <button key={locale} aria-pressed={language === locale} disabled={busy} onClick={() => { if (discardBeforeNavigation()) { setLanguage(locale); const page = bootstrap.pages.find(page => page.manualId === bootstrap.manuals.find(manual => (manual.locale ?? 'zh-CN') === locale)?.id && page.chapterId === 'index'); if (page?.manualId && page.chapterId) void openSelection({ kind: 'chapter', pageId: page.id, manualId: page.manualId, chapterId: page.chapterId }) } }}>{locale === 'en' ? 'English' : '中文'}</button>)}</div><ProductNavigation bootstrap={{ ...bootstrap, manuals: bootstrap.manuals.filter(item => (item.locale ?? 'zh-CN') === language) }} language={language} query={query} selection={selection} onSelect={select} /></nav>
      <main className="wb-main wb-content-main" aria-busy={busy}>
        {chapter && render ? <ChapterEditingSurface key={`${chapter.manualId}/${chapter.chapterId}`} chapter={chapter} hasToc={!!render.page.hasToc} headings={render.page.headings ?? []} treeEditable={manual?.kind !== 'topic'} groupingEditable={manual?.kind === 'product'} onCommand={chapterCommand} assets={assets} manualSourceDirectory={manual?.sourceDirectory ?? ''} readOnly={readOnly || chapter.composed} onChange={changeChapter} onUpload={uploadChapterAsset} onValidityChange={valid => { current.current.valid = valid }} /> : render ? <WorkbenchCanvas pageId={selection?.pageId ?? ''} html={render.html} documentHtml={render.documentHtml} css={render.css} preview selection={selection} onSelect={select} onNavigate={() => {}} onSave={() => void save()} /> : <p>请选择手册章节。</p>}
      </main>
    </div>
  </div>
}
function compactOperations(operations: Operation[]) {
  const result: Operation[] = []
  for (const operation of operations) {
    if (operation.type === 'chapter.update' || operation.type === 'chapter.meta') {
      const old = result.find(item => (item.type === 'chapter.update' || item.type === 'chapter.meta') && item.type === operation.type && item.chapterId === operation.chapterId)
      if (old) { Object.assign(old, operation); continue }
    }
    result.push({ ...operation })
  }
  return result
}
function findNode(nodes: ChapterNode[], id: string, parent: ChapterNode | null = null): { node: ChapterNode; parent: ChapterNode | null } | null {
  for (const node of nodes) { if (node.id === id) return { node, parent }; const found = findNode(node.children, id, node); if (found) return found }
  return null
}
function messageOf(failure: unknown) { return failure instanceof Error ? failure.message : '操作失败，请查看服务日志。' }
function ChapterEditingSurface({ chapter, hasToc, headings, treeEditable, groupingEditable, onCommand, assets, manualSourceDirectory, readOnly, onChange, onUpload, onValidityChange }: { chapter: ChapterEdit; hasToc:boolean; treeEditable: boolean; groupingEditable: boolean; headings: NonNullable<RenderResult['page']['headings']>; onCommand: (command: string) => void; assets: Record<string, any>[]; manualSourceDirectory: string; readOnly: boolean; onValidityChange: (valid: boolean) => void; onChange: (patch: Partial<ChapterEdit>) => void; onUpload: (file: File, kind: 'image' | 'attachment') => Promise<{ source: string; chapterPath?: string; name: string; asset: Record<string, any> }> }) {
  const [settingsOpen, setSettingsOpen] = useState(false)
  return <section className={`wb-chapter-surface${hasToc ? ' has-toc' : ''}`}>
    <header className="wb-chapter-heading"><button type="button" className="wb-chapter-settings-button" aria-haspopup="dialog" aria-expanded={settingsOpen} onClick={() => setSettingsOpen(true)}><WorkbenchIcon name="settings" />{uiText("章节设置", "Chapter settings")}</button></header>
    <AdminDialog title={uiText("章节设置", "Chapter settings")} className="wb-drawer wb-chapter-drawer" open={settingsOpen} onClose={() => setSettingsOpen(false)}>
      <p className="wb-drawer-description">{uiText("调整目录展示与章节结构，不改变正文标题锚点。修改在点击保存后才写入正式文件。", "Adjust navigation and chapter structure without changing content anchors. Changes are written only when you click Save.")}</p>
      {readOnly ? <p className="wb-note">{uiText("当前为只读状态，可以查看设置，但无法修改。", "Read-only: you can review settings but cannot change them.")}</p> : null}
      <label className="wb-chapter-title-field">{uiText("章节标题", "Chapter title")}<input value={chapter.title} disabled={readOnly} onChange={event => onChange({ title: event.target.value.replace(/[\r\n]+/g, ' ') })} /></label>
      <ChapterNavigationEditor groupingEditable={groupingEditable} treeEditable={treeEditable} chapter={chapter} headings={headings} readOnly={readOnly} onChange={onChange} onCommand={onCommand} />
    </AdminDialog>
    {chapter.composed ? <div className="wb-note">{uiText("该章节由多个片段组合，暂不能整体覆盖，请在对应源章节编辑。", "This chapter combines multiple fragments. Edit the corresponding source chapter.")}</div> : <>
      <ChapterRichEditor key={`${chapter.manualId}:${chapter.chapterId}`} markdown={chapter.markdown} readOnly={readOnly} onValidityChange={onValidityChange} assets={assets} manualSourceDirectory={manualSourceDirectory} onChange={markdown => onChange({ markdown })} onUpload={onUpload} />
      <p className="wb-hint">{uiText("正文只在点击保存或按 Ctrl/Cmd+S 时写入正式文件；离开前请保存或明确丢弃。", "Content is written only when you click Save or press Ctrl/Cmd+S. Save or explicitly discard before leaving.")}</p>
    </>}
  </section>
}



function WorkbenchIcon({ name }: { name: 'sidebar' | 'focus' | 'settings' | 'external' }) {
  const paths = { external: 'M14 4h6v6 M20 4 10 14 M4 8v12h12v-6', sidebar: 'M4 4h16v16H4z M9 4v16 M6 8h0 M6 12h0', focus: 'M9 4H4v5 M15 4h5v5 M20 15v5h-5 M9 20H4v-5', settings: 'M4 6h16 M4 12h16 M4 18h16 M8 4v4 M16 10v4 M10 16v4' }
  return <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={paths[name]} /></svg>
}
