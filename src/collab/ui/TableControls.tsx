import { useEffect, useState } from 'react'
import { useEditorState, type Editor } from '@tiptap/react'
import { selectedRect, cellAround, CellSelection } from '@tiptap/pm/tables'
import { Extension } from '@tiptap/core'
import { Plugin } from '@tiptap/pm/state'
import { Decoration, DecorationSet } from '@tiptap/pm/view'
import { Icon, type IconName } from './icons'
import { minColumnWidth, maxColumnWidth } from '../table-extensions'
import { AlignmentTools, alignmentNode } from './AlignmentTools'
import { maxImageDimension } from '../../core/content/manual-layout.mjs'
import './table-controls.css'

export const ActiveCell = Extension.create({
  name: 'workbenchActiveCell',
  addProseMirrorPlugins() {
    return [new Plugin({ props: { decorations: ({ doc, selection }) => {
      const cell = selection instanceof CellSelection ? selection.$headCell : cellAround(selection.$head)
      return cell?.nodeAfter ? DecorationSet.create(doc, [Decoration.node(cell.pos, cell.pos + cell.nodeAfter.nodeSize, { 'data-active-cell': '' })]) : null
    } } })]
  },
})
function column(editor: Editor) {
  const rect = selectedRect(editor.state)
  const offset = rect.map.map[rect.top * rect.map.width + rect.left]
  const stored = rect.table.nodeAt(offset)?.attrs.colwidth?.[rect.left - rect.map.findCell(offset).left]
  return { ...rect, stored: Number(stored) || 0 }
}
function applyWidth(editor: Editor, width: number) {
  if (!editor.isEditable || !editor.isActive('table') || !Number.isInteger(width) || width < minColumnWidth || width > maxColumnWidth) return
  const { table, tableStart, map, left } = column(editor), { tr } = editor.state
  // A rowspan addresses the same cell more than once; a colspan owns one width per physical column.
  const offsets = new Set(Array.from({ length: map.height }, (_, row) => map.map[row * map.width + left]))
  for (const pos of offsets) {
    const cell = table.nodeAt(pos)!, widths = [...(cell.attrs.colwidth || Array(cell.attrs.colspan).fill(0))]
    widths[left - map.findCell(pos).left] = width
    tr.setNodeAttribute(tableStart + pos, 'colwidth', widths)
  }
  editor.view.dispatch(tr); editor.view.focus()
}
export function TableControls({ editor }: { editor: Editor }) {
  const state = useEditorState({ editor, selector: ({ editor: e }) => {
    if (!e.isActive('table')) return null
    const r = column(e)
    return { start: r.tableStart, col: r.left, width: r.stored, align: r.table.attrs.align, merge: e.can().mergeCells(), split: e.can().splitCell() }
  } })
  const [value, setValue] = useState('')
  useEffect(() => {
    if (!state) return
    const wrapper = editor.view.nodeDOM(state.start - 1)
    const el = wrapper instanceof Element ? wrapper.querySelectorAll('col')[state.col] : null
    const read = () => setValue(String(state.width || Math.round(el?.getBoundingClientRect().width || 120)))
    read()
    if (!state.width && el) { const observer = new ResizeObserver(read); observer.observe(el); return () => observer.disconnect() }
  }, [editor, state?.start, state?.col, state?.width])
  if (!state) return null
  const run = () => editor.chain().focus()
  const button = (name: IconName, label: string, action: () => unknown, disabled = false) => <button type="button" className="icon-button" title={label} aria-label={label} disabled={disabled} onMouseDown={e => e.preventDefault()} onClick={action}><Icon name={name} /></button>
  return <div className="chapter-table-controls" role="group" aria-label="表格操作">
    <span className="context-label"><Icon name="table" />表格</span>
    <form className="width-form" onSubmit={e => { e.preventDefault(); applyWidth(editor, Number(value)) }}>
      <label>第 {state.col + 1} 列<span className="width-input"><input aria-label="列宽" title="列宽，32–2000 像素" type="number" min={minColumnWidth} max={maxColumnWidth} step="1" required value={value} onChange={e => setValue(e.target.value)} /><span>px</span></span></label>
      <button type="submit" className="icon-button" aria-label="应用列宽" title="应用列宽（Enter）"><Icon name="check" /></button>
    </form>
    <span className="control-group"><AlignmentTools editor={editor} /></span>
    <span className="control-group">{button('rowAdd', '下方插行', () => run().addRowAfter().run())}{button('rowRemove', '删除行', () => run().deleteRow().run())}
      {button('columnAdd', '右侧插列', () => run().addColumnAfter().run())}{button('columnRemove', '删除列', () => run().deleteColumn().run())}</span>
    <span className="control-group">{button('header', '切换表头', () => run().toggleHeaderRow().run())}
      {button('merge', '合并单元格', () => run().mergeCells().run(), !state.merge)}{button('split', '拆分单元格', () => run().splitCell().run(), !state.split)}</span>
  </div>
}
export function ImageControls({ editor }: { editor: Editor }) {
  const image = useEditorState({ editor, selector: ({ editor }) => {
    const target = alignmentNode(editor, true)
    if (!target) return null
    const { blockId, width } = editor.state.doc.nodeAt(target.pos)!.attrs
    return { ...target, blockId, width: String(width ?? '') }
  } })
  if (!image) return null
  const apply = (input: HTMLInputElement) => {
    if (!input.validity.valid) { input.value = input.defaultValue; return }
    if (input.value === input.defaultValue) return
    const target = alignmentNode(editor, true)
    if (!editor.isEditable || !target || target.pos !== image.pos) return
    const { blockId, width: saved } = editor.state.doc.nodeAt(target.pos)!.attrs
    const value = input.value === '' ? null : input.valueAsNumber
    if (blockId !== image.blockId || String(saved ?? '') !== image.width || value === (saved == null ? null : Number(saved))) return
    // Editing sets a width only; an unchanged legacy width retains its height metadata.
    const { tr } = editor.state
    editor.view.dispatch(tr.setNodeAttribute(target.pos, 'width', value).setNodeAttribute(target.pos, 'height', null))
  }
  return <div role="group" aria-label="图片设置" className="image-controls">
    <label className="width-form">宽度<span className="width-input"><input key={JSON.stringify([image.blockId, image.pos, image.width])}
      aria-label="图片宽度像素" title={`图片宽度，1–${maxImageDimension} 像素；留空恢复自动`} type="number" min={1} max={maxImageDimension} step={1}
      defaultValue={image.width} onBlur={e => apply(e.currentTarget)} onKeyDown={e => {
        if (e.key !== 'Enter') return
        e.preventDefault()
        if (e.currentTarget.reportValidity()) { apply(e.currentTarget); e.currentTarget.blur() }
      }} /><span>px</span></span></label>
    <span className="context-label">图片对齐</span><AlignmentTools editor={editor} image />
  </div>
}
