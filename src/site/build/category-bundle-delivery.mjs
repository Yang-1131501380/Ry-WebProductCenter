import { readFileSync } from 'node:fs'
import { projectRoot } from '../../core/filesystem/paths.mjs'
import { safePath } from '../../core/filesystem/resource-files.mjs'
import { categories, products } from '../../../content/site-definitions/products.mjs'
import { downloadCategories } from '../../../content/publishing/downloads.mjs'
import { deliveryTarget, encodedObjectKey, resourceUrl } from './resource-delivery.mjs'
import { headWithRetry } from './verify-resource-delivery.mjs'

export const bundleManifestPath = 'content/publishing/category-bundles.json'
export const bundlePrefix = `${deliveryTarget.prefix}bundles/`
export const bundleKeyPattern = /^ProductsCenter\/bundles\/(?:ecosystem|grippers|hands|servos)\/[a-z0-9]+(?:-[a-z0-9]+)*\/[a-z0-9]+(?:-[a-z0-9]+)*\.zip$/
export const isBundleFilename = name => typeof name === 'string' && /.+\.zip$/.test(name) && !/[<>:"|?*\\/]/.test(name) && !Array.from(name).some(char => char.charCodeAt(0) < 32)
const sha256 = /^[a-f0-9]{64}$/
const qetag = /^[Fl][A-Za-z0-9_-]{27}$/
const slug = /^[a-z0-9]+(?:-[a-z0-9]+)*$/

export function categoryBundleKey(productSlug, id) {
  const product = products.find(item => item.slug === productSlug)
  const category = product?.sourceDirectory?.split('/')[2] ?? categories.find(item => item.name === product?.group)?.id
  if (!category || !slug.test(category) || !slug.test(productSlug) || !slug.test(id) || !downloadCategories.some(item => item.id === id)) {
    throw new Error(`分类包对象键无法确定：${productSlug}/${id}`)
  }
  return `${bundlePrefix}${category}/${productSlug}/${id}.zip`
}

export function categoryBundleUrl(key, filename) {
  return `${resourceUrl(key)}?attname=${encodedObjectKey(filename)}`
}

export async function verifyCategoryBundle(entry, request = fetch) {
  const response = await headWithRetry(request, categoryBundleUrl(entry.key, entry.filename))
  const size = response.headers.get('content-length')
  const etag = response.headers.get('etag')?.replace(/^"|"$/g, '')
  if (response.status !== 200 || size !== String(entry.size) || etag !== entry.etag) {
    throw new Error(`${entry.key}：匿名 HEAD ${response.status}，字节数 ${size}/${entry.size}，qetag ${etag}/${entry.etag}`)
  }
}

export function readCategoryBundleManifest(root = projectRoot) {
  const manifest = JSON.parse(readFileSync(safePath(root, bundleManifestPath), 'utf8'))
  if (manifest.schemaVersion !== 1 || !Array.isArray(manifest.bundles)) throw new Error('分类包存储清单格式无效。')
  const entries = new Map()
  for (const entry of manifest.bundles) {
    if (!bundleKeyPattern.test(entry.key) || entries.has(entry.key) || !isBundleFilename(entry.filename) ||
      !Number.isSafeInteger(entry.size) || entry.size <= 0 || !sha256.test(entry.sha256) || !sha256.test(entry.fingerprint) || !qetag.test(entry.etag)) {
      throw new Error(`分类包清单条目无效或重复：${entry.key}`)
    }
    entries.set(entry.key, entry)
  }
  return entries
}

export async function verifyCategoryBundles(entries, request = fetch) {
  const queue = [...entries]
  let cursor = 0
  const problems = []
  await Promise.all(Array.from({ length: Math.min(6, queue.length) }, async () => {
    while (cursor < queue.length) {
      const item = queue[cursor++]
      try { await verifyCategoryBundle(item, request) }
      catch (error) { problems.push(`${item.key}：${error.message}`) }
    }
  }))
  if (problems.length) throw new Error(`分类包远端核验失败（${problems.length}/${queue.length}）：\n${problems.join('\n')}`)
  console.log(`分类包匿名 HEAD 校验通过：${queue.length} 个对象，HTTP 200、字节数和 qetag 一致。`)
}

export async function loadPublishedCategoryBundles(plan, { root = projectRoot, request = fetch } = {}) {
  const entries = readCategoryBundleManifest(root)
  const bundles = plan.map(({ key, fingerprint, product, model, category, filename, sources }) => {
    const entry = entries.get(key)
    if (entry?.fingerprint !== fingerprint || entry.filename !== filename) throw new Error(`分类包未发布或源文件已更新：${key}；请运行 npm run storage:bundles -- --publish。`)
    return { ...entry, product, model, category, sources, url: categoryBundleUrl(key, filename) }
  })
  if (bundles.length !== entries.size) throw new Error('分类包清单含已退出下载目录的对象；请运行 npm run storage:bundles -- --publish。')
  await verifyCategoryBundles(bundles, request)
  return bundles
}
