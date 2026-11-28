import path from 'node:path'
import { Worker } from 'node:worker_threads'
import { cacheRoot } from '../../core/filesystem/paths.mjs'
import { readCache, writeCache } from '../../core/filesystem/generation-cache.mjs'
import { ARCHIVE_ENTRY_LIMIT, validateArchiveIndex } from '../../core/content/file-preview-data.mjs'

// Increment this version when the listing parser or 7z-wasm dependency changes.
const CACHE_VERSION = 1
export const ARCHIVE_INDEX_VERSION = 1

export function parseArchiveListing(listing) {
  const entries = new Map()
  for (const block of listing.replaceAll('\r', '').split(/\n\s*\n/)) {
    const fields = new Map(block.split('\n').flatMap(line => {
      const match = /^([^=]+?) = (.*)$/.exec(line)
      return match ? [[match[1], match[2]]] : []
    }))
    if (!fields.has('Path')) continue
    const entryPath = fields.get('Path').replaceAll('\\', '/').replace(/\/$/, '')
    if (!entryPath || entryPath.startsWith('/') || entryPath.split('/').some(segment => !segment || segment === '.' || segment === '..' || /[\u0000-\u001f]/.test(segment))) {
      throw new Error('压缩包包含无法显示的目录名称，请下载原文件查看。')
    }
    const kind = fields.get('Folder') === '+' || fields.get('Attributes')?.startsWith('D') ? 'directory' : 'file'
    const size = kind === 'directory' ? null : Number(fields.get('Size'))
    if (size !== null && (!Number.isSafeInteger(size) || size < 0)) throw new Error('压缩包目录信息不完整，请下载原文件查看。')
    if (entryPath.length > 1024 || entryPath.includes(':')) throw new Error('压缩包目录名称过长或不受支持，请下载原文件查看。')
    const segments = entryPath.split('/')
    for (let depth = 1; depth < segments.length; depth++) {
      const parent = segments.slice(0, depth).join('/')
      if (!entries.has(parent)) entries.set(parent, { path: parent, kind: 'directory', size: null })
      if (entries.size > ARCHIVE_ENTRY_LIMIT) throw new Error('压缩包目录项较多，请下载原文件查看。')
      if (entries.get(parent).kind !== 'directory') throw new Error('压缩包目录名称冲突，请下载原文件查看。')
    }
    if (entries.has(entryPath) && entries.get(entryPath).kind !== kind) throw new Error('压缩包目录名称冲突，请下载原文件查看。')
    entries.set(entryPath, { path: entryPath, kind, size })
    if (entries.size > ARCHIVE_ENTRY_LIMIT) throw new Error('压缩包目录项较多，请下载原文件查看。')
  }
  return validateArchiveIndex({ version: ARCHIVE_INDEX_VERSION, entries: [...entries.values()] })
}

/** @param {string} filename @param {{ timeout?: number, signal?: AbortSignal }} [options] */
export async function readArchiveIndex(filename, { timeout = 30000, signal } = {}) {
  try {
    if (signal?.aborted) throw new Error('压缩包目录读取已取消，请下载原文件查看。')
    return await new Promise((resolve, reject) => {
      const worker = new Worker(new URL('./archive-index.worker.mjs', import.meta.url), { workerData: { filename }, resourceLimits: { maxOldGenerationSizeMb: 128 } })
      let settled = false
      const finish = (callback, value) => {
        if (settled) return
        settled = true
        clearTimeout(timer)
        signal?.removeEventListener('abort', cancel)
        void worker.terminate().catch(() => {}).then(() => callback(value))
      }
      const cancel = () => finish(reject, new Error('压缩包目录读取已取消，请下载原文件查看。'))
      signal?.addEventListener('abort', cancel, { once: true })
      const timer = setTimeout(() => finish(reject, new Error('压缩包目录读取超时，请下载原文件查看。')), timeout)
      worker.once('message', message => message.error ? finish(reject, new Error(message.error)) : finish(resolve, message.index))
      worker.once('error', error => finish(reject, error))
      worker.once('exit', () => finish(reject, new Error('无法读取压缩包目录，请下载原文件查看。')))
    })
  } catch (error) {
    return { version: ARCHIVE_INDEX_VERSION, entries: [], error: /请下载原文件/.test(error.message) ? error.message : '无法读取压缩包目录，请下载原文件查看。' }
  }
}

export async function cachedArchiveIndex(filename, sha256) {
  const cacheFile = path.join(cacheRoot, 'archive-indexes', `${sha256}.json`)
  const previous = readCache(cacheFile, CACHE_VERSION)
  if (previous) {
    try { return validateArchiveIndex(previous) }
    catch { /* 旧缓存不满足当前解析上限时，从正式原件重新生成。 */ }
  }
  const index = await readArchiveIndex(filename)
  // Retry failures on the next generation instead of persisting a transient failure.
  if (!index.error) writeCache(cacheFile, CACHE_VERSION, index)
  return index
}
