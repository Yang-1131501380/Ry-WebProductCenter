import { adminText as uiText } from '../../lib/locale'
import { getMarkRange, type Editor, type JSONContent } from '@tiptap/core'
import { closeHistory } from '@tiptap/pm/history'
import { NodeSelection, TextSelection } from '@tiptap/pm/state'
import { useEffect, useRef, useState, type RefObject } from 'react'
import { captureRange, forgetRange, resolveRange, type EditorRange } from './transactions'
import { attachmentAttributes, isAttachmentLink } from './attachments'
import { downloadImage, imageTransferContent, IMAGE_IMPORT_HELP, isImageFile, readImageTransfer } from './image-transfer'

type Kind = 'image' | 'attachment'
type Uploaded = { source: string; chapterPath?: string; name: string; asset: Record<string, any> }
type Target = { id: string; kind: Kind; replace: boolean; link?: Record<string, any> }
type UploadItem = { kind: Kind; file: File; alt?: string } | { kind: 'image'; src: string; alt?: string }
type Props = {
  editor: Editor | null; enabled: boolean; assets: Record<string, any>[]; manualSourceDirectory: string
  pending: RefObject<boolean>
  onUpload: (file: File, kind: Kind) => Promise<Uploaded>
  onValidityChange?: (valid: boolean) => void
  onError: (message: string) => void
}

// File upload owns a mapped document range, never the cursor at callback time.
export function useAssetUploads(props: Props) {
  const { editor, enabled, pending } = props
  const current = useRef(props); current.current = props
  const imageInput = useRef<HTMLInputElement | null>(null), fileInput = useRef<HTMLInputElement | null>(null)
  const target = useRef<Target | null>(null), generation = useRef(0), alive = useRef(true)
  const [uploading, setUploading] = useState(false), [dropHint, setDropHint] = useState('')
  const highlighted = useRef<HTMLElement | null>(null)
  const importController = useRef<AbortController | null>(null)
  const clearDrop = () => { highlighted.current?.removeAttribute('data-attachment-drop'); highlighted.current = null; setDropHint('') }
  function cancelUploadTarget() {
    if (editor && target.current) forgetRange(editor, target.current.id)
    target.current = null
  }
  function captureTarget(kind: Kind, range: EditorRange, replace = false, link?: Record<string, any>) {
    if (!editor?.isEditable || !current.current.enabled || pending.current) return false
    cancelUploadTarget()
    target.current = { id: captureRange(editor, range), kind, replace, link }
    return true
  }
  function pickUpload(kind: Kind, range?: EditorRange, replace = false) {
    if (!editor) return
    const selected = range ?? { from: editor.state.selection.from, to: editor.state.selection.to }
    if (!captureTarget(kind, selected, replace)) return
    ;(kind === 'image' ? imageInput : fileInput).current?.click()
  }

  useEffect(() => {
    alive.current = true
    return () => { alive.current = false; generation.current++; importController.current?.abort(); cancelUploadTarget(); highlighted.current?.removeAttribute('data-attachment-drop') }
  }, [editor])
  useEffect(() => {
    if (!enabled) { generation.current++; importController.current?.abort(); cancelUploadTarget(); clearDrop() }
  }, [enabled])
  useEffect(() => {
    const inputs = [imageInput.current, fileInput.current], cancel = () => cancelUploadTarget()
    inputs.forEach(input => input?.addEventListener('cancel', cancel))
    return () => inputs.forEach(input => input?.removeEventListener('cancel', cancel))
  }, [editor])

  async function uploadMany(items: UploadItem[], html?: string) {
    if (!editor?.isEditable || !current.current.enabled || pending.current || !items.length) return
    if (!target.current && !captureTarget(items[0].kind, { from: editor.state.selection.from, to: editor.state.selection.to })) return
    const task = target.current!, epoch = generation.current
    if (task.replace && items.length !== 1) { current.current.onError(uiText("替换时请选择一个文件。", "Select one file to replace.")); cancelUploadTarget(); return }
    const controller = new AbortController()
    importController.current = controller
    const originalRange = resolveRange(editor, task.id)
    const originalDOM = originalRange ? editor.view.nodeDOM(originalRange.from) : null
    const card = originalDOM instanceof HTMLElement ? originalDOM : null
    if (card?.hasAttribute('data-attachment-card')) { card.dataset.attachmentUploading = 'true'; card.setAttribute('aria-busy', 'true') }
    pending.current = true; setUploading(true); current.current.onValidityChange?.(false); current.current.onError('')
    const results: { result: Uploaded; kind: Kind; alt?: string }[] = [], failures: string[] = []
    const active = () => alive.current && !editor.isDestroyed && editor.isEditable && current.current.enabled && epoch === generation.current && !!resolveRange(editor, task.id)
    try {
      for (const item of items) {
        try {
          const file = 'file' in item ? item.file : await downloadImage(item.src, controller.signal)
          if (!active()) return
          results.push({ result: await current.current.onUpload(file, item.kind), kind: item.kind, alt: item.alt })
        } catch (failure) {
          const message = failure instanceof Error ? failure.message : uiText("上传失败", "Upload failed")
          failures.push('file' in item ? `${item.file.name}：${message}` : message.includes('20 MiB') ? message : IMAGE_IMPORT_HELP)
        }
        if (!active()) return
      }
      const range = resolveRange(editor, task.id)
      if (!range || !results.length || html && failures.length) return
      editor.view.dispatch(closeHistory(editor.state.tr))
      const previousNode = task.replace ? editor.state.doc.nodeAt(range.from) : null
      if (previousNode?.type.name === 'attachment') {
        const result = results[0].result
        const tr = editor.state.tr.setNodeMarkup(range.from, undefined, {
          ...previousNode.attrs,
          ...attachmentAttributes(result.chapterPath ?? result.source, previousNode.attrs.name, [result.asset], current.current.manualSourceDirectory)
        })
        editor.view.dispatch(tr.setSelection(NodeSelection.create(tr.doc, range.from)))
        editor.view.focus()
      } else if (task.link) {
        // Update the selected reference only. Preserve its label and other marks.
        editor.view.dispatch(editor.state.tr.addMark(range.from, range.to, editor.schema.marks.link.create({ ...task.link, href: results[0].result.chapterPath ?? results[0].result.source })))
      } else {
        const previous = task.replace ? editor.state.doc.nodeAt(range.from)?.attrs ?? {} : {}
        const content: JSONContent[] = []
        for (const { result, kind, alt } of results) {
          if (content.length) content.push({ type: 'hardBreak' })
          content.push(kind === 'image'
            ? { type: 'image', attrs: { src: result.chapterPath ?? result.source, displaySrc: `/api/editor/assets/asset:${result.asset.id}`, alt: previous.alt || alt || result.name.replace(/\.[^.]+$/, ''), assetId: result.asset.id, align: previous.align ?? 'center', width: null, height: null } }
            : { type: 'attachment', attrs: attachmentAttributes(result.chapterPath ?? result.source, result.name, [result.asset], current.current.manualSourceDirectory) })
        }
        const inserted = html ? imageTransferContent(editor.schema, html, content.filter(node => node.type === 'image')) : content
        if (!editor.chain().focus().insertContentAt(range, inserted).run()) failures.push(uiText("未能在原位置插入文件，请重新选择位置。", "Could not insert the file at the original position. Please select a position again."))
      }
      editor.view.dispatch(closeHistory(editor.state.tr))
    } catch (failure) {
      failures.push(failure instanceof Error ? failure.message : uiText("文件插入失败，请重试。", "File insertion failed. Please try again."))
    } finally {
      card?.removeAttribute('data-attachment-uploading'); card?.removeAttribute('aria-busy')
      forgetRange(editor, task.id)
      if (target.current === task) target.current = null
      pending.current = false
      if (importController.current === controller) importController.current = null
      if (alive.current) { setUploading(false); current.current.onValidityChange?.(true); if (failures.length) current.current.onError(failures.join('\n')) }
    }
  }
  const upload = (kind: Kind, file: File) => uploadMany([{ file, kind }])

  function attachmentTarget(event: DragEvent) {
    const element = event.target as HTMLElement | null
    const card = element?.nodeType === 1 ? element.closest<HTMLElement>('[data-attachment-card]') : null
    if (editor && card) {
      const position = editor.view.posAtDOM(card, 0), node = editor.state.doc.nodeAt(position)
      if (node?.type.name === 'attachment') return { anchor: card, range: { from: position, to: position + node.nodeSize }, name: node.attrs.name, link: undefined }
    }
    const anchor = element?.nodeType === 1 ? element.closest<HTMLAnchorElement>('a[href]') : null
    if (!editor || !anchor || anchor.querySelector('img')) return null
    const href = anchor.getAttribute('href') ?? ''
    if (!isAttachmentLink(href, current.current.assets, current.current.manualSourceDirectory)) return null
    const position = editor.view.posAtDOM(anchor, 0)
    const range = getMarkRange(editor.state.doc.resolve(position), editor.schema.marks.link)
    if (!range) return null
    const link = editor.state.doc.resolve(range.from).nodeAfter?.marks.find(mark => mark.type === editor.schema.marks.link)?.attrs
    return link ? { anchor, range, link, name: anchor.textContent } : null
  }

  useEffect(() => {
    if (!editor) return
    const dom = editor.view.dom
    const files = (event: DragEvent) => Array.from(event.dataTransfer?.types ?? []).includes('Files')
    const dragover = (event: DragEvent) => {
      const types = Array.from(event.dataTransfer?.types ?? [])
      if (!files(event) && (editor.view.dragging || !types.some(type => type === 'text/html' || type === 'text/uri-list'))) return
      event.preventDefault()
      if (event.dataTransfer) event.dataTransfer.dropEffect = current.current.enabled && !pending.current ? 'copy' : 'none'
      if (!current.current.enabled || pending.current) return
      const attachment = attachmentTarget(event)
      if (highlighted.current !== attachment?.anchor) { highlighted.current?.removeAttribute('data-attachment-drop'); highlighted.current = attachment?.anchor ?? null }
      highlighted.current?.setAttribute('data-attachment-drop', 'true')
      setDropHint(attachment ? uiText(`替换「${attachment.name}」，保留显示名称`, `Replace “${attachment.name}” and keep the display name`) : files(event) ? uiText("松开鼠标，在此添加文件", "Drop files here") : uiText("松开鼠标，导入网页图片或内容", "Drop to import web images or content"))
    }
    const dragleave = (event: DragEvent) => { if (!dom.contains(event.relatedTarget as Node | null)) clearDrop() }
    const drop = (event: DragEvent) => {
      const dropped = Array.from(event.dataTransfer?.files ?? [])
      if (editor.view.dragging && !dropped.length) { clearDrop(); return }
      const imageData = !dropped.length && event.dataTransfer ? readImageTransfer(event.dataTransfer) : null
      if (!dropped.length && !imageData) { clearDrop(); return }
      event.preventDefault(); event.stopImmediatePropagation(); clearDrop()
      if (!current.current.enabled || pending.current || !editor.isEditable) return
      const attachment = attachmentTarget(event)
      if (attachment && dropped.length) {
        if (dropped.length !== 1) { current.current.onError(uiText("替换附件时请拖入一个文件。", "Drop one file to replace an attachment.")); return }
        if (captureTarget('attachment', attachment.range, true, attachment.link)) void uploadMany([{ file: dropped[0], kind: 'attachment' }])
        return
      }
      const point = editor.view.posAtCoords({ left: event.clientX, top: event.clientY })
      const position = point ? TextSelection.near(editor.state.doc.resolve(point.pos)).from : null
      if (position === null) { current.current.onError(uiText("请将文件拖到正文中。", "Please drop the file into the content area.")); return }
      const items: UploadItem[] = dropped.length
        ? dropped.map(file => ({ file, kind: isImageFile(file) ? 'image' : 'attachment' }))
        : imageData!.images.map(image => ({ ...image, kind: 'image' }))
      if (captureTarget(items[0].kind, { from: position, to: position })) void uploadMany(items, imageData?.html)
    }
    const paste = (event: ClipboardEvent) => {
      if (!event.clipboardData) return
      const imageFiles = Array.from(event.clipboardData.files).filter(isImageFile)
      const imageData = readImageTransfer(event.clipboardData)
      if (!imageFiles.length && !imageData) return
      event.preventDefault(); event.stopImmediatePropagation()
      if (!current.current.enabled || pending.current || !editor.isEditable) return
      const useHtml = !!imageData?.html && (!imageFiles.length || imageFiles.length === imageData.images.length)
      const items: UploadItem[] = imageFiles.length
        ? imageFiles.map((file, index) => ({ file, kind: 'image', alt: imageData?.images[index]?.alt }))
        : imageData!.images.map(image => ({ ...image, kind: 'image' }))
      if (captureTarget('image', { from: editor.state.selection.from, to: editor.state.selection.to })) void uploadMany(items, useHtml ? imageData!.html : undefined)
    }
    const replace = () => {
      const selection = editor.state.selection
      if (selection instanceof NodeSelection && selection.node.type.name === 'attachment') pickUpload('attachment', { from: selection.from, to: selection.to }, true)
    }
    dom.addEventListener('manual-attachment-replace', replace)
    dom.addEventListener('paste', paste, true)
    dom.addEventListener('dragover', dragover, true); dom.addEventListener('dragleave', dragleave, true); dom.addEventListener('drop', drop, true)
    return () => { dom.removeEventListener('manual-attachment-replace', replace); dom.removeEventListener('paste', paste, true); dom.removeEventListener('dragover', dragover, true); dom.removeEventListener('dragleave', dragleave, true); dom.removeEventListener('drop', drop, true) }
  }, [editor])

  return { imageInput, fileInput, uploading, dropHint, pickUpload, upload, uploadMany, captureTarget, cancelUploadTarget }
}
