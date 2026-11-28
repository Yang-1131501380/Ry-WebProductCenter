import { categoryBundleKey } from './category-bundle-delivery.mjs'
import { copyFileSync, mkdirSync, utimesSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { products } from '../../../content/site-definitions/products.mjs'
import { bundleFilename, bundleNamePart, downloadCategories } from '../../../content/publishing/downloads.mjs'
import { contentRoot as defaultContentRoot } from '../../core/filesystem/paths.mjs'
import { digest, hashFile, isCAD, safePath } from '../../core/filesystem/resource-files.mjs'
import { buildBundle } from './bundle-zip.mjs'
import { resourceRelative } from '../../core/content/layout.mjs'

const pathKey = value => value.normalize('NFC').toLowerCase()
const conflictingPaths = (left, right) => left === right || left.startsWith(right + '/') || right.startsWith(left + '/')

function bundleEntries(files) {
  const entries = files.map(file => {
    const relative = resourceRelative(file)
    const originalName = file.originalName === undefined ? path.posix.basename(relative) : file.originalName
    if (typeof originalName !== 'string' || !originalName || /[<>:"|?*\\/\u0000-\u001f]/.test(originalName)) throw new Error(`模块资料包的原文件名待确认：${file.source}`)
    return { file, originalName, path: path.posix.join(path.posix.dirname(relative), originalName) }
  })
  const conflicts = new Set()
  for (let index = 0; index < entries.length; index++) {
    for (const other of entries.slice(index + 1)) {
      if (conflictingPaths(pathKey(entries[index].path), pathKey(other.path))) {
        conflicts.add(entries[index])
        conflicts.add(other)
      }
    }
  }
  // 同名冲突保留真实来源目录，不更改原文件名。
  for (const entry of entries) if (conflictingPaths(pathKey(entry.path), 'readme.txt')) conflicts.add(entry)
  for (const entry of conflicts) entry.path = `来源/${path.posix.dirname(entry.file.source)}/${entry.originalName}`
  for (let index = 0; index < entries.length; index++) {
    if (entries.slice(index + 1).some(other => conflictingPaths(pathKey(entries[index].path), pathKey(other.path)))) throw new Error(`模块资料包路径冲突：${entries[index].file.source}`)
  }
  return entries.sort((left, right) => left.path.localeCompare(right.path, 'zh-CN', { numeric: true }))
}

function filesForModule(downloads, product, category) {
  const unique = new Map()
  for (const file of downloads) {
    if (file.category !== category || !file.applicableProducts.includes(product)) continue
    const key = isCAD(file.filename) ? file.source : `${file.filename}\0${file.sha256}`
    if (!unique.has(key)) unique.set(key, file)
  }
  return [...unique.values()]
}

export function planCategoryBundles(downloads) {
  const bundles = []
  for (const product of products) {
    const model = product.title.replace(/ (灵巧手|二指夹爪|智能交互平台)$/, '')
    const archiveModel = bundleNamePart(model)
    for (const category of downloadCategories) {
      const files = filesForModule(downloads, product.slug, category.id)
      if (!files.length) continue
      const entries = bundleEntries(files)
      const filename = bundleFilename(model, category.title)
      const readme = '\ufeff' + [
        `${model} ${category.title}`, `适用型号：${product.title}`, category.description, '',
        `资料数量：${files.length} 份（不含本说明）`,
        '保留原文件名及必要子目录；同名资料按来源目录区分。已有压缩包原样收录，请按需解压。', ''
      ].join('\r\n')
      const fingerprint = digest(JSON.stringify([2, product.slug, category.id, archiveModel, readme, entries.map(({ file, path }) => [file.id, file.source, file.sha256, path])]))
      bundles.push({ key: categoryBundleKey(product.slug, category.id), product: product.slug, model, category: category.id, filename, fingerprint, sources: entries.map(entry => entry.file.source), entries, archiveModel, readme, label: category.title })
    }
  }
  return bundles
}

export async function packCategoryBundle(bundle, staging, destination, contentRoot = defaultContentRoot) {
  const zipTime = new Date('2000-01-01T00:00:00.000Z')
  for (const entry of bundle.entries) {
    const target = safePath(staging, entry.path, { optional: true })
    mkdirSync(path.dirname(target), { recursive: true })
    copyFileSync(safePath(contentRoot, entry.file.source), target)
    if (await hashFile(target) !== entry.file.sha256) throw new Error(`打包期间源文件发生变化：${entry.file.source}`)
    utimesSync(target, zipTime, zipTime)
  }
  const readme = path.join(staging, 'Readme.txt')
  writeFileSync(readme, bundle.readme, 'utf8')
  utimesSync(readme, zipTime, zipTime)
  return buildBundle({
    model: bundle.archiveModel, sourceDirectory: staging, destination,
    files: ['Readme.txt', ...bundle.entries.map(entry => entry.path)], label: bundle.label,
    // Most source downloads are already compressed; store instead of recompressing.
    compression: 0
  })
}
