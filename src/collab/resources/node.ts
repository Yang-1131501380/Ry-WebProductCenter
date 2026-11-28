import { Node } from '@tiptap/core'
import { isVideoFile } from '../../core/content/file-support.mjs'
import { imageSizeAttributes } from '../../core/content/manual-layout.mjs'
import { resourceNodeName } from './model.ts'

// External HTML is never trusted to supply a resource identity. A pasted
// resource gets a new occurrence ID; references may still share one object.
export const ResourceBlock = Node.create({
  name: resourceNodeName,
  group: 'block',
  atom: true,
  selectable: true,
  addAttributes() {
    return {
      blockId: { default: null, parseHTML: () => crypto.randomUUID() },
      resourceId: { default: null },
      filename: { default: '' },
      kind: { default: 'attachment' },
      align: { default: null, renderHTML: a => a.align ? { 'data-align': a.align } : {} },
      width: { default: null, rendered: false, parseHTML: el => el.querySelector('img')?.getAttribute('width') ?? null },
      height: { default: null, rendered: false, parseHTML: el => el.querySelector('img')?.getAttribute('height') ?? null },
    }
  },
  parseHTML() {
    return [{ tag: 'figure[data-collab-resource]' }]
  },
  renderHTML({ node, HTMLAttributes }) {
    const url = `/api/resources/${encodeURIComponent(node.attrs.resourceId)}`
    const video = node.attrs.kind === 'attachment' && isVideoFile(String(node.attrs.filename))
    const figure = { ...HTMLAttributes, 'data-collab-resource': '', contenteditable: 'false' }
    if (node.attrs.kind === 'media') {
      const { width, height, align, filename } = node.attrs
      return ['figure', { ...figure, 'data-collab-image': '' }, ['img', {
        src: url, alt: filename, class: 'manual-image', 'data-align': align, ...imageSizeAttributes({ width, height }),
      }]]
    }
    return [
      'figure',
      figure,
      ...(video ? [['video', { src: url, controls: 'controls', preload: 'metadata', playsinline: 'playsinline', style: 'display:block;max-width:100%;max-height:320px' }]] : []),
      [
        'figcaption',
        {},
        video ? '视频 · ' : '附件 · ',
        [
          'a',
          { href: url, target: '_blank', rel: 'noopener noreferrer' },
          String(node.attrs.filename),
        ],
      ],
    ]
  },
})

