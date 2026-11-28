import { isVideoFile, previewFormat } from '../../core/content/file-support.mjs'

export const legacyAttachmentHost = 'img.ruiyanrobot.com'
const resourcePath = /^\/api\/resources\/([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})$/
const downloads = /^\/(?:docs\/)?downloads\//
const extraText = /\.(?:csv|tsv|ini|cfg|conf|log|ya?ml|toml|js|mjs|ts|tsx|jsx|css|html?|sql|java|cs|rs|go|ps1|bat|cmake)$/i
const extraAttachment = /\.(?:doc|xls|pptx?|bin|exe|msi|dll|dmg|iso|apk|deb|rpm|dwg|dxf|stl|obj|hex|elf)$/i

export function attachmentFormat(filename: string) {
  return extraText.test(filename) ? { kind: 'text' } : previewFormat(filename)
}

export function attachmentTarget(href: string) {
  if (!href || href.includes('\\') || href.startsWith('//') || Array.from(href).some(ch => ch.charCodeAt(0) <= 32 || ch.charCodeAt(0) === 127)) return null
  const local = href.startsWith('/')
  if (!local && !/^https?:\/\//i.test(href)) return null
  try {
    const url = new URL(href, 'https://collab.invalid')
    if (url.username || url.password) return null
    const pathname = url.pathname
    const filename = decodeURIComponent(pathname.split('/').pop() || '')
    return { url, local, filename, resourceId: local ? resourcePath.exec(pathname)?.[1] : undefined, download: local && downloads.test(pathname) }
  } catch { return null }
}

export function isAttachmentLink(href: string, qiniuHost?: string) {
  const target = attachmentTarget(href)
  return Boolean(target && (target.resourceId || target.download || (!target.local && [legacyAttachmentHost, qiniuHost].includes(target.url.hostname)) ||
    (target.filename.includes('.') && (attachmentFormat(target.filename).kind !== 'binary' || extraAttachment.test(target.filename)))))
}

export function isPreviewAttachmentSource(href: string, qiniuHost?: string) {
  const target = attachmentTarget(href)
  if (!target) return false
  if (target.local) return Boolean(target.resourceId || target.download)
  return target.url.protocol === 'https:' && !target.url.port && [legacyAttachmentHost, qiniuHost].includes(target.url.hostname)
}

export function replacementLinkText(original: string, filename: string) {
  return /^[^/\\\r\n]+\.(?:[a-z][a-z\d]{0,11}|7z)$/i.test(original.trim()) ? filename : original
}

export function attachmentPreviewUrl(href: string, name = '') {
  const target = attachmentTarget(href)
  if (!target) return null
  if (target.resourceId) return `/api/resources/${target.resourceId}/preview`
  const params = new URLSearchParams({ url: href })
  if (name && name !== target.filename) params.set('name', name)
  return `/api/preview?${params}`
}

export function videoLink(href: string, name: string, publicOrigin?: string) {
  const target = attachmentTarget(href)
  if (!target) return null
  const filename = isVideoFile(target.filename) ? target.filename : target.resourceId && isVideoFile(name) ? name : ''
  if (!filename) return null
  if (target.resourceId) return { filename, src: `/api/resources/${target.resourceId}` }
  if (target.download && publicOrigin) return { filename, src: new URL(target.url.pathname + target.url.search, publicOrigin).href }
  if (!target.local && target.url.protocol === 'https:') return { filename, src: target.url.href }
  return null
}
