import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { safePath } from '../../../src/core/filesystem/resource-files.mjs'
import { projectRoot } from '../../../src/core/filesystem/paths.mjs'

import { inspectFile } from '../../../src/core/filesystem/resource-digest.mjs'
import { deliveryTarget, readDeliveryPolicy } from '../../../src/site/build/resource-delivery.mjs'
export { inspectFile } from '../../../src/core/filesystem/resource-digest.mjs'
export const target = deliveryTarget
export const uploadCache = path.join(projectRoot, '.cache/storage-upload')
export const approvedManifest = '.cache/storage-upload/current-plan.json'
const sourceRoots = ['content/zh-CN/', 'content/en/', 'content/shared/']
const contentTypes = new Set(['image/jpeg', 'image/png', 'image/webp', 'application/zip', 'application/x-7z-compressed', 'application/vnd.rar', 'application/octet-stream', 'application/vnd.microsoft.portable-executable'])
export const publicUrl = key => `${target.domain}/${key.split('/').map(segment => encodeURIComponent(segment).replace(/[!'()*]/g, char => `%${char.charCodeAt(0).toString(16).toUpperCase()}`)).join('/')}`

function validKey(key) {
  return typeof key === 'string' && key.startsWith(target.prefix) && Buffer.byteLength(key) <= 750 &&
    !key.split('/').some(segment => !segment || segment === '.' || segment === '..' || /[\\:\u0000-\u001f\u007f]/.test(segment))
}

export const manifestDigest = manifest => createHash('sha256').update(JSON.stringify(manifest)).digest('hex')
export function parseApprovedManifest(raw) {
  const manifest = JSON.parse(raw.toString('utf8'))
  if (manifest.schemaVersion !== 2 || !Array.isArray(manifest.candidates)) throw new Error('需要 storage:plan 生成的显式清单。')
  return manifest
}

export function readApprovedManifest(filename = approvedManifest, root = projectRoot) {
  const absolute = path.resolve(root, filename)
  const relative = path.relative(root, absolute).replaceAll('\\', '/')
  return parseApprovedManifest(readFileSync(safePath(root, relative)))
}

export function validateManifest(manifest, root = projectRoot) {
  if (!manifest || typeof manifest !== 'object' || !Array.isArray(manifest.candidates) ||
      manifest.target?.bucket !== target.bucket || manifest.target?.prefix !== target.prefix || manifest.target?.domain !== target.domain) throw new Error('清单目标或结构无效。')
  const policy = readDeliveryPolicy({ root })
  const sources = new Set(), keys = new Map()
  return manifest.candidates.map(item => {
    if (!item || typeof item.source !== 'string' || !sourceRoots.some(prefix => item.source.startsWith(prefix))) throw new Error('源路径不在允许范围内。')
    const registered = policy.resources.find(entry => entry.source === item.source)
    if (registered?.delivery !== 'qiniu' || registered.key !== item.proposedKey || registered.originalName !== item.originalName || registered.size !== item.bytes || registered.sha256 !== item.sha256) throw new Error(`候选不符合正式交付清单：${item.source}`)
    const absolute = safePath(root, item.source)
    const key = item.proposedKey
    if (!validKey(key) || path.posix.basename(key) !== item.originalName || item.expectedUrl !== publicUrl(key)) throw new Error(`对象键或 URL 无效：${item.source}`)
    if (!Number.isSafeInteger(item.bytes) || item.bytes < 0 || !/^[0-9a-f]{64}$/.test(item.sha256 ?? '') || !/^[Fl][A-Za-z0-9_-]{27}$/.test(item.qetag ?? '')) throw new Error(`大小或摘要无效：${item.source}`)
    if (!['image', 'attachment'].includes(item.kind) || (typeof item.contentType !== 'string' || !/^[a-z0-9.+-]+\/[a-z0-9.+-]+$/i.test(item.contentType)) || (item.kind === 'image') !== item.contentType.startsWith('image/')) throw new Error(`资源类型或 MIME 无效：${item.source}`)
    if (sources.has(item.source)) throw new Error(`同一物理源重复：${item.source}`)
    if (keys.has(key)) throw new Error(`清单对象键重复：${key}（${keys.get(key)}、${item.source}）`)
    sources.add(item.source)
    keys.set(key, item.source)
    return { source: item.source, absolute, key, url: item.expectedUrl, size: item.bytes, sha256: item.sha256, etag: item.qetag, contentType: item.contentType, kind: item.kind }
  })
}

export async function verifyFile(entry, absolute = entry.absolute) {
  const actual = await inspectFile(absolute)
  for (const field of ['size', 'sha256', 'etag', 'contentType']) if (actual[field] !== entry[field]) throw new Error(`文件 ${field} 与确认清单不符：${entry.source}`)
  return actual
}

export async function buildApprovedPlan(manifest, { root = projectRoot, verify = verifyFile } = {}) {
  const entries = validateManifest(manifest, root)
  // 任一文件异常都在首次远程写入之前停止，而不是静默缩水。
  for (const entry of entries) await verify(entry)
  return { target, entries, bytes: entries.reduce((sum, entry) => sum + entry.size, 0) }
}

