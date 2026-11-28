import { adminText as uiText } from '../lib/locale'
import { EditorContent, useEditor } from '@tiptap/react'
import { closeHistory } from '@tiptap/pm/history'
import { NodeSelection, TextSelection } from '@tiptap/pm/state'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { createManualExtensions } from './editor/extensions'
import { EditorInteractions, type EditorInteractionsHandle } from './editor/EditorInteractions'
import { captureRange, resolveRange, forgetRange } from './editor/transactions'
import { useAssetUploads } from './editor/asset-uploads'
import { attachmentAsset, attachmentAttributes, hydrateAttachments } from './editor/attachments'
import { columnResizingPluginKey, TableMap, CellSelection } from '@tiptap/pm/tables'
import { fromEditorDocument, toEditorDocument } from '../../editor/markdown.mjs'

type Alignment = 'left' | 'center' | 'right'
type FloatingKind = 'image' | 'table'
type FloatingTools = { kind: FloatingKind; left: number; top: number; width: number; height: number; automatic: boolean } | null
type CropState = { url: string; name: string; width: number; height: number }


type Props = {
  markdown: string
  readOnly: boolean
  assets?: Record<string, any>[]
  manualSourceDirectory?: string
  onValidityChange?: (valid: boolean) => void
  onChange: (markdown: string) => void
  onUpload: (file: File, kind: 'image' | 'attachment') => Promise<{ source: string; chapterPath?: string; name: string; asset: Record<string, any> }>
}

export default function ChapterRichEditor({ markdown, readOnly, assets = [], manualSourceDirectory = '', onChange, onUpload, onValidityChange }: Props) {
  const [initial] = useState<Record<string, any> | null>(() => {
    try { return hydrateAssets(toEditorDocument(markdown), assets, manualSourceDirectory) } catch { return null }
  })
  const [mode, setMode] = useState<'rich' | 'source'>(initial ? 'rich' : 'source')
  const [error, setError] = useState('')
  const [floating, setFloating] = useState<FloatingTools>(null)
  const [imageHandle, setImageHandle] = useState<{ left: number; top: number } | null>(null)
  const [crop, setCrop] = useState<CropState | null>(null)
  const emitted = useRef(markdown)
  const interactions = useRef<EditorInteractionsHandle | null>(null)
  const [overlay, setOverlay] = useState(false)
  const writable = useRef(false)
  const generation = useRef(0)
  const pendingUpload = useRef(false)
  const stopImageResize = useRef<(() => void) | null>(null)
  useEffect(() => () => { generation.current++; stopImageResize.current?.() }, [])
  const extensions = useMemo(() => createManualExtensions(message => setError(message)), [])
  const editor = useEditor({
    immediatelyRender: false,
    editable: !readOnly,
    extensions,
    content: initial ?? '<p></p>',
    onUpdate: ({ editor: current, transaction }) => {
      if (!transaction.docChanged || !writable.current) return
      try {
        const next = fromEditorDocument(current.getJSON())
        emitted.current = next
        setError('')
        onValidityChange?.(!pendingUpload.current)
        onChange(next)
      } catch (failure) {
        onValidityChange?.(false)
        setError(failure instanceof Error ? failure.message : uiText("当前内容暂不能转换回 Markdown，请切换到源码模式。", "This content cannot be converted to Markdown. Please use source mode."))
      }
    }
  })

  const { imageInput, fileInput, uploading, dropHint, pickUpload, upload, uploadMany, captureTarget, cancelUploadTarget } = useAssetUploads({ editor, enabled: !readOnly && mode === 'rich', assets, manualSourceDirectory, pending: pendingUpload, onUpload, onValidityChange, onError: setError })

  writable.current = !readOnly && mode === 'rich'

  useEffect(() => {
    if (!editor) return
    const historyKey = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.isComposing || event.altKey || !(event.ctrlKey || event.metaKey) || !editor.isEditable || !writable.current) return
      const key = event.key.toLowerCase()
      if (key !== 'z' && key !== 'y') return
      const target = event.target as Element | null
      // Inputs keep native text undo. ProseMirror handles its own focused keys;
      // this covers focus lost when a floating toolbar is redrawn or dismissed.
      if (target?.closest('input,textarea,select,[contenteditable="true"]')) return
      event.preventDefault()
      if (key === 'y' || event.shiftKey) editor.chain().focus().redo().run()
      else editor.chain().focus().undo().run()
    }
    window.addEventListener('keydown', historyKey)
    return () => window.removeEventListener('keydown', historyKey)
  }, [editor])

  const positionTools = useCallback(() => {
    if (!editor || !editor.isEditable || mode !== 'rich' || overlay || (editor.state.selection instanceof TextSelection && !editor.state.selection.empty)) { setFloating(null); setImageHandle(null); return }
    const selection = editor.state.selection
    let kind: FloatingKind | null = null
    let anchor: Element | null = null
    if (selection instanceof NodeSelection && selection.node.type.name === 'image') {
      kind = 'image'
      const node = editor.view.nodeDOM(selection.from) as HTMLElement | null
      anchor = node?.matches('img') ? node : node?.querySelector('img') ?? null
    } else if (editor.isActive('table')) {
      kind = 'table'
      const node = editor.view.domAtPos(selection.from).node
      anchor = (node instanceof Element ? node : node.parentElement)?.closest('table') ?? null
    }
    if (!kind || !anchor) { setFloating(null); setImageHandle(null); return }
    const rect = anchor.getBoundingClientRect()
    const width = 680
    const left = Math.max(12, Math.min(window.innerWidth - width - 12, rect.left + rect.width / 2 - width / 2))
    const top = rect.top > 92 ? rect.top - 58 : rect.bottom + 8
    const column = kind === 'table' ? activeColumn(editor) : null
    const cell = column ? editor.view.nodeDOM(column.start + column.map.map[column.index]) as HTMLElement | null : null
    setFloating({ kind, left, top, width: Math.round(cell?.getBoundingClientRect().width ?? rect.width), height: Math.round(rect.height), automatic: kind === 'table' ? !column?.width : !(selection instanceof NodeSelection && selection.node.attrs.width) })
    setImageHandle(kind === 'image' ? { left: Math.max(8, Math.min(window.innerWidth - 22, rect.right - 8)), top: Math.max(8, Math.min(window.innerHeight - 22, rect.bottom - 8)) } : null)
  }, [editor, mode, overlay])

  useEffect(() => {
    if (!editor) return
    const update = () => requestAnimationFrame(positionTools)
    editor.on('selectionUpdate', update)
    editor.on('transaction', update)
    document.addEventListener('scroll', update, true)
    editor.view.dom.addEventListener('load', update, true)
    window.addEventListener('resize', update)
    update()
    return () => {
      editor.off('selectionUpdate', update)
      editor.off('transaction', update)
      document.removeEventListener('scroll', update, true)
      editor.view.dom.removeEventListener('load', update, true)
      window.removeEventListener('resize', update)
    }
  }, [editor, positionTools])

  useEffect(() => {
    if (editor) editor.setEditable(!readOnly && mode === 'rich', false)
    if (readOnly || mode !== 'rich') {
      stopImageResize.current?.()
      generation.current++; setCrop(null); setFloating(null); setImageHandle(null)
      if (editor && columnResizingPluginKey.getState(editor.state)) editor.view.dispatch(editor.state.tr.setMeta(columnResizingPluginKey, { setHandle: -1 }))
    }
  }, [editor, readOnly, mode])
  useEffect(() => {
    if (mode === 'source' || !editor || markdown === emitted.current) return
    try {
      const next = editor.schema.nodeFromJSON(hydrateAssets(toEditorDocument(markdown), assets, manualSourceDirectory))
      const previous = editor.state.doc
      const start = previous.content.findDiffStart(next.content)
      if (start !== null) {
        const end = previous.content.findDiffEnd(next.content)!
        const beginning = previous.resolve(start)
        const from = beginning.depth ? beginning.before(1) : start
        const previousEnd = previous.resolve(Math.max(start, end.a))
        const nextEnd = next.resolve(Math.max(start, end.b))
        const to = previousEnd.depth ? previousEnd.after(1) : previousEnd.pos
        const nextTo = nextEnd.depth ? nextEnd.after(1) : nextEnd.pos
        // Markdown 切换按完整变更块替换，避免表格结构变化留下空行或半张表。
        // 保留未变更块和历史记录，使一次源码修改仍可整体撤销。
        const tr = editor.state.tr.replaceWith(from, to, next.content.cut(from, nextTo))
        editor.view.dispatch(closeHistory(tr).setMeta('manualExternalContent', true).setMeta('preventUpdate', true))
        editor.view.dispatch(closeHistory(editor.state.tr))
      }
      emitted.current = markdown
    } catch { setMode('source') }
  }, [mode, markdown, editor, assets, manualSourceDirectory])

  useEffect(() => {
    if (!editor) return
    const tr = editor.state.tr
    editor.state.doc.descendants((node, position) => {
      if (!['image', 'attachment'].includes(node.type.name)) return
      const attrs = hydrateAssets(node.toJSON(), assets, manualSourceDirectory).attrs
      if (JSON.stringify(attrs) !== JSON.stringify(node.attrs)) tr.setNodeMarkup(position, undefined, attrs)
    })
    // Resolving display URLs and file metadata is presentation-only.
    if (tr.docChanged) {
      const selection = editor.state.selection
      if (selection instanceof NodeSelection && ['image', 'attachment'].includes(selection.node.type.name)) tr.setSelection(NodeSelection.create(tr.doc, selection.from))
      editor.view.dispatch(tr.setMeta('addToHistory', false).setMeta('manualExternalContent', true).setMeta('preventUpdate', true))
    }
  }, [editor, assets, manualSourceDirectory])

  function setImageWidth(value: string) {
    if (!editor?.isEditable || !writable.current || !(editor.state.selection instanceof NodeSelection)) return
    if (!value) { updateImage({ width: null, height: null }); return }
    const requestedWidth = Number(value)
    if (!Number.isFinite(requestedWidth)) return
    const node = editor.view.nodeDOM(editor.state.selection.from) as HTMLElement | null
    const image = node instanceof HTMLImageElement ? node : node?.querySelector('img')
    const maxWidth = imageResizeLimit(image)
    const width = Math.round(Math.max(Math.min(40, maxWidth), Math.min(maxWidth, requestedWidth)))
    const attrs = editor.state.selection.node.attrs
    const ratio = image?.naturalWidth && image?.naturalHeight ? image.naturalWidth / image.naturalHeight : Number(attrs.width) && Number(attrs.height) ? Number(attrs.width) / Number(attrs.height) : null
    updateImage({ width, height: ratio ? Math.round(width / ratio) : null })
  }

  function imageResizeLimit(image?: HTMLImageElement | null) {
    if (!image) return 2400
    const cell = image.closest('th, td')
    if (!cell) return 2400
    const style = getComputedStyle(cell)
    const width = cell.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight)
    const ratio = image.naturalWidth && image.naturalHeight ? image.naturalWidth / image.naturalHeight : 1
    // Markdown 的尺寸标记宽高均不超过 8192px；单元格内容宽度为显示上限。
    return Math.max(1, Math.floor(Math.min(width, 8192, 8192 * ratio)))
  }

  function updateImage(patch: Record<string, unknown>) {
    if (!editor?.isEditable || !writable.current || !(editor.state.selection instanceof NodeSelection) || editor.state.selection.node.type.name !== 'image') return
    const { selection } = editor.state
    const tr = editor.state.tr.setNodeMarkup(selection.from, undefined, { ...selection.node.attrs, ...patch })
    editor.view.dispatch(tr.setSelection(NodeSelection.create(tr.doc, selection.from)))
  }

  function beginImageResize(event: React.PointerEvent<HTMLButtonElement>) {
    event.preventDefault()
    event.stopPropagation()
    if (!editor?.isEditable || !writable.current || !(editor.state.selection instanceof NodeSelection) || editor.state.selection.node.type.name !== 'image') return
    const selection = editor.state.selection
    const node = editor.view.nodeDOM(selection.from) as HTMLElement | null
    const image = node instanceof HTMLImageElement ? node : node?.querySelector('img')
    if (!image) return
    const resizeId = captureRange(editor, { from: selection.from, to: selection.to })
    const resizeEpoch = generation.current
    const startX = event.clientX
    const initialWidth = image.getBoundingClientRect().width
    const naturalWidth = image.naturalWidth || initialWidth
    const naturalHeight = image.naturalHeight || Number(selection.node.attrs.height) || initialWidth
    const ratio = naturalWidth / naturalHeight
    const maxWidth = image.closest('th, td') ? imageResizeLimit(image) : Math.max(40, Math.min(2400, editor.view.dom.clientWidth || 2400))
    let nextWidth = initialWidth
    const onMove = (moveEvent: PointerEvent) => {
      nextWidth = Math.round(Math.max(Math.min(40, maxWidth), Math.min(maxWidth, initialWidth + moveEvent.clientX - startX)))
      image.style.width = `${nextWidth}px`
      image.style.height = 'auto'
      const rect = image.getBoundingClientRect()
      setImageHandle({ left: Math.max(8, Math.min(window.innerWidth - 22, rect.right - 8)), top: Math.max(8, Math.min(window.innerHeight - 22, rect.bottom - 8)) })
      positionTools()
    }
    const finish = (commit: boolean) => {
      document.removeEventListener('pointermove', onMove)
      document.removeEventListener('pointerup', onUp)
      document.removeEventListener('pointercancel', onCancel)
      stopImageResize.current = null
      image.style.width = ''
      image.style.height = ''
      const range = resolveRange(editor, resizeId)
      const current = range ? editor.state.doc.nodeAt(range.from) : null
      if (commit && nextWidth !== initialWidth && !editor.isDestroyed && editor.isEditable && writable.current && resizeEpoch === generation.current && current?.type.name === 'image') {
        const tr = editor.state.tr.setNodeMarkup(range!.from, undefined, { ...current.attrs, width: nextWidth, height: Math.round(nextWidth / ratio) })
        editor.view.dispatch(closeHistory(tr.setSelection(NodeSelection.create(tr.doc, range!.from))))
        editor.view.dispatch(closeHistory(editor.state.tr))
      }
      forgetRange(editor, resizeId)
      if (commit && !editor.isDestroyed && editor.isEditable) editor.view.focus()
      positionTools()
    }
    const onUp = () => finish(true), onCancel = () => finish(false)
    stopImageResize.current = onCancel
    document.addEventListener('pointermove', onMove)
    document.addEventListener('pointerup', onUp, { once: true })
    document.addEventListener('pointercancel', onCancel, { once: true })
  }

  function updateTableAlignment(value: Alignment) {
    if (!editor?.isEditable || !writable.current) return
    const { $from } = editor.state.selection
    for (let depth = $from.depth; depth > 0; depth--) {
      if ($from.node(depth).type.name === 'table') {
        editor.view.dispatch(editor.state.tr.setNodeMarkup($from.before(depth), undefined, { ...$from.node(depth).attrs, align: value }))
        return
      }
    }
  }

  function setColumnWidth(value: string, target = editor ? activeColumn(editor) : null) {
    if (!editor?.isEditable || !writable.current) return
    const column = target
    if (!column || editor.state.doc.nodeAt(column.start - 1) !== column.table) return
    const width = value ? Math.round(Math.min(8192, Math.max(70, Number(value)))) : null
    if (width !== null && !Number.isFinite(width)) return
    if (width === column.width) return
    const tr = editor.state.tr
    for (let row = 0; row < column.map.height; row++) {
      const offset = column.map.map[row * column.map.width + column.index]
      const cell = column.table.nodeAt(offset)!
      tr.setNodeMarkup(column.start + offset, undefined, { ...cell.attrs, colwidth: width === null ? null : [width] })
    }
    editor.view.dispatch(closeHistory(tr))
    editor.view.dispatch(closeHistory(editor.state.tr))
  }

  function openCrop() {
    const selection = editor?.state.selection
    if (!(selection instanceof NodeSelection) || selection.node.type.name !== 'image') return
    const node = editor!.view.nodeDOM(selection.from) as HTMLElement | null
    const image = node instanceof HTMLImageElement ? node : node?.querySelector('img')
    const attrs = selection.node.attrs
    if (image?.src && editor?.isEditable && writable.current) {
      if (!captureTarget('image', { from: selection.from, to: selection.to }, true)) return
      setCrop({ url: image.src, name: attrs.alt || 'cropped-image.png', width: image.naturalWidth || Number(attrs.width) || 1, height: image.naturalHeight || Number(attrs.height) || 1 })
    }
  }

  async function applyCrop(file: File) {
    setCrop(null)
    if (writable.current) await upload('image', file)
  }

  const selectedImage = editor?.state.selection instanceof NodeSelection && editor.state.selection.node.type.name === 'image' ? editor.state.selection.node : null
  const activeTable = editor?.isActive('table') ? findActiveTableAlignment(editor) : null
  const column = editor?.isActive('table') ? activeColumn(editor) : null

  useEffect(() => {
    if (!editor || !floating) return
    const observer = new ResizeObserver(() => positionTools())
    observer.observe(editor.view.dom)
    if (selectedImage) {
      const dom = editor.view.nodeDOM(editor.state.selection.from) as HTMLElement | null
      const image = dom?.matches('img') ? dom : dom?.querySelector('img')
      if (image) observer.observe(image)
    } else if (column) {
      const cell = editor.view.nodeDOM(column.start + column.map.map[column.index])
      if (cell instanceof Element) observer.observe(cell)
    }
    return () => observer.disconnect()
  }, [editor, floating?.kind, selectedImage, column?.table, column?.index, positionTools])

  return <div className="wo-rich">
    <div className="wo-rich-toolbar" role="toolbar" aria-label={uiText("正文格式", "Content formatting")} onMouseDown={event => { if ((event.target as HTMLElement).closest('button')) event.preventDefault() }}>
      <div className="wo-tool-group" aria-label={uiText("标题和段落", "Headings and paragraphs")}>
        <select aria-label={uiText("段落格式", "Paragraph format")} disabled={readOnly || mode !== 'rich' || !editor} value={editor?.isActive('heading') ? editor.getAttributes('heading').level : 0} onChange={event => { const level = Number(event.target.value); level ? editor?.chain().focus().setHeading({ level: level as 1 | 2 | 3 }).run() : editor?.chain().focus().setParagraph().run() }}>
          <option value={0}>{uiText("正文", "Body text")}</option><option value={1}>{uiText("标题 1", "Heading 1")}</option><option value={2}>{uiText("标题 2", "Heading 2")}</option><option value={3}>{uiText("标题 3", "Heading 3")}</option>
        </select>
      </div>
      <div className="wo-tool-group" aria-label={uiText("文字格式", "Text formatting")}>
        <button type="button" title={uiText("粗体（Ctrl+B）", "Bold (Ctrl+B)")} aria-label={uiText("粗体（Ctrl+B）", "Bold (Ctrl+B)")} aria-pressed={editor?.isActive('bold')} disabled={readOnly || mode !== 'rich' || !editor} onClick={() => editor?.chain().focus().toggleBold().run()}><strong>B</strong></button>
        <button type="button" title={uiText("斜体（Ctrl+I）", "Italic (Ctrl+I)")} aria-label={uiText("斜体（Ctrl+I）", "Italic (Ctrl+I)")} aria-pressed={editor?.isActive('italic')} disabled={readOnly || mode !== 'rich' || !editor} onClick={() => editor?.chain().focus().toggleItalic().run()}><em>I</em></button>
        <button type="button" title={uiText("删除线", "Strikethrough")} aria-label={uiText("删除线", "Strikethrough")} aria-pressed={editor?.isActive('strike')} disabled={readOnly || mode !== 'rich' || !editor} onClick={() => editor?.chain().focus().toggleStrike().run()}>S̶</button>
        <button type="button" title={uiText("行内代码", "Inline code")} aria-label={uiText("行内代码", "Inline code")} aria-pressed={editor?.isActive('code')} disabled={readOnly || mode !== 'rich' || !editor} onClick={() => editor?.chain().focus().toggleCode().run()}>&lt;/&gt;</button>
      </div>
      <div className="wo-tool-group" aria-label={uiText("列表和引用", "Lists and quotes")}>
        <button type="button" title={uiText("无序列表", "Bullet list")} aria-label={uiText("无序列表", "Bullet list")} disabled={readOnly || mode !== 'rich' || !editor} onClick={() => editor?.chain().focus().toggleBulletList().run()}>{uiText("• 列表", "• List")}</button>
        <button type="button" title={uiText("有序列表", "Numbered list")} aria-label={uiText("有序列表", "Numbered list")} disabled={readOnly || mode !== 'rich' || !editor} onClick={() => editor?.chain().focus().toggleOrderedList().run()}>{uiText("1. 列表", "1. List")}</button>
        <button type="button" title={uiText("引用", "Quote")} aria-label={uiText("引用", "Quote")} disabled={readOnly || mode !== 'rich' || !editor} onClick={() => editor?.chain().focus().toggleBlockquote().run()}>{uiText("引用", "Quote")}</button>
      </div>
      <div className="wo-tool-group" aria-label={uiText("插入内容", "Insert content")}>
        <button type="button" disabled={readOnly || mode !== 'rich' || !editor} onClick={() => interactions.current?.openLink()}>{uiText("链接", "Link")}</button>
        <button type="button" disabled={readOnly || mode !== 'rich' || uploading} onClick={() => pickUpload('image')}>{uiText("图片", "Image")}</button>
        <button type="button" disabled={readOnly || mode !== 'rich' || uploading} onClick={() => pickUpload('attachment')}>{uiText("附件", "Attachment")}</button>
        <button type="button" disabled={readOnly || mode !== 'rich' || !editor} onClick={() => editor?.chain().focus().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run()}>{uiText("表格", "Table")}</button>
      </div>
      <div className="wo-tool-group wo-tool-group-end" aria-label={uiText("撤销和重做", "Undo and redo")}>
        <button type="button" title={uiText("撤销（Ctrl+Z）", "Undo (Ctrl+Z)")} aria-label={uiText("撤销（Ctrl+Z）", "Undo (Ctrl+Z)")} disabled={readOnly || mode !== 'rich' || !editor?.can().undo()} onClick={() => editor?.chain().focus().undo().run()}>↶</button>
        <button type="button" title={uiText("重做（Ctrl+Shift+Z）", "Redo (Ctrl+Shift+Z)")} aria-label={uiText("重做（Ctrl+Shift+Z）", "Redo (Ctrl+Shift+Z)")} disabled={readOnly || mode !== 'rich' || !editor?.can().redo()} onClick={() => editor?.chain().focus().redo().run()}>↷</button>
      </div>
      <div className="wo-mode-toggle" role="group" aria-label={uiText("正文编辑模式", "Content editing mode")}><button type="button" className={mode === 'rich' ? 'selected' : ''} aria-pressed={mode === 'rich'} disabled={!initial} title={initial ? '' : uiText("该章节含当前富文本编辑器无法无损往返的标记，请使用源码模式", "This chapter contains markup that the visual editor cannot preserve. Please use source mode.")} onClick={() => setMode('rich')}>{uiText("可视化", "Visual")}</button><button type="button" className={mode === 'source' ? 'selected' : ''} aria-pressed={mode === 'source'} onClick={() => setMode('source')}>Markdown</button></div>
    </div>
    <input ref={imageInput} hidden type="file" accept="image/png,image/jpeg,image/gif,image/webp,image/avif" onChange={event => { const file = event.target.files?.[0]; if (file) void upload('image', file); event.target.value = '' }} />
    <input ref={fileInput} hidden type="file" multiple onChange={event => { const files = Array.from(event.target.files ?? []); if (files.length) void uploadMany(files.map(file => ({ file, kind: 'attachment' }))); event.target.value = '' }} />
    {mode === 'rich' ? <div className="wo-rich-canvas"><EditorContent editor={editor} /></div> : <textarea aria-label={uiText("Markdown 正文", "Markdown content")} className="wb-code" value={markdown} readOnly={readOnly} spellCheck={false} onChange={event => { onValidityChange?.(!pendingUpload.current); onChange(event.target.value) }} />}
    {editor ? <EditorInteractions ref={interactions} editor={editor} enabled={!readOnly && mode === 'rich' && !crop} onOverlayChange={setOverlay} onUpload={pickUpload} /> : null}
    {floating && editor && !readOnly && mode === 'rich' && !overlay && !crop ? <div className="wo-context-tools" role="toolbar" aria-label={floating.kind === 'image' ? uiText("图片操作", "Image actions") : uiText("表格操作", "Table actions")} style={{ left: floating.left, top: floating.top }} onMouseDown={event => { if ((event.target as HTMLElement).closest('button')) event.preventDefault() }}>
      {floating.kind === 'image' && selectedImage ? <>
        <span className="wo-context-label">{uiText("图片", "Image")}</span>
        <output className="wo-current-size" aria-label={uiText("图片当前尺寸", "Current image dimensions")}>{floating.width} × {floating.height} px{floating.automatic ? uiText(" · 自适应", " · Automatic") : ''}</output>
        <label className="wo-align-select"><span>{uiText("对齐", "Alignment")}</span><select aria-label={uiText("图片对齐", "Image alignment")} value={selectedImage.attrs.align ?? 'center'} onChange={event => updateImage({ align: event.target.value })}><option value="left">{uiText("左对齐", "Align left")}</option><option value="center">{uiText("居中", "Center")}</option><option value="right">{uiText("右对齐", "Align right")}</option></select></label>
        <label className="wo-width-input"><span>{uiText("宽度 px", "Width px")}</span><input aria-label={uiText("图片宽度", "Image width")} type="number" min="40" max={editor.isActive('table') ? 8192 : 2400} value={selectedImage.attrs.width ?? ''} placeholder={uiText("自适应", "Automatic")} onFocus={() => editor.view.dispatch(closeHistory(editor.state.tr))} onBlur={() => editor.view.dispatch(closeHistory(editor.state.tr))} onChange={event => setImageWidth(event.target.value)} onKeyDown={event => { if (event.key === 'Enter') { event.preventDefault(); event.currentTarget.blur(); editor.view.focus() } }} /></label>
        <label className="wo-alt-input"><span>{uiText("替代文字", "Alternative text")}</span><input aria-label={uiText("图片替代文字", "Image alternative text")} value={selectedImage.attrs.alt ?? ''} onChange={event => updateImage({ alt: event.target.value })} /></label>
        <button type="button" disabled={uploading} onClick={() => pickUpload('image', undefined, true)}>{uiText("替换", "Replace")}</button>
        <button type="button" onClick={openCrop}>{uiText("裁剪", "Crop")}</button>
        <button type="button" onClick={() => { const href = window.prompt(uiText("图片链接地址", "Image link URL")); if (href) editor.chain().focus().setLink({ href }).run() }}>{uiText("链接", "Link")}</button>
        <button type="button" className="wo-danger-tool" onClick={() => editor.chain().focus().deleteSelection().run()}>{uiText("删除", "Delete")}</button>
      </> : null}
      {floating.kind === 'table' && editor.isActive('table') ? <>
        <span className="wo-context-label">{uiText("表格", "Table")}</span>
        <label className="wo-align-select"><span>{uiText("表格对齐", "Table alignment")}</span><select aria-label={uiText("表格对齐", "Table alignment")} value={activeTable ?? 'left'} onChange={event => updateTableAlignment(event.target.value as Alignment)}><option value="left">{uiText("左对齐", "Align left")}</option><option value="center">{uiText("居中", "Center")}</option><option value="right">{uiText("右对齐", "Align right")}</option></select></label>
        <label className="wo-width-input"><span>{uiText("当前列宽 px", "Column width px")}</span><input key={`${column?.start}:${column?.index}:${column?.width}:${floating.width}`} aria-label={uiText("当前列宽", "Column width")} type="number" min="70" max="8192" defaultValue={floating.width} onChange={event => { event.currentTarget.dataset.dirty = 'true' }} onBlur={event => { if (event.currentTarget.dataset.dirty) setColumnWidth(event.target.value, column) }} onKeyDown={event => { if (event.key === 'Enter') { event.preventDefault(); event.currentTarget.blur(); editor.view.focus() } }} /></label>
        <output className="wo-current-size" aria-label={uiText("当前列实际宽度", "Actual column width")}>{floating.width} px{floating.automatic ? uiText(" · 自适应", " · Automatic") : ''}</output>
        <button type="button" onClick={() => setColumnWidth('')}>{uiText("自适应列宽", "Automatic column width")}</button>
        <span className="wo-tool-divider" />
        <button type="button" title={uiText("上方插入行", "Insert row above")} aria-label={uiText("上方插入行", "Insert row above")} onClick={() => editor.chain().focus().addRowBefore().run()}>{uiText("＋行↑", "＋Row↑")}</button>
        <button type="button" title={uiText("下方插入行", "Insert row below")} aria-label={uiText("下方插入行", "Insert row below")} onClick={() => editor.chain().focus().addRowAfter().run()}>{uiText("＋行↓", "＋Row↓")}</button>
        <button type="button" title={uiText("左侧插入列", "Insert column left")} aria-label={uiText("左侧插入列", "Insert column left")} onClick={() => editor.chain().focus().addColumnBefore().run()}>{uiText("＋列←", "＋Column←")}</button>
        <button type="button" title={uiText("右侧插入列", "Insert column right")} aria-label={uiText("右侧插入列", "Insert column right")} onClick={() => editor.chain().focus().addColumnAfter().run()}>{uiText("＋列→", "＋Column→")}</button>
        <details className="wo-table-more"><summary>{uiText("更多", "More")}</summary><div>
          <button type="button" onClick={() => editor.chain().focus().deleteRow().run()}>{uiText("删除当前行", "Delete current row")}</button>
          <button type="button" onClick={() => editor.chain().focus().deleteColumn().run()}>{uiText("删除当前列", "Delete current column")}</button>
          <button type="button" className="wo-danger-tool" onClick={() => editor.chain().focus().deleteTable().run()}>{uiText("删除表格", "Delete table")}</button>
        </div></details>
      </> : null}
    </div> : null}
    {imageHandle && selectedImage && !readOnly && mode === 'rich' && !overlay && !crop ? <button type="button" className="wo-image-resize-handle" aria-label={uiText("拖动调整图片大小", "Drag to resize image")} title={uiText("拖动调整图片大小", "Drag to resize image")} style={{ left: imageHandle.left, top: imageHandle.top }} onPointerDown={beginImageResize}>↘</button> : null}
    {crop ? <CropImageDialog crop={crop} onCancel={() => { setCrop(null); cancelUploadTarget() }} onApply={applyCrop} /> : null}
    <p className="wb-hint wo-storage-hint">{uiText("表格使用 Markdown 保存，首行为表头；粘贴外部表格时自动拆分合并单元格，内容保留在左上格。", "Tables are stored as Markdown with the first row as the header. Pasted merged cells are split and their content is kept in the top-left cell.")}</p>
    {error ? <p className="wb-error" role="alert">{error}</p> : null}
    {uploading ? <p className="wb-hint">{uiText("正在上传资源…", "Uploading resource…")}</p> : null}
    {dropHint ? <div className="wo-file-drop-hint" role="status">{dropHint}</div> : null}
  </div>
}

function findActiveTableAlignment(editor: NonNullable<ReturnType<typeof useEditor>>) {
  const { $from } = editor.state.selection
  for (let depth = $from.depth; depth > 0; depth--) if ($from.node(depth).type.name === 'table') return $from.node(depth).attrs.align as Alignment | null
  return null
}

function activeColumn(editor: NonNullable<ReturnType<typeof useEditor>>) {
  const selection = editor.state.selection
  const position = selection instanceof CellSelection ? selection.$anchorCell : selection.$from
  let depth = position.depth
  while (depth > 0 && position.node(depth).type.name !== 'table') depth--
  if (!depth) return null
  let cellDepth = position.depth
  while (cellDepth > depth && !['tableCell', 'tableHeader'].includes(position.node(cellDepth).type.name)) cellDepth--
  const start = position.start(depth), table = position.node(depth), map = TableMap.get(table)
  const cellPosition = cellDepth > depth ? position.before(cellDepth) : position.pos
  const index = map.findCell(cellPosition - start).left
  return { start, table, map, index, width: table.nodeAt(map.map[index])?.attrs.colwidth?.[0] ?? null }
}

function CropImageDialog({ crop, onCancel, onApply }: { crop: CropState; onCancel: () => void; onApply: (file: File) => void }) {
  const [imageSize, setImageSize] = useState({ width: crop.width, height: crop.height })
  const [rect, setRect] = useState({ x: 0, y: 0, width: 100, height: 100 })
  const image = useRef<HTMLImageElement | null>(null)
  const setDimension = (key: 'x' | 'y' | 'width' | 'height', value: number) => setRect(current => {
    const next = { ...current, [key]: value }
    next.width = Math.max(10, Math.min(100 - next.x, next.width))
    next.height = Math.max(10, Math.min(100 - next.y, next.height))
    next.x = Math.max(0, Math.min(100 - next.width, next.x))
    next.y = Math.max(0, Math.min(100 - next.height, next.y))
    return next
  })
  async function apply() {
    const source = image.current
    if (!source || !imageSize.width || !imageSize.height) return
    const x = Math.round(imageSize.width * rect.x / 100)
    const y = Math.round(imageSize.height * rect.y / 100)
    const width = Math.max(1, Math.round(imageSize.width * rect.width / 100))
    const height = Math.max(1, Math.round(imageSize.height * rect.height / 100))
    const canvas = document.createElement('canvas')
    canvas.width = width; canvas.height = height
    const context = canvas.getContext('2d')
    if (!context) return
    context.drawImage(source, x, y, width, height, 0, 0, width, height)
    const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/png'))
    if (blob) onApply(new File([blob], crop.name.replace(/\.[^.]+$/, '') + '-cropped.png', { type: 'image/png' }))
  }
  return <div className="wo-crop-backdrop" role="presentation" onMouseDown={event => { if (event.target === event.currentTarget) onCancel() }}>
    <section className="wo-crop-dialog" role="dialog" aria-modal="true" aria-labelledby="wo-crop-title">
      <header><h2 id="wo-crop-title">{uiText("裁剪图片", "Crop image")}</h2><button type="button" onClick={onCancel} aria-label={uiText("关闭裁剪", "Close crop")}>×</button></header>
      <div className="wo-crop-preview"><img ref={image} src={crop.url} alt={uiText("待裁剪图片", "Image to crop")} onLoad={event => setImageSize({ width: event.currentTarget.naturalWidth, height: event.currentTarget.naturalHeight })} /><div className="wo-crop-window" style={{ left: `${rect.x}%`, top: `${rect.y}%`, width: `${rect.width}%`, height: `${rect.height}%` }} /></div>
      <div className="wo-crop-controls">
        {([['x', uiText("水平位置", "Horizontal position")], ['y', uiText("垂直位置", "Vertical position")], ['width', uiText("裁剪宽度", "Crop width")], ['height', uiText("裁剪高度", "Crop height")]] as const).map(([key, label]) => <label key={key}><span>{label}</span><input aria-label={label} type="range" min={key === 'width' || key === 'height' ? 10 : 0} max={key === 'x' ? 100 - rect.width : key === 'y' ? 100 - rect.height : 100} value={rect[key]} onChange={event => setDimension(key, Number(event.target.value))} /></label>)}
      </div>
      <footer><button type="button" onClick={onCancel}>{uiText("取消", "Cancel")}</button><button type="button" className="primary" onClick={() => void apply()}>{uiText("裁剪并替换", "Crop and replace")}</button></footer>
    </section>
  </div>
}

function hydrateAssets(document: Record<string, any>, assets: Record<string, any>[], manualSourceDirectory: string): Record<string, any> {
  const chapterDirectory = manualSourceDirectory ? `${manualSourceDirectory}/${/^(?:zh-CN|en)\/(?:products|shared)\//.test(manualSourceDirectory) ? 'chapters' : manualSourceDirectory.startsWith('en/') ? 'Chapters' : '章节'}` : ''
  const bySource = new Map(assets.map(asset => [String(asset.source ?? ''), asset]))
  const visit = (node: Record<string, any>) => {
    if (node.type === 'attachment') node.attrs = { ...node.attrs, ...attachmentAttributes(node.attrs.href, node.attrs.name, assets, manualSourceDirectory) }
    if (node.type === 'image' && !node.attrs?.displaySrc) {
      const source = String(node.attrs?.src ?? '')
      if (!/^(?:https?:|data:|\/)/i.test(source) && chapterDirectory) {
        const resolved = resolvePath(chapterDirectory, source)
        const asset = attachmentAsset(source, assets, manualSourceDirectory) ?? bySource.get(`content/${resolved}`)
        if (asset?.id) node.attrs = { ...(node.attrs ?? {}), displaySrc: asset.displayUrl ?? `/api/editor/assets/asset:${asset.id}` }
      }
    }
    for (const child of node.content ?? []) visit(child)
  }
  const clone = structuredClone(document)
  visit(clone)
  return hydrateAttachments(clone, assets, manualSourceDirectory)
}

function resolvePath(directory: string, relative: string) {
  const parts = [...directory.split('/'), ...relative.split('/')]
  const result: string[] = []
  for (const part of parts) {
    if (!part || part === '.') continue
    if (part === '..') result.pop()
    else result.push(part)
  }
  return result.join('/')
}
