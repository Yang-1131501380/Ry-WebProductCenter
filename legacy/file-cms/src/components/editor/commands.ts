import { adminText as uiText } from '../../lib/locale'
import { closeHistory } from '@tiptap/pm/history'
import type { Editor } from '@tiptap/core'
import type { EditorRange } from './transactions'
export type InsertId = 'paragraph' | 'h1' | 'h2' | 'h3' | 'bulletList' | 'orderedList' | 'blockquote' | 'codeBlock' | 'table' | 'image' | 'attachment'
export const insertCommands: { id: InsertId; label: string; keywords: string }[] = [
  { id: 'paragraph', label: uiText("段落", "Paragraph"), keywords: uiText("正文 text paragraph", "body text paragraph") },
  { id: 'h1', label: uiText("标题 1", "Heading 1"), keywords: uiText("heading title h1 一级", "heading title h1 level one") },
  { id: 'h2', label: uiText("标题 2", "Heading 2"), keywords: uiText("heading title h2 二级", "heading title h2 level two") },
  { id: 'h3', label: uiText("标题 3", "Heading 3"), keywords: uiText("heading title h3 三级", "heading title h3 level three") },
  { id: 'bulletList', label: uiText("无序列表", "Bullet list"), keywords: 'bullet list' },
  { id: 'orderedList', label: uiText("有序列表", "Numbered list"), keywords: 'number list' },
  { id: 'blockquote', label: uiText("引用", "Quote"), keywords: 'quote' },
  { id: 'codeBlock', label: uiText("代码块", "Code block"), keywords: 'code' },
  { id: 'table', label: uiText("表格", "Table"), keywords: 'table' },
  { id: 'image', label: uiText("图片", "Image"), keywords: 'image photo upload' },
  { id: 'attachment', label: uiText("附件", "Attachment"), keywords: 'file attachment upload' }
]
export type UploadPicker = (kind: 'image' | 'attachment', range?: EditorRange, replace?: boolean) => void
export function insertCommand(editor: Editor, id: InsertId, range: EditorRange, upload: UploadPicker) {
  if (!editor.isEditable) return false
  if (id === 'image' || id === 'attachment') { upload(id, range); return true }
  const chain = editor.chain().focus().command(({ tr }) => { closeHistory(tr); return true }).deleteRange(range)
  switch (id) {
    case 'paragraph': return chain.setParagraph().run()
    case 'h1': case 'h2': case 'h3': return chain.setHeading({ level: Number(id[1]) as 1 | 2 | 3 }).run()
    case 'bulletList': return chain.toggleBulletList().run()
    case 'orderedList': return chain.toggleOrderedList().run()
    case 'blockquote': return chain.setBlockquote().run()
    case 'codeBlock': return chain.setCodeBlock().run()
    case 'table': return chain.insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run()
  }
}
export function slashMatch(editor: Editor) {
  const { selection } = editor.state
  const { $from } = selection
  if (!editor.isEditable || !selection.empty || $from.depth !== 1 || $from.parent.type.name !== 'paragraph' || $from.marks().some(mark => mark.type.name === 'link')) return null
  const prefix = $from.parent.textBetween(0, $from.parentOffset, '\n', '\ufffc')
  if (!/^\/[^/\n\ufffc]*$/.test(prefix) || prefix.includes('  ')) return null
  return { from: $from.start(), to: selection.from, query: prefix.slice(1) }
}
export function menuPosition(editor: Editor, position: number) {
  const rect = editor.view.coordsAtPos(position)
  return { left: Math.max(10, Math.min(window.innerWidth - 270, rect.left)), top: Math.max(8, Math.min(window.innerHeight - 330, rect.bottom + 8)) }
}
