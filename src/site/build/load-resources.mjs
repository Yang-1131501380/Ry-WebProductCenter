import { existsSync, readFileSync, readdirSync } from 'node:fs'
import path from 'node:path'
import { performance } from 'node:perf_hooks'
import { Worker } from 'node:worker_threads'
import { manualEntries as products } from '../../../content/site-definitions/products.mjs'
import { resourceUsage } from '../../../content/site-definitions/resource-usage.mjs'
import { assetPublications } from '../../core/content/asset-publication.mjs'
import { resourceSource, withResourceDelivery } from '../../core/content/resource-state.mjs'
import { getResourceDelivery, readDeliveryPolicy } from './resource-delivery.mjs'
import { assetDirectory, isStandardDocument, isProductResource, isSharedResource } from '../../core/content/layout.mjs'
import { manualSourceDirectory } from '../../core/content/manual-source.mjs'
import { previewFormat } from '../../core/content/file-support.mjs'
import { collectFiles, fileId, safePath } from '../../core/filesystem/resource-files.mjs'
import { stamp } from '../../core/filesystem/generation-cache.mjs'
import { contentRoot, siteSourceRoot, projectRoot } from '../../core/filesystem/paths.mjs'
import { loadModel } from '../../core/model/model-io.mjs'
import { hasArchivePreview, hasContentPreview, previewDataUrl } from './file-preview-data.mjs'

export function scanResources({ includeUnregistered = false } = {}) {
  const model = loadModel(projectRoot)
  const inventory = new Map()
  const add = source => {
    if (inventory.has(source) || source.split('/').some(segment => segment.startsWith('.'))) return
    const signature = stamp(safePath(contentRoot, source))
    inventory.set(source, { source, filename: path.posix.basename(source), size: Number(signature.size), ...previewFormat(source), signature })
  }
  const scan = directory => {
    const root = safePath(contentRoot, directory, { optional: true })
    if (existsSync(root)) for (const file of collectFiles(root)) add(`${directory}/${file.path}`)
  }
  scan('shared')
  if (includeUnregistered) for (const locale of ['zh-CN', 'en']) {
    const directory = `${locale}/products`
    const root = safePath(contentRoot, directory, { optional: true })
    if (existsSync(root)) for (const file of collectFiles(root)) {
      const source = `${directory}/${file.path}`
      if (isProductResource(source) && !/\/(?:chapters|source)\//.test(source)) add(source)
    }
  }
  for (const manual of [...products.map(product => ({ ...product, sourceDirectory: manualSourceDirectory(product) })), ...Object.values(model?.manuals ?? {})]) scan(assetDirectory(manual))
  const published = new Set(Object.values(model?.assets.assets ?? {}).filter(asset => asset.kind !== 'site-image').map(asset => asset.source.replace(/^content\//, '')))
  for (const entry of readDeliveryPolicy().resources) if (entry.delivery === 'qiniu') published.add(entry.source.replace(/^content\//, ''))
  for (const source of published) add(source)
  if (model && !includeUnregistered) for (const source of inventory.keys()) if (!published.has(source)) inventory.delete(source)
  const records = products.map(product => {
    const relativeDirectory = manualSourceDirectory(product)
    const standard = isStandardDocument(relativeDirectory)
    const directory = standard ? relativeDirectory : `${relativeDirectory}/source`
    const filenames = readdirSync(safePath(contentRoot, directory)).filter(name => standard ? name === 'index.md' : name.endsWith('.md'))
    if (filenames.length !== 1) throw new Error(`${directory} 需要一份整本源 Markdown。`)
    const source = `${directory}/${filenames[0]}`
    const sourceFile = safePath(contentRoot, source)
    return { ...product, sourceDirectory: relativeDirectory, source, sourceFile, relativeDirectory, signature: stamp(sourceFile), files: [] }
  })
  return { records, inventory, model }
}

// 产物名沿用压缩包原名并附内容摘要前 8 位：便于人工核对，也能区分同名不同内容的压缩包。
function archiveIndexName(file) {
  const stem = path.posix.basename(file.originalName ?? file.filename ?? file.source).replace(/\.[^.]+$/, '')
  const slug = stem.replace(/[^A-Za-z0-9._-]+/g, '-').replace(/^[-.]+/, '').slice(0, 48).replace(/[-.]+$/, '') || 'archive'
  return `/assets/archives/${slug}-${file.sha256.slice(0, 8)}.json`
}

export async function loadResources(scanned, hashCache, previousManuals, logicKey, metrics) {
  const { records, inventory, model } = scanned
  const registered = Object.values(model?.assets.assets ?? {}).filter(asset => asset.kind !== 'site-image')
  const bySource = new Map()
  for (const asset of registered) {
    const source = asset.source.replace(/^content\//, '')
    const entries = bySource.get(source) ?? []
    entries.push(asset)
    bySource.set(source, entries)
  }
  const resourceDeliveries = Object.fromEntries([...inventory.keys()].map(source => {
    const key = resourceSource(source)
    return [key, getResourceDelivery(key, { root: projectRoot })]
  }))
  const publications = assetPublications([...inventory.values()].map(file => ({ ...file, originalName: resourceDeliveries[resourceSource(file.source)].originalName, publicationLocale: resourceDeliveries[resourceSource(file.source)].publicationLocale })), model?.manuals)
  const canonicalFiles = new Map()
  for (const descriptor of inventory.values()) {
    descriptor.sha256 = await hashCache.get(descriptor.source, safePath(contentRoot, descriptor.source), descriptor.signature)
    const asset = bySource.get(descriptor.source)?.[0]
    const publication = publications.get(resourceSource(descriptor.source))
    const owner = model?.manuals[publication.product] ?? records.find(record => record.slug === publication.product)
    canonicalFiles.set(descriptor.source, withResourceDelivery({
      ...descriptor,
      ...publication,
      id: fileId(publication.product, publication.path),
      productTitle: owner?.title ?? '公共资源',
      ...(asset?.image ? { image: asset.image } : {}),
      ...(descriptor.source.startsWith('en/') || resourceDeliveries[resourceSource(descriptor.source)].publicationLocale === 'en' ? { locale: 'en' } : {}),
      links: []
    }, resourceDeliveries[resourceSource(descriptor.source)]))
  }
  // 目录清单从正式原件生成，本地与七牛交付共用；不读取压缩包内的文件内容。
  const archiveIndexes = new Map()
  for (const file of [...canonicalFiles.values()].sort((left, right) => left.source.localeCompare(right.source))) {
    if (!hasArchivePreview(file) || archiveIndexes.has(file.sha256)) continue
    archiveIndexes.set(file.sha256, archiveIndexName(file))
  }
  for (const file of canonicalFiles.values()) if (hasArchivePreview(file)) file.archiveIndex = archiveIndexes.get(file.sha256)
  for (const file of canonicalFiles.values()) if (hasContentPreview(file)) file.previewData = previewDataUrl(file)
  const filesByProduct = Object.fromEntries(records.map(record => [record.slug, record.files]))
  const sharedFiles = [...canonicalFiles.values()].filter(file => isSharedResource(file.source))
  const modelOnlyFiles = []
  const addProductFile = (product, file) => {
    const files = filesByProduct[product] ?? (filesByProduct[product] = [])
    if (!files.some(entry => entry.source === file.source && entry.locale === file.locale)) files.push(file)
  }
  for (const file of canonicalFiles.values()) {
    if (file.product === 'shared') continue
    addProductFile(file.product, { ...file, links: [] })
    if (!records.some(record => record.slug === file.product)) modelOnlyFiles.push(file)
  }
  // 适用关系与发布身份分开：不同手册引用同一物理文件时不复制公开地址。
  for (const asset of registered) {
    const source = asset.source.replace(/^content\//, '')
    const file = canonicalFiles.get(source)
    const product = asset.manualId ?? asset.productId ?? file.product
    const owner = model?.manuals[product] ?? records.find(record => record.slug === product)
    const localized = { ...file, product, productTitle: owner?.title ?? file.productTitle, filename: file.filename, ...(asset.locale === 'en' ? { locale: 'en' } : {}), links: [] }
    addProductFile(product, localized)
  }
  // Formal model assets already declare ownership; this table is for legacy manuals.
  for (const record of model ? [] : records) for (const source of resourceUsage[record.slug] ?? []) {
    const file = canonicalFiles.get(source)
    if (!file) throw new Error(`公共资源登记缺失：${source}`)
    addProductFile(record.slug, { ...file, product: record.slug, productTitle: record.title, links: [] })
  }
  const manuals = {}
  const changed = []
  for (const record of records) {
    const sha256 = await hashCache.get(record.source, record.sourceFile, record.signature)
    record.markdown = readFileSync(record.sourceFile, 'utf8').replace(/^\uFEFF/, '')
    const previous = previousManuals?.[record.slug]
    if (previous?.sha256 === sha256 && previous?.logicKey === logicKey) manuals[record.slug] = previous
    else changed.push({ slug: record.slug, sourceFile: record.sourceFile, markdown: record.markdown, sha256 })
  }
  if (changed.length) {
    const started = performance.now()
    const parsed = await new Promise((resolve, reject) => {
      const worker = new Worker(new URL('./parse-manuals-worker.mjs', import.meta.url), { workerData: { siteSourceRoot, records: changed, logicKey } })
      worker.once('message', resolve)
      worker.once('error', reject)
      worker.once('exit', code => { if (code !== 0) reject(new Error(`手册解析进程退出：${code}`)) })
    })
    Object.assign(manuals, parsed)
    metrics.markdownParsed = changed.length
    metrics.markdownMs += performance.now() - started
  }
  for (const record of records) {
    const parsed = manuals[record.slug]
    record.sections = parsed.sections
    record.imageReferences = parsed.images
    record.frontmatter = parsed.frontmatter
    record.navigation = { ...parsed.navigation, title: parsed.navigation.title ?? record.title }
    for (const value of parsed.references) {
      if (!/^(?:\.\/)?(?:[Aa]ssets\/|\.\.\/)/.test(value)) continue
      const decoded = decodeURIComponent(value.split(/[?#]/, 1)[0]).replace(/^\.\//, '')
      const source = path.posix.normalize(path.posix.join(path.posix.dirname(record.source), decoded))
      safePath(contentRoot, source)
      let file = record.files.find(file => file.source === source)
      if (!file) {
        const physical = canonicalFiles.get(source)
        if (!physical) throw new Error(`${record.source}: 找不到登记附件 ${decoded}`)
        file = { ...physical, product: record.slug, productTitle: record.title, links: [] }
        record.files.push(file)
      }
      if (!file.links.includes(decoded)) file.links.push(decoded)
    }
    for (const file of record.files) {
      const relative = path.posix.relative(path.posix.dirname(record.source), file.source)
      if (!file.links.includes(relative)) file.links.push(relative)
    }
    record.files.sort((left, right) => left.path.localeCompare(right.path, 'zh-CN', { numeric: true }) || left.id.localeCompare(right.id))
  }
  return { records, sharedFiles, inventory, manuals, modelOnlyFiles, filesByProduct, resourceDeliveries }
}
