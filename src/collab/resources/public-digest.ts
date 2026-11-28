import { createHash } from 'node:crypto'
import { publicObjectUrl } from '../../core/content/collab-paths.mjs'

export async function publicDigest(base: string, key: string, signal?: AbortSignal, { missing = false, limit = 64 * 1024 * 1024 } = {}) {
  const response = await fetch(publicObjectUrl(base,key), { signal: signal ? AbortSignal.any([signal,AbortSignal.timeout(45000)]) : AbortSignal.timeout(45000), redirect:'error', headers: {'Cache-Control':'no-cache'} })
  if (response.status === 404 && missing) { await response.body?.cancel(); return null }
  if (!response.ok || !response.body) { await response.body?.cancel(); throw Error(`七牛公开读取失败：${response.status} ${key}`) }
  const sha = createHash('sha256')
  let bytes = 0
  for await (const chunk of response.body) {
    bytes += chunk.length
    if (bytes > limit) throw Error(`公开对象超过核验上限：${key}`)
    sha.update(chunk)
  }
  return { bytes, sha256:sha.digest('hex') }
}
