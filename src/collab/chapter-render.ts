import type { JSONContent } from '@tiptap/core'
export { renderChapterMarkdown, renderChapterPage } from '../core/content/chapter-render.mjs'

export const resourceKind = (node: JSONContent) => node.type === 'inlineResource' ? 'media' : node.attrs?.kind
export const isResource = (node: JSONContent) => node.type === 'resourceBlock' || node.type === 'inlineResource'

export function exportResource(node: JSONContent, url: string, filename: string): JSONContent {
  if (node.type === 'inlineResource') return { type: 'image', attrs: { ...node.attrs, src: url }, marks: node.marks }
  return {
    type: 'paragraph',
    content: resourceKind(node) === 'media' ? [{ type: 'image', attrs: { src: url, alt: filename, align: node.attrs?.align, width: node.attrs?.width, height: node.attrs?.height } }]
      : [{ type: 'text', text: filename, marks: [{ type: 'link', attrs: { href: url } }] }],
  }
}
