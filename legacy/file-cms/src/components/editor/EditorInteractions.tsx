import { adminText as uiText } from '../../lib/locale'
import { forwardRef, useCallback, useEffect, useImperativeHandle, useRef, useState } from 'react'
import type { Editor } from '@tiptap/core'
import { BubbleMenu } from '@tiptap/react/menus'
import { TextSelection } from '@tiptap/pm/state'
import SlashMenu from './SlashMenu'
import BlockControls from './BlockControls'
import { captureRange, forgetRange, resolveRange } from './transactions'
import { menuPosition, type UploadPicker } from './commands'

export type EditorInteractionsHandle = { openLink: () => void }
const textMenuOptions = { placement: 'top' as const, offset: 8, flip: true, shift: true }
type Overlay = 'none' | 'link' | 'slash' | 'block' | 'drag'
export const EditorInteractions = forwardRef<EditorInteractionsHandle, { editor: Editor; enabled: boolean; onOverlayChange: (open: boolean) => void; onUpload: UploadPicker }>(function EditorInteractions({ editor, enabled, onOverlayChange, onUpload }, ref) {
  const [overlay, setOverlay] = useState<Overlay>('none')
  const [, render] = useState(0)
  const [link, setLink] = useState<{ id: string; left: number; top: number } | null>(null)
  const [href, setHref] = useState('')
  const [linkError, setLinkError] = useState('')
  const input = useRef<HTMLInputElement>(null)
  const linkForm = useRef<HTMLFormElement>(null)
  const openLink = () => {
    if (!enabled || !editor.isEditable || editor.state.selection.$from.parent.type.name === 'codeBlock') return
    const chain = editor.chain()
    if (editor.isActive('link')) chain.extendMarkRange('link').run()
    const { from, to } = editor.state.selection
    if (link) forgetRange(editor, link.id)
    setHref(editor.getAttributes('link').href ?? '')
    setLinkError('')
    setLink({ id: captureRange(editor, { from, to }), ...menuPosition(editor, from) })
    setOverlay('link')
  }
  useImperativeHandle(ref, () => ({ openLink }))
  const closeLink = (focus = true) => {
    if (link) forgetRange(editor, link.id)
    setLink(null); setOverlay('none')
    if (focus && enabled && !editor.isDestroyed) editor.commands.focus()
  }
  const applyLink = (remove = false) => {
    const range = link && resolveRange(editor, link.id)
    if (!range || !enabled || !editor.isEditable) { closeLink(false); return }
    const value = href.trim()
    if (!remove && (!value || /^(?:javascript|vbscript|data|file):/i.test(value) || /[\u0000-\u001f]/.test(value))) { setLinkError(uiText("请输入有效的 https:// 地址、站内相对路径或锚点。", "Enter a valid https:// URL, relative site path or anchor.")); return }
    const chain = editor.chain().focus().setTextSelection(range)
    if (remove) chain.unsetLink().run()
    else if (range.from === range.to && !editor.isActive('link')) chain.insertContent({ type: 'text', text: value, marks: [{ type: 'link', attrs: { href: value } }] }).run()
    else chain.setLink({ href: value }).run()
    closeLink()
  }
  const slashOpen = useCallback((open: boolean) => setOverlay(previous => open ? 'slash' : previous === 'slash' ? 'none' : previous), [])
  const blockOpen = useCallback((open: boolean) => setOverlay(previous => open ? 'block' : previous === 'block' ? 'none' : previous), [])
  const dragging = useCallback((open: boolean) => setOverlay(previous => open ? 'drag' : previous === 'drag' ? 'none' : previous), [])
  useEffect(() => { onOverlayChange(overlay !== 'none') }, [overlay, onOverlayChange])
  useEffect(() => {
    const update = () => render(value => value + 1)
    editor.on('transaction', update); editor.on('selectionUpdate', update)
    return () => { editor.off('transaction', update); editor.off('selectionUpdate', update) }
  }, [editor])
  useEffect(() => { if (!enabled) { closeLink(false); setOverlay('none') } }, [enabled])
  useEffect(() => { if (link) input.current?.focus() }, [link])
  useEffect(() => {
    if (!link) return
    const outside = (event: PointerEvent) => { if (!linkForm.current?.contains(event.target as Node)) closeLink(false) }
    document.addEventListener('pointerdown', outside)
    return () => document.removeEventListener('pointerdown', outside)
  }, [link])
  const shouldShow = useCallback(() => enabled && editor.isEditable && overlay === 'none' && !editor.view.composing && editor.state.selection instanceof TextSelection && !editor.state.selection.empty && !!editor.state.doc.textBetween(editor.state.selection.from, editor.state.selection.to).trim() && (editor.view.hasFocus() || !!document.activeElement?.closest('.wo-text-menu')), [editor, enabled, overlay])
  return <>
    <BubbleMenu editor={editor} pluginKey="manual-text-menu" shouldShow={shouldShow} updateDelay={0} options={textMenuOptions} className="wo-text-menu wo-floating-menu" role="toolbar" aria-label={uiText("选中文字格式", "Selected text formatting")} onMouseDown={event => event.preventDefault()}>
      <button type="button" aria-label={uiText("选区加粗", "Bold selection")} aria-pressed={editor.isActive('bold')} disabled={!enabled} onClick={() => editor.isEditable && editor.chain().focus().toggleBold().run()}><strong>B</strong></button>
      <button type="button" aria-label={uiText("选区斜体", "Italic selection")} aria-pressed={editor.isActive('italic')} disabled={!enabled} onClick={() => editor.isEditable && editor.chain().focus().toggleItalic().run()}><em>I</em></button>
      <button type="button" aria-label={uiText("选区删除线", "Strikethrough selection")} aria-pressed={editor.isActive('strike')} disabled={!enabled} onClick={() => editor.isEditable && editor.chain().focus().toggleStrike().run()}>S̶</button>
      <button type="button" aria-label={uiText("选区行内代码", "Inline code selection")} aria-pressed={editor.isActive('code')} disabled={!enabled} onClick={() => editor.isEditable && editor.chain().focus().toggleCode().run()}>&lt;/&gt;</button>
      <button type="button" aria-label={uiText("选区链接", "Link selection")} aria-pressed={editor.isActive('link')} disabled={!enabled} onClick={openLink}>{uiText("链接", "Link")}</button>
    </BubbleMenu>
    <SlashMenu editor={editor} enabled={enabled && !['link', 'block', 'drag'].includes(overlay)} onOpen={slashOpen} onUpload={onUpload} />
    <BlockControls editor={editor} enabled={enabled && !['link', 'slash'].includes(overlay)} onOpen={blockOpen} onDragging={dragging} onUpload={onUpload} />
    {link && enabled ? <form ref={linkForm} role="dialog" aria-label={uiText("编辑链接", "Edit link")} className="wo-link-popover wo-floating-menu" style={{ left: link.left, top: link.top }} onSubmit={event => { event.preventDefault(); applyLink() }} onKeyDown={event => { if (event.key === 'Escape' && !event.nativeEvent.isComposing) { event.stopPropagation(); event.preventDefault(); closeLink() } }}>
      <label>{uiText("链接地址", "Link URL")}<input ref={input} aria-label={uiText("链接地址", "Link URL")} value={href} placeholder={uiText("https:// 或站内相对路径", "https:// or relative site path")} onChange={event => setHref(event.target.value)} /></label>
      {linkError ? <span role="alert" className="wb-error">{linkError}</span> : null}
      <div><button type="submit">{uiText("应用", "Apply")}</button><button type="button" onClick={() => applyLink(true)}>{uiText("移除链接", "Remove link")}</button><button type="button" onClick={() => closeLink()}>{uiText("取消", "Cancel")}</button></div>
    </form> : null}
  </>
})
