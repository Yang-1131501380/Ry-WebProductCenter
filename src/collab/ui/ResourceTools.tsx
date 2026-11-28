import { uploadResource } from '../resources/browser-upload.ts'
import { createPortal } from 'react-dom'
import { Icon } from './icons'
import { AttachmentPreviewLink } from '../resources/AttachmentPreviewLink'
import { useEffect, useRef, useState } from 'react'
import type { Editor } from '@tiptap/core'
import type { HocuspocusProvider } from '@hocuspocus/provider'
import { NodeSelection } from '@tiptap/pm/state'
import {
  resourceNodeName, inlineResourceName, sameRef,
  type Ref,
  type Command,
  type BatchChapter,
  type BatchResult,
} from '../resources/model'

type Job = {
  target: Ref | null
  inline?: boolean
  file?: File
  kind: Ref['kind']
  id: string
  resourceId?: string
  batchId?: string
  scope?: BatchChapter[]
  batch?: boolean
  confirmed?: boolean
  results?: BatchResult[]
  conflict?: Ref | null
}
type Props = {
  panelSlot: HTMLDivElement | null
  manualId?: string
  manualChapterIds: string[]
  showPanel: () => void
  connected: boolean
  toolbarSlot: HTMLDivElement | null
  editor: Editor
  provider?: HocuspocusProvider
}
type Selected = { ref: Ref; pos: number; inline: boolean }

function useSelectedResource(editor: Editor) {
  const [selected, select] = useState<Selected | null>(null)
  const [anchor, setAnchor] = useState<{ left: number; top: number } | null>(null)
  useEffect(() => {
    const selection = () => {
      const s = editor.state.selection
      const target = s instanceof NodeSelection && [resourceNodeName, inlineResourceName].includes(s.node.type.name)
        ? { pos: s.from, inline: s.node.type.name === inlineResourceName, ref: { ...s.node.attrs, ...(s.node.type.name === inlineResourceName ? { kind: 'media' } : {}) } as Ref }
        : null
      select(target?.ref.resourceId ? target : null)
    }
    selection()
    editor.on('transaction', selection)
    return () => {
      editor.off('transaction', selection)
    }
  }, [editor])
  useEffect(() => {
    const measure = () => {
      const element = selected && editor.view.nodeDOM(selected.pos)
      const pane = editor.view.dom.closest('.workbench-scroll')?.getBoundingClientRect()
      const rect = element instanceof Element ? element.getBoundingClientRect() : null
      setAnchor(rect && pane && rect.bottom > pane.top && rect.top < pane.bottom ? {
        left: Math.max(pane.left + 8, Math.min(rect.left, pane.right - 280)),
        top: rect.top > pane.top + 42 ? rect.top - 38 : Math.min(rect.bottom + 4, pane.bottom - 38),
      } : null)
    }
    const pane = editor.view.dom.closest('.workbench-scroll')
    const resize = new ResizeObserver(measure)
    if (pane) resize.observe(pane)
    measure()
    window.addEventListener('scroll', measure, true)
    return () => { resize.disconnect(); window.removeEventListener('scroll', measure, true) }
  }, [editor, selected])
  function remove() {
    if (!selected || !editor.isEditable) return
    const { pos, ref, inline } = selected
    if (!confirm(`删除「${ref.filename}」在本页的这一处引用？其他引用不会受到影响。`)) return
    const s = editor.state.selection
    if (!(s instanceof NodeSelection) || s.from !== pos || !sameRef(ref, { ...s.node.attrs, kind: inline ? 'media' : s.node.attrs.kind } as Ref)) return
    editor.chain().focus().deleteSelection().run()
  }
  return { selected, anchor, remove }
}

function useResourceJob({ provider, connected, manualId, manualChapterIds, showPanel }: Props) {
  const room = useRef(provider?.configuration.name)
  room.current ??= provider?.configuration.name
  const savedKey = room.current ? 'collab.resource-batch.' + room.current : ''
  const [job, set] = useState<Job | null>(null),
    [busy, wait] = useState(false),
    [message, say] = useState('')
  useEffect(() => {
    if (!savedKey) return
    const cached = sessionStorage.getItem(savedKey)
    if (cached) set(JSON.parse(cached))
  }, [savedKey])
  useEffect(() => {
    if (savedKey && job?.confirmed && job.results) sessionStorage.setItem(savedKey, JSON.stringify({ ...job, file: undefined }))
  }, [job, savedKey])
  const flight = useRef<AbortController | null>(null)
  useEffect(() => () => { flight.current?.abort() }, [provider])
  useEffect(() => {
    if (connected) return
    flight.current?.abort()
    wait(false)
  }, [connected])
  function dismiss() {
    set(null)
    sessionStorage.removeItem(savedKey)
    say(job?.confirmed ? '已关闭批次，已保存的章节保持不变' : '')
  }
  useEffect(() => {
    if (!provider) return
    const result = ({ payload }: { payload: string }) => {
      if (!payload.startsWith('{')) return
      const r = JSON.parse(payload)
      if (r.type !== 'resource-result' || !job) return
      if (r.requestId === `${job.id}:review`) {
        if (r.status === 'review') set(j => j && !j.batchId ? { ...j, batchId: r.batchId, scope: r.scope } : j)
        else say(r.message)
        return
      }
      if (r.requestId !== job.id) return
      wait(false)
      if (r.status === 'batch-result') {
        set((j) => j && { ...j, results: r.results })
        say(
          r.results.every((c: BatchResult) => c.done)
            ? '批量替换已完成'
            : '部分章节未完成，可重试未完成章节。',
        )
      } else if (r.status === 'ok') {
        set(null)
        sessionStorage.removeItem(savedKey)
        say('资源已保存')
      } else if (r.status === 'conflict') {
        set((j) => j && { ...j, conflict: r.current })
        say('上传期间目标发生变化。')
      } else say(r.message)
    }
    const disconnect = () => {
      flight.current?.abort()
      wait(false)
      if (job) say('连接中断。重连后可重试同一操作。')
    }
    provider.on('stateless', result)
    provider.on('disconnect', disconnect)
    return () => {
      provider.off('stateless', result)
      provider.off('disconnect', disconnect)
    }
  }, [provider, job?.id, savedKey])
  function review(id: string, target: Ref) {
    if (!connected || !provider) return
    provider.sendStateless('batch:' + JSON.stringify({ action: 'review', requestId: `${id}:review`, target, manualId }))
  }
  function start(selection: Selected | null) {
    const target = selection?.ref || null
    if (job) { showPanel(); return }
    const id = crypto.randomUUID()
    set({ target, id, inline: selection?.inline, kind: target?.kind || 'attachment' })
    if (target) review(id, target)
    showPanel()
    say('')
  }
  const ids = new Set(manualChapterIds)
  const manualScope = job?.scope?.filter(chapter => ids.has(chapter.chapterId))
  const count = manualScope?.reduce((n, chapter) => n + chapter.refs.length, 0)
  // The server persists the review scope. Never confirm a wider batch than the UI promises.
  const canBatch = Boolean(manualId && count && manualScope?.length === job?.scope?.length)
  async function ensureUploaded(job: Job, provider: HocuspocusProvider, signal: AbortSignal) {
    if (job.resourceId) return job.resourceId
    if (!job.file) throw Error('请选择新文件')
    const { resourceId } = await uploadResource(job.file, provider.configuration.name.split(':')[0], job.kind, signal)
    if (!signal.aborted) set(j => j && { ...j, resourceId })
    return resourceId
  }
  function confirmBatch(provider: HocuspocusProvider, job: Job, batchId: string, resourceId: string) {
    const confirmed = { ...job, resourceId, confirmed: true, file: undefined }
    localStorage.setItem('collab.lastBatchId', batchId)
    sessionStorage.setItem(savedKey, JSON.stringify(confirmed))
    set(confirmed)
    provider.sendStateless('batch:' + JSON.stringify({ requestId: job.id, action: 'confirm', batchId, resourceId, kind: job.kind }))
  }
  async function apply(action: Command['action']) {
    if (!provider || !job || !connected) return
    const attempt = new AbortController()
    flight.current?.abort()
    flight.current = attempt
    wait(true)
    say('')
    try {
      const resourceId = await ensureUploaded(job, provider, attempt.signal)
      if (attempt.signal.aborted) return
      if (!provider.isSynced) throw Error('等待章节重连后重试。')
      if (job.batchId && job.batch) {
        if (!job.confirmed && !canBatch) throw Error('批次范围已变化，请重新选择替换方式。')
        confirmBatch(provider, job, job.batchId, resourceId)
        return
      }
      const cmd: Command = {
        requestId: job.id,
        resourceId,
        kind: job.kind,
        target: job.target,
        action,
        expected: job.conflict,
      }
      provider.sendStateless('resource:' + JSON.stringify(cmd))
    } catch (e) {
      if (attempt.signal.aborted) return
      wait(false)
      say(e instanceof Error ? e.message : '资源操作失败')
    }
  }
  function choose(file?: File) {
    if (!job || !file || busy || !connected || job.resourceId) return
    const kind = file.type.startsWith('image/') || (!file.type && /\.(?:avif|gif|jpe?g|png|svg|webp|bmp|ico)$/i.test(file.name)) ? 'media' : 'attachment'
    if (job.inline && kind !== 'media') {
      say('行内图片只能替换为图片。'); return
    }
    set({ ...job, file, kind }); say('')
  }
  return { job, set, busy, message, count, canBatch, start, review, dismiss, apply, choose }
}

type JobControls = ReturnType<typeof useResourceJob>
const resourceUrl = (id: string) => `/api/resources/${encodeURIComponent(id)}`

function Comparison({ job }: { job: Job }) {
  const [preview, setPreview] = useState('')
  useEffect(() => {
    if (!job.file) { setPreview(''); return }
    const url = URL.createObjectURL(job.file)
    setPreview(url)
    return () => URL.revokeObjectURL(url)
  }, [job.file, job.kind])
  return <div className="resource-comparison">
    {job.target && <div>
      <small>当前文件</small>
      {job.target.kind === 'media' && <img src={resourceUrl(job.target.resourceId)} alt="当前图片" />}
      <span>{job.target.filename}</span>
      <AttachmentPreviewLink attachment={job.target} />
    </div>}
    <div>
      <small>新文件</small>
      <NewFilePreview job={job} preview={preview} />
      <span>{job.file?.name || (job.resourceId ? '已上传的文件' : '尚未选择')}</span>
    </div>
  </div>
}

function NewFilePreview({ job, preview }: { job: Job; preview: string }) {
  if (job.kind === 'media') {
    const src = preview || (job.resourceId ? resourceUrl(job.resourceId) : '')
    return src ? <img src={src} alt="新图片" /> : null
  }
  if (preview) return <a href={preview} target="_blank" rel="noopener noreferrer">查看所选附件</a>
  return job.resourceId ? <AttachmentPreviewLink attachment={{ resourceId: job.resourceId, blockId: '', kind: job.kind, filename: '' }} /> : null
}

function Scope({ job, controls, connected }: { job: Job; controls: JobControls; connected: boolean }) {
  const { busy, count, canBatch, set, review } = controls
  return <fieldset disabled={busy || job.confirmed || job.conflict !== undefined}>
        <legend>替换范围</legend>
        <label><input type="radio" name="replace-scope" checked={!job.batch} onChange={() => set({ ...job, batch: false })} />仅这一处</label>
        <label><input type="radio" name="replace-scope" checked={!!job.batch} disabled={!canBatch} onChange={() => set({ ...job, batch: true })} />本手册全部引用{count === undefined ? '' : `（共 ${count} 处）`}</label>
        {!job.scope && <button disabled={!connected} onClick={() => job.target && review(job.id, job.target)}>读取引用数量</button>}
        {job.scope && !canBatch && !job.confirmed && <small>当前批次无法限定为本手册，可先仅替换这一处。</small>}
      </fieldset>
}

function Confirm({ job, controls, connected }: { job: Job; controls: JobControls; connected: boolean }) {
  const { busy, canBatch, apply } = controls
  const unavailable = !connected || busy
  const missingFile = !job.file && !job.resourceId
  const invalidScope = job.batch && !job.confirmed && !canBatch
  const done = job.results?.every(r => r.done)
  return <div className="resource-actions">
    <button className="primary" disabled={unavailable || missingFile || invalidScope || done} onClick={() => void apply(job.target ? 'replace' : 'insert')}>
      {busy ? '正在处理…' : job.confirmed ? '重试未完成章节' : job.conflict !== undefined ? '覆盖当前状态' : job.target ? '确认替换' : '确认上传'}
    </button>
    {job.conflict !== undefined && <button disabled={unavailable} onClick={() => void apply('insert')}>作为新块插入</button>}
  </div>
}

function JobStatus({ job, message, connected }: { job: Job; message: string; connected: boolean }) {
  return <>
      {job.conflict !== undefined && <p role="alert">{job.conflict ? `该位置现为：${job.conflict.filename}` : '该位置已被删除。覆盖将在章末恢复原标识。'}</p>}
      {job.results && <ul className="batch-results">{job.results.map(result => <li key={result.chapterId}>{job.scope?.find(entry => entry.chapterId === result.chapterId)?.title || result.chapterId}：{result.done ? '已完成' : result.reason}</li>)}</ul>}
      {job.batchId && job.confirmed && <small>批次：{job.batchId}</small>}
      {!connected && <p role="alert">连接已断开，重连后可继续。</p>}
    <output aria-live="polite">{message}</output>
  </>
}

function ResourcePanel({ controls, connected }: { controls: JobControls; connected: boolean }) {
  const { job, busy, dismiss, choose, message } = controls
  if (!job) return <p role="status">{message || '在正文选中图片或附件，再点击「替换」。'}</p>
  return <section className="resource-panel" aria-label="替换资源">
      <div className="dialog-heading"><h2>{job.target ? '替换资源' : '插入资源'}</h2><button onClick={dismiss} disabled={busy}>{job.confirmed ? '关闭结果' : '取消'}</button></div>
    <Comparison job={job} />
      {!job.resourceId && <label className="resource-drop" onDragOver={e => e.preventDefault()} onDrop={e => { e.preventDefault(); choose(e.dataTransfer.files[0]) }}>
        拖入一个文件，或点击选择
        <input aria-label="选择新文件" type="file" disabled={busy || !connected} onChange={e => choose(e.currentTarget.files?.[0])} />
      </label>}
      {job.file && job.file.size > 200_000_000 && <p role="status">文件超过 200 MB，仍可上传，请保持网络连接。</p>}
    {job.target && <Scope job={job} controls={controls} connected={connected} />}
    <Confirm job={job} controls={controls} connected={connected} />
    <JobStatus job={job} message={message} connected={connected} />
  </section>
}

export function ResourceTools(props: Props) {
  const { editor, connected, panelSlot, toolbarSlot } = props
  const { selected, anchor, remove } = useSelectedResource(editor)
  const controls = useResourceJob(props)
  const { job, start } = controls
  const host = editor.view.dom.closest('.workbench')
  return <>
    {toolbarSlot && createPortal(<button className="icon-button named-tool" disabled={!connected} title="上传媒体或附件" onClick={() => start(null)}><Icon name="attach" /><span>插入资源</span></button>, toolbarSlot)}
    {host && anchor && selected && createPortal(<div className="resource-float" style={anchor} role="group" aria-label="选中资源操作">
      <button disabled={!connected && !job} onClick={() => start(selected)}>替换</button>
      {selected.ref.kind === 'attachment' && <a href={`${resourceUrl(selected.ref.resourceId)}/preview`} target="_blank" rel="noopener noreferrer">在线预览</a>}
      <a href={resourceUrl(selected.ref.resourceId)} target="_blank" rel="noopener noreferrer" download={selected.ref.kind === 'attachment' ? selected.ref.filename : undefined}>{selected.ref.kind === 'media' ? '查看原图' : '下载'}</a>
      <button className="danger" onClick={remove}>删除</button>
    </div>, host)}
    {panelSlot && createPortal(<ResourcePanel controls={controls} connected={connected} />, panelSlot)}
  </>
}
