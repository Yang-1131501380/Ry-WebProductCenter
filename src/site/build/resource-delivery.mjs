import { existsSync, readFileSync, statSync } from 'node:fs'
import path from 'node:path'
import { createHash } from 'node:crypto'
import { safePath } from '../../core/filesystem/resource-files.mjs'
import { projectRoot, sitePaths } from '../../core/filesystem/paths.mjs'

export const deliveryFile = 'content/publishing/resource-delivery.json'
export const deliveryTarget = Object.freeze({ bucket: 'ruiyanrobot', prefix: 'ProductsCenter/', domain: 'https://img.ruiyanrobot.com' })
export const resourceSource = source => source.replaceAll('\\', '/').replace(/^(?:\.\/)?(?:content\/)?/, 'content/')
export const encodedObjectKey = key => key.split('/').map(segment => encodeURIComponent(segment).replace(/[!'()*]/g, char => `%${char.charCodeAt(0).toString(16).toUpperCase()}`)).join('/')
export const resourceUrl = key => `${deliveryTarget.domain}/${encodedObjectKey(key)}`
export const verificationFile = root => path.join(sitePaths(root).buildCacheRoot, 'resource-verification.json')
const safeName = name => typeof name === 'string' && !!name && !/^[.]+$|[<>:"|?*\\/\u0000-\u001f\u007f]|[ .]$/.test(name)
const validKey = key => typeof key === 'string' && key.startsWith(deliveryTarget.prefix) && Buffer.byteLength(key) <= 750 && !key.split('/').some(part => !safeName(part))
const reads = new Map()
const validatedPolicies = new WeakSet()
const fingerprints = new WeakMap()
function readJson(filename) {
  if (!existsSync(filename)) return null
  const info = statSync(filename), signature = `${info.mtimeMs}:${info.ctimeMs}:${info.size}`
  if (reads.get(filename)?.signature === signature) return reads.get(filename).value
  const value = JSON.parse(readFileSync(filename, 'utf8'))
  reads.set(filename, { signature, value })
  return value
}
export function readDeliveryPolicy({ root = projectRoot } = {}) {
  const value = readJson(safePath(root, deliveryFile, { optional: true }))
  if (!value) return { schemaVersion: 2, origin: deliveryTarget.domain, resources: [] }
  if (![1, 2].includes(value.schemaVersion) || value.origin !== deliveryTarget.domain || !Array.isArray(value.resources)) throw new Error('资源交付配置无效。')
  if (validatedPolicies.has(value)) return value
  const sources = new Set(), keys = new Map()
  for (const entry of value.resources) {
    if (typeof entry.source !== 'string' || !/^(?:content\/(?:zh-CN|en|shared|site)\/|content\/model\/site-assets\/|src\/site\/theme\/assets\/)/.test(entry.source)) throw new Error(`交付源路径无效：${entry.source}`)
    safePath(root, entry.source, { optional: true })
    if (sources.has(entry.source) || !/^[a-f0-9]{64}$/.test(entry.sha256 ?? '') || !Number.isSafeInteger(entry.size) || entry.size < 0) throw new Error(`重复交付源或无效摘要：${entry.source}`)
    if (entry.publicationLocale !== undefined && !['zh-CN', 'en'].includes(entry.publicationLocale)) throw new Error(`资源发布语言无效：${entry.source}`)
    sources.add(entry.source)
    if (value.schemaVersion === 2 && (!['local', 'qiniu', 'pending'].includes(entry.delivery) || (!safeName(entry.originalName) && entry.originalName !== null))) throw new Error(`交付方式或原名无效：${entry.source}`)
    if (entry.key !== undefined && entry.key !== null) {
      if (!validKey(entry.key) || (keys.has(entry.key) && keys.get(entry.key) !== `${entry.sha256}:${entry.size}`) || (value.schemaVersion === 2 && path.posix.basename(entry.key) !== entry.originalName)) throw new Error(`交付对象键无效或重复：${entry.source}`)
      keys.set(entry.key, `${entry.sha256}:${entry.size}`)
    }
    if (value.schemaVersion === 2 && entry.delivery === 'qiniu' && !entry.key) throw new Error(`缺少明确对象键：${entry.source}`)
  }
  validatedPolicies.add(value)
  return value
}
export const policyFingerprint = policy => {
  if (!fingerprints.has(policy)) fingerprints.set(policy, createHash('sha256').update(JSON.stringify(policy)).digest('hex'))
  return fingerprints.get(policy)
}
export function getResourceDelivery(source, { root = projectRoot } = {}) {
  const key = source.startsWith('src/') ? source.replaceAll('\\', '/') : resourceSource(source)
  const policy = readDeliveryPolicy({ root })
  const entry = policy.resources.find(item => item.source === key)
  if (key.startsWith('src/site/theme/assets/')) return { source: key, originalName: path.posix.basename(key), delivery: 'local', verification: 'verified' }
  if (!entry) return { source: key, originalName: confirmedOriginalName(key), delivery: 'pending', verification: 'pending', reason: '此物理源未登记本次正式交付方式。' }
  const status = { ...entry, originalName: entry.originalName === undefined ? path.posix.basename(key) : entry.originalName, delivery: entry.delivery ?? 'qiniu', verification: 'verified' }
  if (status.delivery === 'local') return status
  if (status.delivery === 'pending') return { ...status, verification: 'pending' }
  const current = readJson(verificationFile(root))
  const checked = current?.policySha256 === policyFingerprint(policy) ? current.resources?.find(item => item.source === key && item.key === entry.key && item.sha256 === entry.sha256 && (item.size === undefined || item.size === entry.size)) : null
  const verification = checked?.verification === 'unverifiable' ? 'unverified' : checked?.verification ?? 'unverified'
  return { ...status, url: resourceUrl(entry.key), verification, reason: checked?.reason ?? (verification === 'verified' ? '' : '本轮尚无可用的只读对象核验结果。') }
}
export function readResourceDelivery({ root = projectRoot } = {}) {
  const urls = {}
  for (const entry of readDeliveryPolicy({ root }).resources) {
    const status = getResourceDelivery(entry.source, { root })
    if (status.delivery === 'qiniu') urls[entry.source] = status.url
  }
  return urls
}
export function localAttachments(attachments) {
  return Object.fromEntries(Object.entries(attachments).filter(([, file]) => {
    const delivery = file.resourceDelivery?.delivery ?? file.delivery
    return delivery ? delivery === 'local' : !file.externalUrl
  }))
}

// 用途判断只在登记计划时运行；生成、核验与上传均消费同一份正式清单。
export function plannedDelivery(source) {
  if (source.startsWith('src/site/theme/')) return { delivery: 'local', purpose: 'site-ui' }
  const purpose = standardProductPath(source)?.split('/')[4]
  if (!purpose) throw new Error(`资源路径不符合存储规范：${source}`)
  return { delivery: 'qiniu', purpose }
}
export function confirmedOriginalName(source) {
  const filename = path.posix.basename(source)
  if (!safeName(filename) || /(?:^|[-_])(?=[a-f0-9]*[a-f])[a-f0-9]{10,}(?:[-_.]|$)/i.test(filename) || /^(?=[a-f0-9]*[a-f])[a-f0-9]{12,}\./i.test(filename)) return null
  return filename
}
const standardProductPath = source => /^(?:zh-CN|en)\/products\/[a-z0-9-]+\/[a-z0-9-]+\/(?:actions|config|documents|images|mechanical|sdk|software|videos)\/[^/]+(?:\/[^/]+)?$/.test(source.replace(/^content\//, '')) && !/\.md$/i.test(source)
  ? source.replace(/^content\//, '') : null

export function proposedObjectKey(source, originalName) {
  const relative = standardProductPath(source)
  return relative && path.posix.basename(relative) === originalName ? deliveryTarget.prefix + relative : null
}

export function registerDeliveredAssets(policy, assets) {
  const resources = [...policy.resources]
  for (const asset of assets) {
    if (resources.some(entry => entry.source === asset.source)) continue
    const purpose = plannedDelivery(asset.source, assets)
    const originalName = safeName(asset.filename) ? asset.filename : null
    const key = purpose.delivery === 'qiniu' ? proposedObjectKey(asset.source, originalName, purpose.purpose) : null
    const collision = key && resources.some(entry => entry.key === key && entry.source !== asset.source)
    const pending = purpose.delivery === 'qiniu' && (!key || collision)
    resources.push({ source: asset.source, ...purpose, originalName, originalNameEvidence: 'manual-upload', size: asset.size, sha256: asset.sha256, ...(pending ? { delivery: 'pending', intendedDelivery: 'qiniu', reason: collision ? '原名对象键已被另一物理源使用，需要确认真实业务目录。' : '原名或公开业务目录需要确认。' } : key ? { key } : {}) })
  }
  return { schemaVersion: 2, origin: deliveryTarget.domain, resources: resources.sort((left, right) => left.source.localeCompare(right.source)) }
}
