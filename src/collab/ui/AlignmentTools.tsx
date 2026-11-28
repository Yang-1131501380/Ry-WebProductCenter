import { NodeSelection } from '@tiptap/pm/state'
import type { Editor } from '@tiptap/core'
import { Icon } from './icons'

export function alignmentNode(editor: Editor, image: boolean) {
  const selection = editor.state.selection
  if (image) {
    if (!(selection instanceof NodeSelection)) return null
    const { node, from } = selection
    return node.type.name === 'inlineResource' || (node.type.name === 'resourceBlock' && node.attrs.kind === 'media')
      ? { pos: from, align: node.attrs.align } : null
  }
  for (let depth = selection.$from.depth; depth > 0; depth--) {
    const node = selection.$from.node(depth)
    if (node.type.name === 'table') return { pos: selection.$from.before(depth), align: node.attrs.align }
  }
  return null
}

export function AlignmentTools({ editor, image = false }: { editor: Editor; image?: boolean }) {
  const target = alignmentNode(editor, image)
  if (!target) return null
  return <>{([
    ['left', '左对齐', 'alignLeft'], ['center', '居中', 'alignCenter'], ['right', '右对齐', 'alignRight'],
  ] as const).map(([align, name, icon]) => {
    const label = (image ? '图片' : '表格') + name
    return <button key={align} type="button" className="icon-button" title={label} aria-label={label}
      aria-pressed={(target.align || 'left') === align} onMouseDown={event => event.preventDefault()} onClick={() => {
        const current = alignmentNode(editor, image)
        if (current) editor.chain().focus().command(({ tr }) => { tr.setNodeAttribute(current.pos, 'align', align); return true }).run()
      }}><Icon name={icon} /></button>
  })}</>
}
