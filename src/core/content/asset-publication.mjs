import path from 'node:path'
import { assetUrl, encodePathSegment } from './urls.mjs'
import { isDownloadableFile } from './file-support.mjs'
import { resourceSource } from './resource-state.mjs'
import { isSharedResource } from './layout.mjs'

const originalName = asset => Object.hasOwn(asset, 'originalName') ? asset.originalName : path.posix.basename(asset.source.replaceAll('\\', '/'))
const safeName = name => typeof name === 'string' && name !== '.' && name !== '..' && !/[<>:"|?*\\/\u0000-\u001f\u007f]/.test(name) && name.length > 0

// 发布身份由物理归属及明确登记的语言版本决定，不随引用页面重复生成。
export function assetPublication(asset, manuals = {}) {
  const source = asset.source.replaceAll('\\', '/').replace(/^content\//, '')
  const standard = /^(zh-CN|en)\/products\/([^/]+)\/([^/]+)\/(.*)$/.exec(source)
  if (standard && !standard[4].includes('/assets/')) {
    const [, locale, category, slug, relative] = standard
    const product = slug === 'common' ? 'shared' : slug
    const release = `${locale}/${category}/${slug}/${relative}`
    const previewProduct = slug === 'common' ? 'shared' : slug
    const name = originalName(asset)
    return { product, path: release, originalName: safeName(name) ? name : null, url: assetUrl(product, release),
      ...(safeName(name) && isDownloadableFile(name) ? { preview: `${locale === 'en' ? '/en' : ''}/products/${previewProduct}/previews/${encodePathSegment(name)}.html` } : {}) }
  }
  const owner = Object.values(manuals).filter(manual => source.startsWith(`${manual.sourceDirectory}/`))
    .sort((left, right) => right.sourceDirectory.length - left.sourceDirectory.length)[0]
  const physicalDirectory = source.split(/\/[Aa]ssets\//)[0]
  const productPath = /^(zh-CN|en)\/products\/[^/]+\/([^/]+)\/(manual|host-software)$/.exec(physicalDirectory)
  const shared = !owner && isSharedResource(source)
  const directory = shared ? (source.startsWith('shared/') ? 'shared' : '.') : owner?.sourceDirectory ?? physicalDirectory
  const product = shared ? 'shared' : owner?.id ?? (productPath
    ? `${productPath[2]}${productPath[3] === 'host-software' ? '-software' : ''}${productPath[1] === 'en' ? '-en' : ''}`
    : asset.manualId ?? asset.productId)
  const relative = path.posix.relative(directory, source)
  const english = shared ? asset.publicationLocale === 'en' || source.startsWith('en/') : owner?.locale === 'en' || source.startsWith('en/')
  const previewProduct = english ? owner?.translationOf ?? owner?.productId ?? product.replace(/-en$/, '') : product
  const name = originalName(asset)
  return {
    product,
    path: relative,
    originalName: safeName(name) ? name : null,
    url: assetUrl(product, relative),
    ...(safeName(name) && isDownloadableFile(name) ? { preview: `${english ? '/en' : ''}/products/${previewProduct}/previews/${encodePathSegment(name)}.html` } : {})
  }
}

// 同名异源仅加真实目录，不使用哈希、资源 ID 或登记中的译名改写文件名。
export function assetPublications(assets, manuals = {}) {
  const publications = new Map()
  for (const asset of assets) {
    const source = resourceSource(asset.source)
    if (!publications.has(source)) publications.set(source, assetPublication(asset, manuals))
  }
  const previews = new Map()
  for (const [source, publication] of publications) {
    if (!publication.preview) continue
    const key = decodeURIComponent(publication.preview).toLowerCase()
    const entries = previews.get(key) ?? []
    entries.push([source, publication])
    previews.set(key, entries)
  }
  for (const entries of previews.values()) if (entries.length > 1) for (const [, publication] of entries) {
    const directory = path.posix.dirname(publication.path)
    if (directory === '.' || directory.split('/').includes('..')) throw new Error(`原名预览地址无法按真实目录区分：${publication.path}`)
    publication.preview = publication.preview.replace('/previews/', `/previews/${directory.split('/').map(encodePathSegment).join('/')}/`)
  }
  const paths = new Set()
  for (const publication of publications.values()) if (publication.preview) {
    const key = decodeURIComponent(publication.preview).toLowerCase()
    if (paths.has(key)) throw new Error(`原名预览地址冲突：${publication.preview}`)
    paths.add(key)
  }
  return publications
}
