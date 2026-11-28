import { Extension } from '@tiptap/core'
import type { Node as ProseMirrorNode } from '@tiptap/pm/model'
import { Plugin, PluginKey } from '@tiptap/pm/state'
import { Decoration, DecorationSet } from '@tiptap/pm/view'
import { attachmentPreviewUrl, videoLink } from './attachment-links.ts'

export const videoPreviewKey = new PluginKey<{ origin?: string; decorations: DecorationSet }>('attachmentVideoPreview')

function videoDecorations(doc: ProseMirrorNode, origin?: string) {
  const widgets: Decoration[] = []
  doc.descendants((block, pos) => {
    if (block.type.name !== 'table' && block.type.name !== 'paragraph') return
    const videos = new Map<string, { src: string; filename: string; preview: string }>()
    block.descendants(node => {
      if (!node.isText) return
      for (const mark of node.marks) {
        if (mark.type.name !== 'link' || mark.attrs.chapterTarget) continue
        const href = String(mark.attrs.href || '')
        const video = videoLink(href, node.text || '', origin)
        const preview = video && attachmentPreviewUrl(href, video.filename)
        if (video && preview) videos.set(video.src, { ...video, preview })
      }
    })
    if (videos.size) widgets.push(Decoration.widget(pos + block.nodeSize, view => {
      const dom = view.dom.ownerDocument
      const strip = dom.createElement('div')
      strip.className = 'attachment-video-strip'
      strip.style.cssText = 'display:grid;gap:.5rem;margin:.5rem 0 1rem'
      for (const { src, filename, preview } of videos.values()) {
        const row = dom.createElement('div'), player = dom.createElement('video'), link = dom.createElement('a')
        player.style.cssText = 'display:block;max-width:100%;max-height:240px'
        player.controls = true
        player.preload = 'metadata'
        player.playsInline = true
        player.setAttribute('aria-label', filename)
        player.src = src
        link.href = preview
        link.target = '_blank'
        link.rel = 'noopener noreferrer'
        link.textContent = `在线预览 · ${filename}`
        row.append(player, link)
        strip.append(row)
      }
      return strip
    }, { side: -1, key: JSON.stringify([...videos.values()]), stopEvent: () => true, ignoreSelection: true }))
    // A table owns all its linked videos: never insert widgets into its cells.
    return false
  })
  return DecorationSet.create(doc, widgets)
}

export const InlineVideoPreview = Extension.create({
  name: 'inlineAttachmentVideoPreview',
  addProseMirrorPlugins() {
    return [new Plugin<{ origin?: string; decorations: DecorationSet }>({
      key: videoPreviewKey,
      state: {
        init: (_, state) => ({ decorations: videoDecorations(state.doc) }),
        apply(tr, previous) {
          const origin = (tr.getMeta(videoPreviewKey) as string | undefined) ?? previous.origin
          return tr.docChanged || origin !== previous.origin ? { origin, decorations: videoDecorations(tr.doc, origin) } : previous
        },
      },
      props: { decorations: state => videoPreviewKey.getState(state)?.decorations },
    })]
  },
})
