import { adminText as uiText } from '../../lib/locale'
import type { JSONContent } from '@tiptap/core'
import { DOMParser as EditorDOMParser, type Schema } from '@tiptap/pm/model'
import { normalizeTableHTML } from './table-transfer'

export const isImageFile = (file: File) => /^image\/(png|jpe?g|gif|webp|avif|heic|heif)$/i.test(file.type) || /\.(png|jpe?g|gif|webp|avif|heic|heif)$/i.test(file.name)
export type ImageSource = { src: string; alt: string }
export type ImageTransfer = { images: ImageSource[]; html?: string }
const MAX_IMAGE = 20 * 1024 * 1024
export const IMAGE_IMPORT_HELP = uiText("无法读取网页图片：来源可能需要登录、禁止跨域访问或链接已失效。请在原网页右键「复制图片」后粘贴，或下载图片后拖入；也可截图后粘贴。", "Could not load the web image. Copy and paste the image from the original page, download and drop it here, or paste a screenshot.")

export function readImageTransfer(data: DataTransfer): ImageTransfer | null {
  const html = data.getData('text/html')
  if (html) {
    const document = new DOMParser().parseFromString(html, 'text/html')
    const images = Array.from(document.querySelectorAll('img')).map(image => ({ src: image.getAttribute('src') || image.getAttribute('data-src') || '', alt: image.getAttribute('alt') || '' }))
    if (images.length) return { images, html }
  }
  const uri = data.getData('text/uri-list').split(/\r?\n/).find(line => line.trim() && !line.startsWith('#'))?.trim()
  if (uri && /\.(png|jpe?g|gif|webp|avif)(?:[?#]|$)/i.test(uri)) return { images: [{ src: uri, alt: '' }] }
  return null
}

export async function downloadImage(src: string, signal: AbortSignal): Promise<File> {
  const url = new URL(src, location.href)
  if (!src || !['https:', 'http:', 'blob:', 'data:'].includes(url.protocol)) throw new Error(IMAGE_IMPORT_HELP)
  const response = await fetch(url, { credentials: url.origin === location.origin ? 'same-origin' : 'omit', referrerPolicy: 'no-referrer', signal: AbortSignal.any([signal, AbortSignal.timeout(15000)]) })
  if (!response.ok || !/^image\/(png|jpe?g|gif|webp|avif|heic|heif)(?:;|$)/i.test(response.headers.get('content-type') || '')) throw new Error(IMAGE_IMPORT_HELP)
  if (Number(response.headers.get('content-length')) > MAX_IMAGE) throw new Error(uiText("图片不能超过 20 MiB。", "Images must be no larger than 20 MiB."))
  const reader = response.body?.getReader()
  if (!reader) throw new Error(IMAGE_IMPORT_HELP)
  const chunks: Uint8Array<ArrayBuffer>[] = []
  let size = 0
  try {
    while (true) {
      const { value, done } = await reader.read()
      if (done) break
      size += value.byteLength
      if (size > MAX_IMAGE) { await reader.cancel(); throw new Error(uiText("图片不能超过 20 MiB。", "Images must be no larger than 20 MiB.")) }
      chunks.push(value as Uint8Array<ArrayBuffer>)
    }
  } finally { reader.releaseLock() }
  if (!size) throw new Error(IMAGE_IMPORT_HELP)
  const type = response.headers.get('content-type')!.split(';')[0].toLowerCase()
  return new File(chunks, uiText(`网页图片.${type.split('/')[1].replace('jpeg', 'jpg')}`, `web-image.${type.split('/')[1].replace('jpeg', 'jpg')}`), { type })
}

// Parse using the editor's schema, replacing sources before insertion. The
// original HTML never enters the document with temporary or protected URLs.
export function imageTransferContent(schema: Schema, html: string, images: JSONContent[]): JSONContent[] {
  const document = new DOMParser().parseFromString(normalizeTableHTML(html), 'text/html')
  document.querySelectorAll('img').forEach((image, index) => { image.setAttribute('src', `manual-image-transfer:${index}`); image.removeAttribute('srcset') })
  const parsed = EditorDOMParser.fromSchema(schema).parse(document.body).toJSON() as JSONContent
  const replace = (node: JSONContent) => {
    if (node.type === 'image' && String(node.attrs?.src).startsWith('manual-image-transfer:')) {
      const image = images[Number(String(node.attrs?.src).split(':')[1])]
      node.attrs = { ...node.attrs, ...image.attrs, width: node.attrs?.width ?? null, height: node.attrs?.height ?? null }
    }
    node.content?.forEach(replace)
  }
  replace(parsed)
  return parsed.content ?? []
}
