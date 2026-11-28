import { writeFileSync, mkdirSync } from 'node:fs'
import path from 'node:path'
import { parseArgs } from 'node:util'
import { fileURLToPath } from 'node:url'
import { projectRoot } from '../../../src/core/filesystem/paths.mjs'
import { collectFiles, safePath } from '../../../src/core/filesystem/resource-files.mjs'
import { inspectFile } from '../../../src/core/filesystem/resource-digest.mjs'
import { writeFileAtomic } from '../../../src/core/model/model-io.mjs'
import { deliveryFile, deliveryTarget, plannedDelivery, proposedObjectKey, resourceUrl, readDeliveryPolicy } from '../../../src/site/build/resource-delivery.mjs'

async function refreshPolicy() {
  const resources = []
  for (const locale of ['zh-CN', 'en']) {
    const directory = `content/${locale}/products`
    for (const file of collectFiles(safePath(projectRoot, directory))) {
      if (file.path.endsWith('.md')) continue
      const source = `${directory}/${file.path}`
      const purpose = plannedDelivery(source)
      const originalName = path.posix.basename(file.path)
      const key = proposedObjectKey(source, originalName)
      if (!key) throw new Error(`对象键不符合规范：${source}`)
      const { size, sha256 } = await inspectFile(safePath(projectRoot, source))
      resources.push({ source, key, ...purpose, originalName, size, sha256 })
    }
  }
  const policy = { schemaVersion: 2, origin: deliveryTarget.domain, resources }
  writeFileAtomic(projectRoot, deliveryFile, JSON.stringify(policy, null, 2) + '\n')
  return policy
}

export async function planDelivery({ refreshDelivery = false, output = '.cache/storage-upload/current-plan.json' } = {}) {
  const destination = safePath(projectRoot, output, { optional: true })
  const relative = path.relative(path.join(projectRoot, '.cache/storage-upload'), destination)
  if (!relative || relative.startsWith('..') || path.isAbsolute(relative)) throw new Error('计划输出必须位于 .cache/storage-upload 的文件中。')
  const { resources } = refreshDelivery ? await refreshPolicy() : readDeliveryPolicy()
  const candidates = [], pending = [], local = []
  for (const entry of resources) {
    if (entry.delivery === 'pending') { pending.push(entry); continue }
    if (entry.delivery === 'local') { local.push(entry); continue }
    const { source, key, originalName } = entry
    const { size, sha256, etag, contentType } = await inspectFile(safePath(projectRoot, source))
    if (entry.size !== size || entry.sha256 !== sha256 || key !== proposedObjectKey(source, originalName)) throw new Error(`正式交付登记与原件不一致：${source}`)
    candidates.push({ source, proposedKey: key, expectedUrl: resourceUrl(key), bytes: size, sha256, qetag: etag, contentType, kind: contentType.startsWith('image/') ? 'image' : 'attachment', originalName })
  }
  const plan = { schemaVersion: 2, target: deliveryTarget, candidates, pending, local }
  mkdirSync(path.dirname(destination), { recursive: true })
  writeFileSync(destination, JSON.stringify(plan, null, 2) + '\n')
  console.log(`交付计划：七牛候选 ${candidates.length}、本地 ${local.length}、待确认 ${pending.length}。${destination}`)
  return plan
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { values } = parseArgs({ options: { 'refresh-delivery': { type: 'boolean' }, output: { type: 'string' } } })
  planDelivery({ refreshDelivery: values['refresh-delivery'], output: values.output }).catch(error => { console.error(error); process.exitCode = 1 })
}
