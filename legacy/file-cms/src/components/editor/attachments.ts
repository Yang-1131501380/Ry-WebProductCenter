import { adminText as uiText } from '../../lib/locale'
import { Node, type JSONContent } from '@tiptap/core'
import { closeHistory } from '@tiptap/pm/history'
import { NodeSelection } from '@tiptap/pm/state'
import { formatBytes } from '../../../../shared/content/file-support.mjs'

export function uploadFilename(file: File, _directory: string): File {
  return file
}

function decodedPath(value: string) {
  try { return decodeURIComponent(value.split(/[?#]/)[0]) } catch { return value.split(/[?#]/)[0] }
}

export function attachmentAsset(href: string, assets: Record<string, any>[], directory: string) {
  const pathname = decodedPath(href)
  const registered = assets.find(asset => asset.url && decodedPath(asset.url) === pathname || href === `/api/editor/assets/asset:${asset.id}`)
  if (registered) return registered
  const chapterFolder = /^(?:zh-CN|en)\/(?:products|shared)\//.test(directory) ? 'chapters' : directory.startsWith('en/') ? 'Chapters' : '章节'
  for (const base of [`${directory}/${chapterFolder}`, directory]) {
    const parts: string[] = []
    for (const part of `${base}/${pathname}`.split('/')) {
      if (!part || part === '.') continue
      if (part === '..') parts.pop(); else parts.push(part)
    }
    const candidates = assets.filter(asset => decodedPath(String(asset.source ?? '')) === `content/${parts.join('/')}`)
    const asset = candidates.find(asset => asset.locale === (directory.startsWith('en/') ? 'en' : 'zh-CN')) ?? candidates[0]
    if (asset) return asset
  }
  return undefined
}

export function isAttachmentLink(href: string, assets: Record<string, any>[], directory: string) {
  if (!href || /^(?:[a-z][a-z\d+.-]*:|#|\/\/)/i.test(href)) return false
  const pathname = decodedPath(href)
  return !!attachmentAsset(href, assets, directory) || /^(?:(?:\.\.\/|\.\/)?Assets\/|\/attachments\/|\/api\/editor\/assets\/asset:)/i.test(pathname)
    || /\.(?:pdf|docx?|xlsx?|pptx?|txt|csv|zip|7z|rar|tar|gz|step|stp|stl|iges|igs|exe|bin)$/i.test(pathname)
}

export function attachmentAttributes(href: string, name: string, assets: Record<string, any>[], directory: string) {
  const asset = attachmentAsset(href, assets, directory)
  const filename = asset?.filename || decodedPath(asset?.source || href).split('/').at(-1) || name
  return {
    href, name, filename,
    fileType: filename.includes('.') ? filename.split('.').at(-1)!.toUpperCase() : uiText("文件", "File"),
    size: typeof asset?.size === 'number' ? asset.size : null,
    displayHref: asset?.preview || (asset?.id && !asset.resourceDelivery ? `/api/editor/assets/asset:${asset.id}` : href)
  }
}

// Cards are an editing view of ordinary Markdown links. Keep the original
// label nodes so older links with emphasis and titles still round-trip.
export function hydrateAttachments(document: Record<string, any>, assets: Record<string, any>[], directory: string) {
  const visit = (parent: Record<string, any>) => {
    if (!parent.content) return
    const content: JSONContent[] = []
    for (let index = 0; index < parent.content.length; index++) {
      const child = parent.content[index]
      const link = child.type === 'text' && child.marks?.find((mark: JSONContent) => mark.type === 'link')
      if (link && isAttachmentLink(link.attrs.href, assets, directory)) {
        const label: JSONContent[] = []
        let next = child
        while (next?.type === 'text' && next.marks?.some((mark: JSONContent) => mark.type === 'link' && mark.attrs?.href === link.attrs.href && mark.attrs?.title === link.attrs.title)) {
          label.push({ ...next, marks: next.marks.filter((mark: JSONContent) => mark.type !== 'link') })
          next = parent.content[++index]
        }
        index--
        const name = label.map(part => part.text ?? '').join('')
        content.push({ type: 'attachment', attrs: { ...attachmentAttributes(link.attrs.href, name, assets, directory), title: link.attrs.title ?? null, label } })
      } else {
        visit(child)
        content.push(child)
      }
    }
    parent.content = content
  }
  visit(document)
  return document
}

export const ManualAttachment = Node.create({
  name: 'attachment', inline: true, group: 'inline', atom: true, draggable: true,
  addAttributes() {
    return Object.fromEntries(['href', 'name', 'title', 'label', 'filename', 'fileType', 'size', 'displayHref'].map(name => [name, { default: null, rendered: false }]))
  },
  parseHTML: () => [{ tag: 'span[data-attachment-card]', getAttrs: element => {
    const card = element as HTMLElement
    let label = null
    try { label = JSON.parse(card.dataset.label || 'null') } catch { /* Plain pasted labels remain valid. */ }
    return { href: card.dataset.href, name: card.dataset.name, title: card.dataset.title ?? null, label }
  } }],
  renderHTML: ({ node }) => ['span', { 'data-attachment-card': '', 'data-href': node.attrs.href, 'data-name': node.attrs.name, 'data-title': node.attrs.title, 'data-label': JSON.stringify(node.attrs.label) }, node.attrs.name],
  addNodeView() {
    return ({ node: initial, editor, getPos }) => {
      let node = initial
      const dom = document.createElement('span')
      dom.className = 'wo-attachment-card'
      dom.contentEditable = 'false'
      dom.dataset.attachmentCard = ''
      dom.setAttribute('role', 'group')
      const select = () => {
        const position = getPos()
        if (typeof position !== 'number') return
        editor.view.dispatch(editor.state.tr.setSelection(NodeSelection.create(editor.state.doc, position)))
        editor.view.focus()
      }
      const render = () => {
        const attrs = node.attrs
        dom.dataset.href = attrs.href
        dom.setAttribute('aria-label', uiText(`附件：${attrs.name}`, `Attachment: ${attrs.name}`))
        dom.replaceChildren()
        const grip = document.createElement('span')
        grip.className = 'wo-attachment-grip'; grip.textContent = '⠿'; grip.title = uiText("拖动附件卡片调整位置", "Drag the attachment card to move it")
        grip.addEventListener('mousedown', select)
        const badge = document.createElement('span')
        badge.className = 'wo-attachment-type'; badge.textContent = attrs.fileType || uiText("文件", "File")
        const description = document.createElement('span')
        description.className = 'wo-attachment-description'
        const name = document.createElement('strong')
        name.textContent = attrs.name; name.title = attrs.filename || attrs.name
        const meta = document.createElement('small')
        meta.textContent = `${attrs.filename && attrs.filename !== attrs.name ? `${attrs.filename} · ` : ''}${attrs.fileType || uiText("文件", "File")}${typeof attrs.size === 'number' ? ` · ${formatBytes(attrs.size)}` : ''}`
        description.append(name, meta)
        const actions = document.createElement('span')
        actions.className = 'wo-attachment-actions'
        for (const [label, download] of [[uiText("查看", "View"), false], [uiText("下载", "Download"), true]] as const) {
          const anchor = document.createElement('a')
          anchor.textContent = label
          const href = attrs.displayHref || attrs.href || ''
          anchor.href = /^(?:javascript|vbscript|data|file):/i.test(href.trim()) ? '#' : href
          if (download) anchor.download = attrs.filename || attrs.name
          else { anchor.target = '_blank'; anchor.rel = 'noopener' }
          actions.append(anchor)
        }
        const replace = document.createElement('button')
        replace.type = 'button'; replace.textContent = uiText("替换", "Replace"); replace.dataset.attachmentEdit = ''
        replace.addEventListener('click', () => {
          if (!editor.isEditable) return
          select()
          dom.dispatchEvent(new CustomEvent('manual-attachment-replace', { bubbles: true }))
        })
        const remove = document.createElement('button')
        remove.type = 'button'; remove.textContent = uiText("删除引用", "Remove reference"); remove.dataset.attachmentEdit = ''
        remove.title = uiText("只删除正文引用，保留实体文件", "Remove the content reference and keep the file")
        remove.addEventListener('click', () => {
          const position = getPos()
          if (!editor.isEditable || typeof position !== 'number') return
          editor.view.dispatch(closeHistory(editor.state.tr.delete(position, position + node.nodeSize)))
          editor.view.dispatch(closeHistory(editor.state.tr))
          editor.view.focus()
        })
        actions.append(replace, remove)
        dom.append(grip, badge, description, actions)
      }
      dom.addEventListener('click', event => { if (!(event.target as Element).closest('a,button')) select() })
      render()
      return {
        dom,
        update(next) { if (next.type !== node.type) return false; node = next; render(); return true },
        selectNode() { dom.classList.add('is-selected') },
        deselectNode() { dom.classList.remove('is-selected') },
        stopEvent: event => !!(event.target as Element).closest('a,button'),
        ignoreMutation: () => true
      }
    }
  }
})
