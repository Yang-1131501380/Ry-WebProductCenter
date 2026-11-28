import path from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'
import { projectRoot } from '../../core/filesystem/paths.mjs'
import { safePath } from '../../core/filesystem/resource-files.mjs'
import { inspectFile } from '../../core/filesystem/resource-digest.mjs'
import { writeFileAtomic } from '../../core/model/model-io.mjs'
import { getResourceDelivery, readDeliveryPolicy, policyFingerprint, resourceUrl, verificationFile } from './resource-delivery.mjs'

const proxyOrigin = value => {
  if (!value) return null
  try { return new URL(value).origin } catch { return 'invalid-proxy-url' }
}
const networkEnvironment = () => ({
  node: process.version,
  useEnvProxy: process.env.NODE_USE_ENV_PROXY ?? '',
  httpsProxy: proxyOrigin(process.env.https_proxy ?? process.env.HTTPS_PROXY),
  httpProxy: proxyOrigin(process.env.http_proxy ?? process.env.HTTP_PROXY),
  noProxy: process.env.no_proxy ?? process.env.NO_PROXY ?? ''
})
const diagnosticMessage = value => String(value ?? '').replace(/(https?:\/\/)[^\s/]+@/gi, '$1[REDACTED]@')
const errorDetails = error => ({
  name: error.name, message: diagnosticMessage(error.message), code: error.code,
  ...(error.cause ? { cause: { name: error.cause.name, message: diagnosticMessage(error.cause.message), code: error.cause.code, address: error.cause.address, port: error.cause.port } } : {})
})

export async function headWithRetry(request, url) {
  const options = { method: 'HEAD', redirect: 'manual', cache: 'no-store', headers: { 'accept-encoding': 'identity' } }
  for (let attempt = 1; ; attempt++) {
    try {
      const response = await request(url, { ...options, signal: AbortSignal.timeout(6500) })
      if (response.status < 500 || attempt >= 5) return response
      await response.body?.cancel()
    } catch (error) { if (attempt >= 5) throw error }
    await delay(150 * attempt)
  }
}

async function verifyObject(entry, root, request) {
  const record = { source: entry.source, key: entry.key, sha256: entry.sha256, size: entry.size, verification: 'unverified', reason: '', url: resourceUrl(entry.key) }
  let actual
  try { actual = await inspectFile(safePath(root, entry.source)) }
  catch (error) { return { ...record, reason: '本地原件读取失败，未核验云端对象。', error: errorDetails(error) } }
  if (actual.sha256 !== entry.sha256 || actual.size !== entry.size) return { ...record, verification: 'mismatch', reason: '正式清单与本地原件的大小或 SHA-256 不符；未读取云端内容。' }
  record.expectedQetag = actual.etag
  let response
  try {
    // 要求原始编码，否则 gzip 响应的 Content-Length 是压缩后长度、qetag 还会带 .gz 后缀。
    response = await headWithRetry(request, record.url)
    record.httpStatus = response.status
    if (response.status === 404 || response.status === 612) return { ...record, verification: 'missing', reason: `本次匿名 HEAD 返回 ${response.status}，对象不存在。` }
    if (response.status !== 200) return { ...record, reason: `本次匿名 HEAD 返回 ${response.status}，不能确认对象内容。` }
    const bytes = response.headers.get('content-length')
    // 七牛对以 gzip 存储或分发的对象在 qetag 后追加 .gz，哈希部分仍按原始内容计算。
    const etag = (response.headers.get('etag') ?? '').replace(/^W\//, '').replace(/^"|"$/g, '').replace(/\.gz$/i, '')
    record.remoteSize = bytes
    record.remoteQetag = etag
    if (bytes !== null && /^\d+$/.test(bytes) && Number(bytes) !== actual.size) return { ...record, verification: 'mismatch', reason: `本次对象大小 ${bytes}，原件大小 ${actual.size}。` }
    if (/^[Fl][A-Za-z0-9_-]{27}$/.test(etag)) {
      if (etag !== actual.etag) return { ...record, verification: 'mismatch', reason: '本次云端 qetag 与原件分块摘要不符。' }
      return { ...record, verification: 'verified', reason: '本次匿名 HEAD 的七牛 qetag 与本地原件相符。' }
    }
    return { ...record, reason: '本次响应未提供可比较的七牛 qetag；仅大小或旧记录不足以确认摘要。' }
  } catch (error) {
    return { ...record, reason: '只读对象请求未完成，需检查网络、代理及本机环境，不能据此判定对象缺失。', error: errorDetails(error) }
  } finally { await response?.body?.cancel() }
}

export async function verifyResourceDelivery(sources, { root = projectRoot, request = fetch } = {}) {
  const policy = readDeliveryPolicy({ root })
  const used = new Set(sources)
  const entries = policy.resources.filter(entry => used.has(entry.source) && entry.delivery === 'qiniu')
  const resources = new Array(entries.length)
  let cursor = 0
  await Promise.all(Array.from({ length: Math.min(10, entries.length) }, async () => {
    while (cursor < entries.length) { const index = cursor++; resources[index] = await verifyObject(entries[index], root, request) }
  }))
  // 每轮完整替换报告，成功记录不继承旧失败的原因或错误详情。
  const report = { schemaVersion: 1, checkedAt: new Date().toISOString(), evidence: 'current-build-anonymous-head', policySha256: policyFingerprint(policy), network: networkEnvironment(), resources }
  writeFileAtomic(root, path.relative(root, verificationFile(root)).replaceAll('\\', '/'), JSON.stringify(report, null, 2) + '\n')
  return report
}
export function reportResourceDelivery(sources, { root = projectRoot } = {}) {
  const statuses = sources.map(source => getResourceDelivery(source, { root }))
  const counts = {}
  for (const status of statuses) {
    const state = status.delivery === 'local' ? 'local' : status.verification
    counts[state] = (counts[state] ?? 0) + 1
  }
  console.log('本次交付核验汇总（登记不等于云端可用，未读取旧上传记录）：', counts)
  for (const status of statuses.filter(status => status.delivery === 'pending' || status.delivery === 'qiniu' && status.verification !== 'verified')) console.warn(`[${status.verification}] ${status.source} -> ${status.key ?? '对象键待确认'}：${status.reason}`)
  console.log(`本次核验明细：${verificationFile(root)}；未回退本地，未触发上传。`)
  return counts
}
