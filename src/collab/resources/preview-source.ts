import { isIP } from 'node:net'
import { localDownloadPath } from '../../core/content/collab-paths.mjs'
import { attachmentTarget, legacyAttachmentHost } from './attachment-links.ts'

function httpsOrigin(value: string | undefined) {
  try {
    const url = new URL(value || '')
    if (url.protocol === 'https:' && !url.username && !url.password && !url.port && !isIP(url.hostname) && !url.hostname.includes(':') && url.hostname.includes('.')) return url.origin
  } catch { /* An unset or malformed deployment URL is not an allowed source. */ }
  return null
}

export function previewSources() {
  const qiniu = httpsOrigin(process.env.COLLAB_QINIU_PUBLIC_BASE)
  return { qiniuHost: qiniu ? new URL(qiniu).hostname : undefined, publicOrigin: httpsOrigin(process.env.COLLAB_PUBLIC_ORIGIN || 'https://www.ruirobot.cn') }
}

export function externalPreviewSource(href: string) {
  const target = attachmentTarget(href)
  if (!target) return null
  if (target.resourceId) return { resourceId: target.resourceId } as const
  if (target.local) {
    const { publicOrigin } = previewSources()
    // Only file paths under the downloads mount, never another collab endpoint.
    if (!publicOrigin || !target.download || !target.filename || /%(?:2f|5c|25|00)/i.test(href)) return null
    let digest: string | undefined
    try { digest = localDownloadPath(target.url.pathname.replace(/^\/downloads\//, '/docs/downloads/'))?.digest } catch { /* Non-canonical legacy download path. */ }
    return { href: new URL(target.url.pathname + target.url.search, publicOrigin).href, filename: target.filename, digest } as const
  }
  const { url } = target
  const configured = httpsOrigin(process.env.COLLAB_QINIU_PUBLIC_BASE)
  if (url.protocol !== 'https:' || url.port || (url.hostname !== legacyAttachmentHost && url.origin !== configured)) return null
  url.hash = ''
  return { href: url.href, filename: target.filename } as const
}
