import { getSchema, Extension, Node } from '@tiptap/core'
import StarterKit from '@tiptap/starter-kit'
import Highlight from '@tiptap/extension-highlight'
import { tableExtensions } from './table-extensions.ts'
import { ResourceBlock } from './resources/node.ts'
import { imageSizeAttributes } from '../core/content/manual-layout.mjs'

const parseTextAlign = (element: HTMLElement) => element.style.textAlign || null
const textAlignment = (value: unknown) =>
  typeof value === 'string' && ['left', 'center', 'right'].includes(value) ? { style: `text-align:${value}` } : {}

const ImportAttributes = Extension.create({
  name: 'importAttributes',
  addGlobalAttributes() {
    return [
      { types: ['heading'], attributes: { anchor: { default: null, renderHTML: a => a.anchor ? { id: a.anchor } : {} } } },
      { types: ['paragraph', 'heading'], attributes: { textAlign: { default: null, parseHTML: parseTextAlign, renderHTML: a => textAlignment(a.textAlign) } } },
      { types: ['link'], attributes: { chapterTarget: { default: null, renderHTML: a => a.chapterTarget ? { 'data-chapter-target': a.chapterTarget } : {} } } },
      { types: ['codeBlock'], attributes: { markdownMeta: { default: null, rendered: false } } },
      { types: ['hardBreak'], attributes: { markdownStyle: { default: null, rendered: false } } },
    ]
  },
})
export const InlineResource = Node.create({
  name: 'inlineResource', group: 'inline', inline: true, atom: true,
  addAttributes() {
    return Object.fromEntries(['resourceId', 'blockId', 'filename', 'alt', 'title', 'width', 'height', 'align'].map(name => [name, { default: null }]))
  },
  renderHTML({ node }) {
    const { resourceId, alt, width, height, title, align } = node.attrs
    return ['img', { src: `/api/resources/${encodeURIComponent(resourceId)}`, alt, title, class: 'manual-image', 'data-align': align, ...imageSizeAttributes({ width, height }) }]
  },
})
export const ManualNote = Node.create({
  name: 'manualNote', group: 'block', content: 'block+',
  addAttributes() { return { title: { default: 'Note' } } },
  renderHTML({ node }) { return ['blockquote', { 'data-manual-note': '', 'data-note-title': node.attrs.title }, 0] },
})
export const editorExtensions = () => [ResourceBlock, InlineResource, ManualNote, ...tableExtensions,
  StarterKit.configure({ undoRedo: false, link: { openOnClick: false } }), Highlight.configure({ multicolor: true }), ImportAttributes]
export const editorSchema = () => getSchema(editorExtensions())
