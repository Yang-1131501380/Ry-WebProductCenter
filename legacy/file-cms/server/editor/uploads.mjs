// Both locales use assets/images and assets/attachments for new uploads.
import { createHash } from 'node:crypto'
import path from 'node:path'
import sharp from 'sharp'
import { safePath } from '../../../shared/filesystem/resource-files.mjs'
import { assetPublication } from '../../../shared/content/asset-publication.mjs'
import { isVideoFile } from '../../../shared/content/file-support.mjs'
import { stableId } from '../../../shared/model/schema.mjs'
import { isLocalizedDirectory } from '../../../shared/content/layout.mjs'
import { fail } from '../collaboration/state.mjs'

const IMAGE_TYPES = ['jpeg', 'png', 'gif', 'webp', 'avif', 'heif']
const MAX_IMAGE = 20 * 1024 * 1024
const MAX_SITE_IMAGE = 12 * 1024 * 1024
const MAX_FILE = 60 * 1024 * 1024

export async function saveSiteAsset(root, file) {
  if (!file || typeof file === 'string') fail('INVALID_UPLOAD', '请选择 12 MiB 以内的图片。')
  if (file.size < 1) fail('INVALID_UPLOAD', '请选择 12 MiB 以内的图片。')
  if (file.size > MAX_SITE_IMAGE) fail('TOO_LARGE', '请选择 12 MiB 以内的图片。', 413)
  const bytes = Buffer.from(await file.arrayBuffer())
  const image = sharp(bytes, { limitInputPixels: 40000000 })
  const metadata = await image.metadata()
  if (!IMAGE_TYPES.includes(metadata.format)) fail('INVALID_UPLOAD', '只允许位图图片，不允许 SVG 或脚本。')
  const normalized = await image.rotate().resize({ width: 2400, height: 2400, fit: 'inside', withoutEnlargement: true }).webp({ quality: 90 }).toBuffer()
  const id = createHash('sha256').update(normalized).digest('hex') + '.webp'
  const source = `content/model/site-assets/${id}`
  safePath(root, source, { optional: true })
  return { asset: { id: stableId('site-image', id), kind: 'site-image', source, value: `/site-assets/${id}` }, bytes: normalized }
}

export async function saveManualAsset({ root, manual, file, kind }) {
  if (!file || typeof file === 'string') fail('INVALID_UPLOAD', '请选择要上传的文件。')
  if (isVideoFile(file.name ?? '') || String(file.type ?? '').toLowerCase().startsWith('video/')) fail('EXTERNAL_VIDEO_REQUIRED', '视频请先上传飞书，再在正文中插入飞书分享链接。')
  const bytes = Buffer.from(await file.arrayBuffer())
  if (kind === 'image') {
    if (bytes.length > MAX_IMAGE) fail('TOO_LARGE', '图片不能超过 20 MiB。', 413)
    const image = sharp(bytes, { limitInputPixels: 50000000 })
    const metadata = await image.metadata()
    if (!IMAGE_TYPES.includes(metadata.format)) fail('INVALID_UPLOAD', '只允许位图图片，不允许 SVG 或脚本。')
    const normalized = await image.rotate().resize({ width: 2400, height: 2400, fit: 'inside', withoutEnlargement: true }).webp({ quality: 90 }).toBuffer()
    const hash = createHash('sha256').update(normalized).digest('hex').slice(0, 24)
    const relative = `${isLocalizedDirectory(manual.sourceDirectory) ? 'assets/images' : 'Assets/Picture'}/${hash}-${englishName(file.name, 'image')}.webp`
    safePath(root, `content/${manual.sourceDirectory}/${relative}`, { optional: true })
    const name = `${path.parse(checkedName(file.name)).name}.webp`
    return { ...assetOf(manual, relative, 'image', name, normalized.length, createHash('sha256').update(normalized).digest('hex')), bytes: normalized }
  }
  if (bytes.length > MAX_FILE) fail('TOO_LARGE', '附件不能超过 60 MiB。', 413)
  const original = checkedName(file.name)
  const hash = createHash('sha256').update(bytes).digest('hex').slice(0, 12)
  const relative = `${isLocalizedDirectory(manual.sourceDirectory) ? 'assets/attachments' : `Assets/${manual.locale === 'en' ? 'Attachments' : '附件'}`}/${hash}-${original}`
  safePath(root, `content/${manual.sourceDirectory}/${relative}`, { optional: true })
  return { ...assetOf(manual, relative, fileKind(original), original, bytes.length, createHash('sha256').update(bytes).digest('hex')), bytes }
}

function assetOf(manual, relative, kind, name, size, sha256) {
  const source = `content/${manual.sourceDirectory}/${relative}`
  const locale = manual.locale === 'en' ? 'en' : 'zh-CN'
  const asset = { id: stableId('asset', `${locale}\0${manual.id}\0${source}`), kind, source, manualId: manual.id, locale, filename: name, size, sha256 }
  const publication = assetPublication({ ...asset, originalName: name }, { [manual.id]: manual })
  if (publication.preview) asset.preview = publication.preview
  return { asset, source: relative, chapterPath: `../${relative}`, url: publication.url, name }
}

function fileKind(name) {
  const extension = name.split('.').at(-1)?.toLowerCase()
  if (['png', 'jpg', 'jpeg', 'gif', 'webp', 'avif'].includes(extension)) return 'image'
  if (['zip', '7z', 'rar', 'gz', 'tar'].includes(extension)) return 'archive'
  if (['step', 'stp', 'stl', 'iges', 'igs'].includes(extension)) return 'model'
  if (['md', 'txt', 'csv'].includes(extension)) return 'text'
  return 'document'
}

function englishName(value, fallback) {
  const filename = path.basename(String(value ?? ''))
  const extension = path.extname(filename).toLowerCase()
  const stem = filename.slice(0, filename.length - extension.length).normalize('NFKD').replace(/[^a-z\d_-]+/gi, '-').replace(/^-+|-+$/g, '').slice(0, 70)
  return `${stem || fallback}${extension}`
}

function checkedName(value) {
  if (typeof value !== 'string' || !value || Buffer.byteLength(value) > 200 || /[<>:"/\\|?*\x00-\x1f\x7f]|[ .]$/.test(value) || /^(?:con|nul|aux|prn|com[1-9]|lpt[1-9])(?:\.|$)/i.test(value)) fail('INVALID_UPLOAD', '文件名无法安全使用，请保留扩展名并检查特殊字符。')
  return value
}
