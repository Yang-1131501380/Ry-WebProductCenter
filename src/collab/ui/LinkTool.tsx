import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { getMarkRange, type Editor, type EditorEvents } from '@tiptap/core'
import { spreadsheetLink } from '../spreadsheet-link'
import { Icon } from './icons'
import { attachmentPreviewUrl, isAttachmentLink, isPreviewAttachmentSource, replacementLinkText } from '../resources/attachment-links.ts'
import { uploadResource } from '../resources/browser-upload.ts'

type LinkSelection = { from: number; to: number; text: string; href: string; target?: string }

function matchesLinkSelection(editor: Editor, old: LinkSelection) {
  const { from, to } = old, { doc, schema } = editor.state
  if (from < 0 || to < from || to > doc.content.size || doc.textBetween(from, to) !== old.text) return false
  if (!old.href) return true
  const at = doc.resolve(from), link = schema.marks.link
  const mark = at.nodeAfter?.marks.find(m => m.type === link)
  if (mark?.attrs.href !== old.href || mark.attrs.chapterTarget !== old.target) return false
  const range = getMarkRange(at, link, mark.attrs)
  return Boolean(range && range.from === from && range.to === to)
}

function savedAttachment(link: LinkSelection | null, qiniuHost?: string) {
  return link?.href && !link.target && isAttachmentLink(link.href, qiniuHost) ? link : null
}

function uploadedLabel(old: string, input: string, filename: string) {
  const edited = input.trim()
  return input !== old && edited ? edited : replacementLinkText(old, filename)
}

function reportUploadError(error: unknown) {
  return error instanceof Error ? error.message : '文件上传失败，请重试。'
}

export function LinkTool({ editor, resolveTarget, chapterId, connected, qiniuHost }: { editor: Editor; resolveTarget?: (href: string) => string | null; chapterId?: string; connected: boolean; qiniuHost?: string }) {
  const popover = useRef<HTMLDivElement>(null)
  const [position, setPosition] = useState<{left: number; top: number} | null>(null)
  const filePicker = useRef<HTMLInputElement>(null)
  const upload = useRef<AbortController>(null)
  const [busy, setBusy] = useState(false)
  const close = () => { if (!upload.current) setPosition(null) }
  useEffect(() => () => upload.current?.abort(), [editor, chapterId])
  const host = editor.view.dom.closest('.workbench') || document.body
  const original = useRef<LinkSelection>(null)
  const [text, setText] = useState(''), [href, setHref] = useState(''), [error, setError] = useState('')
  function start() {
    if (upload.current) return
    const { selection, doc, schema } = editor.state
    const attrs = editor.getAttributes('link')
    const range = attrs.href && getMarkRange(selection.$from, schema.marks.link, attrs)
    const { from, to } = range || selection
    const value = doc.textBetween(from, to)
    if (from !== to && (doc.resolve(from).parent !== doc.resolve(to).parent || value.length !== to - from)) {
      setError('请选择同一段落内的纯文字。'); original.current = null
    } else {
      setError(''); original.current = { from, to, text: value, href: attrs.href || '', target: attrs.chapterTarget }
    }
    setText(value); setHref(attrs.href || '')
    const rect = editor.view.coordsAtPos(from)
    setPosition({ left: Math.max(8, Math.min(rect.left, window.innerWidth - 340)), top: rect.bottom + 8 })
  }
  useEffect(() => {
    const dom=editor.view.dom
    const clicked=(e:Event)=>{const pos=(e as CustomEvent<number>).detail; const range=getMarkRange(editor.state.doc.resolve(pos),editor.schema.marks.link); if(!range)return;editor.commands.setTextSelection(range);start()}
    dom.addEventListener('edit-workbench-link',clicked);return ()=>dom.removeEventListener('edit-workbench-link',clicked)
  },[editor])
  useEffect(() => {
    if (!position) return
    const dismiss = (e: PointerEvent) => { if (!popover.current?.contains(e.target as Node)) close() }
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); close(); editor.view.focus() } }
    const pane = editor.view.dom.closest('.workbench-scroll')
    const element = popover.current
    if (element && position.top + element.offsetHeight > window.innerHeight - 8) element.style.top = `${Math.max(8, position.top - element.offsetHeight - 34)}px`
    element?.querySelector('input')?.focus()
    document.addEventListener('pointerdown', dismiss)
    document.addEventListener('keydown', key)
    pane?.addEventListener('scroll', close)
    window.addEventListener('resize', close)
    return () => {
      document.removeEventListener('pointerdown', dismiss)
      document.removeEventListener('keydown', key)
      pane?.removeEventListener('scroll', close)
      window.removeEventListener('resize', close)
    }
  }, [position, editor])
  function apply(remove = false) {
    const old = original.current
    if (!old || !editor.isEditable || upload.current) return
    const url = href.trim(), label = text === old.text ? text : text.trim()
    if (!remove && (!label.trim() || !url || /[\u0000-\u0020\u007f\\]/u.test(url) || !/^(?:https?:\/\/[^/]|mailto:.|\/(?!\/)|#)/i.test(url))) {
      setError('请填写链接文字和有效地址（https://、mailto:、站内路径或锚点）。'); return
    }
    if (update(old, url, label, remove)) close()
  }
  function update(old: LinkSelection, url: string, label: string, remove = false) {
    const { from, to } = old, { doc, schema } = editor.state
    const link = schema.marks.link
    if (!editor.isEditable || !matchesLinkSelection(editor, old)) {
      setError('所选链接已变化，请重新选择。'); return false
    }
    return editor.chain().focus().command(({ tr }) => {
      tr.removeMark(from, to, link)
      if (!remove) {
        const mark = link.create({ href: url, chapterTarget: url === old.href ? old.target : resolveTarget?.(url) || null })
        if (label !== old.text) {
          const marks = (doc.resolve(from).nodeAfter?.marks || []).filter(m => m.type !== link)
          tr.replaceWith(from, to, schema.text(label, marks))
        }
        tr.addMark(from, from + label.length, mark)
      }
      tr.removeStoredMark(link)
      return true
    }).run()
  }
  async function replace(file?: File) {
    const old = original.current
    if (!file || !old || !chapterId || !editor.isEditable || upload.current) return
    if (!matchesLinkSelection(editor, old)) { setError('所选链接已变化，请重新选择。'); return }
    const controller = new AbortController()
    upload.current = controller
    const selection = { ...old }
    let replacedRemotely = false
    const mapRange = ({ transaction }: EditorEvents['transaction']) => {
      const start = transaction.mapping.mapResult(selection.from, 1), end = transaction.mapping.mapResult(selection.to, -1)
      if (start.deleted && end.deleted) replacedRemotely = true
      selection.from = start.pos
      selection.to = end.pos
    }
    editor.on('transaction', mapRange)
    setBusy(true)
    setError('')
    try {
      const { resourceId, filename } = await uploadResource(file, chapterId, 'attachment', controller.signal)
      if (controller.signal.aborted || editor.isDestroyed) return
      if (replacedRemotely) { setError('所选链接已变化，请重新选择。'); return }
      const label = uploadedLabel(old.text, text, filename)
      const nextHref = `/api/resources/${resourceId}`
      if (update(selection, nextHref, label)) setPosition(null)
    } catch (error) {
      if (!controller.signal.aborted) setError(reportUploadError(error))
    } finally {
      editor.off('transaction', mapRange)
      upload.current = null
      setBusy(false)
    }
  }
  const attachment = savedAttachment(original.current, qiniuHost)
  const preview = attachment && (isPreviewAttachmentSource(attachment.href, qiniuHost) ? attachmentPreviewUrl(attachment.href, attachment.text) : attachment.href)
  return <>
    <button type="button" className="icon-button named-tool" title="插入或编辑链接" aria-label="插入或编辑链接" onMouseDown={e => e.preventDefault()} onClick={start}><Icon name="link" /><span>链接</span></button>
    {position && createPortal(<div ref={popover} style={position} className="link-popover compact-dialog" role="dialog" aria-label="编辑链接">
      <form className="link-form" onSubmit={e => { e.preventDefault(); apply() }}>
        <div className="dialog-heading"><h2><Icon name="link" />编辑链接</h2><button type="button" className="icon-button" aria-label="关闭" onClick={() => close()}><Icon name="close" /></button></div>
        <label>链接文字<input disabled={busy} value={text} onChange={e => setText(e.target.value)} /></label>
        <label>链接地址<input disabled={busy} className="url-input" spellCheck={false} value={href} onChange={e => setHref(e.target.value)} /></label>
        {original.current?.href && <button type="button" className="open-link" title="打开已保存的目标" onClick={() => {
          const old = original.current!, target = old.target || resolveTarget?.(old.href)
          close()
          if (target) editor.view.dom.dispatchEvent(new CustomEvent('open-workbench-target', { detail: target }))
          else if (/^(?:https?:|mailto:|tel:|\/(?!\/))/i.test(old.href)) window.open(spreadsheetLink(old.href, old.text) || spreadsheetLink(old.href) || old.href, '_blank', 'noopener,noreferrer')
        }}><Icon name="external" />打开链接</button>}
        {attachment && <div className="form-actions">
          {preview && <a href={preview} target="_blank" rel="noopener noreferrer">在线预览</a>}
          <button type="button" disabled={busy || !connected || !chapterId} onClick={() => filePicker.current?.click()}>{busy ? '正在上传…' : '替换文件'}</button>
          <input ref={filePicker} type="file" hidden aria-label="选择替换文件" onChange={event => {
            const file = event.currentTarget.files?.[0]
            event.currentTarget.value = ''
            void replace(file)
          }} />
        </div>}
        {error && <p role="alert">{error}</p>}
        <div className="form-actions">{original.current?.href && <button type="button" className="danger remove-link" onClick={() => apply(true)}>取消链接</button>}
          <button type="button" onClick={() => close()}>取消</button><button type="submit" className="primary" disabled={busy || !original.current}>保存链接</button></div>
      </form>
    </div>, host)}
  </>
}
