import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import path from 'node:path'
import { parseArgs } from 'node:util'
import { projectRoot, cacheRoot } from '../../../src/core/filesystem/paths.mjs'
import { safePath } from '../../../src/core/filesystem/resource-files.mjs'
import { inspectFile } from '../../../src/core/filesystem/resource-digest.mjs'
import { writeChanged } from '../../../src/core/filesystem/generation-cache.mjs'
import { packCategoryBundle } from '../../../src/site/build/category-bundles.mjs'
import { planCurrentCategoryBundles } from '../../../src/site/build/prepare-docs.mjs'
import { bundleManifestPath, bundlePrefix, categoryBundleKey, readCategoryBundleManifest, verifyCategoryBundle } from '../../../src/site/build/category-bundle-delivery.mjs'
import { deliveryTarget } from '../../../src/site/build/resource-delivery.mjs'
import { acquireApplyLock, assertTrustedQshell, findQshell, makeRunner, uploadArguments, parseListing } from './upload-qshell.mjs'

const legacyPrefix = '/assets/bundles/categories/'

function migrationPlan(plan) {
  const { categoryBundles } = JSON.parse(readFileSync(path.join(cacheRoot, 'generated/site-data.json'), 'utf8'))
  const current = new Map(plan.map(bundle => [bundle.key, bundle]))
  if (categoryBundles?.length !== current.size) throw new Error('旧分类包索引与当前分类包数量不一致。')
  return categoryBundles.map(item => {
    const key = categoryBundleKey(item.product, item.category)
    const bundle = current.get(key)
    current.delete(key)
    if (!item.url.startsWith(legacyPrefix) || bundle?.fingerprint !== item.fingerprint || bundle.filename !== item.filename) throw new Error(`旧分类包与当前计划不匹配：${key}`)
    return { ...item, key, legacyFile: safePath(path.join(projectRoot, 'dist'), decodeURIComponent(item.url).slice(1)) }
  })
}

async function listObjects(run, work) {
  const listing = path.join(work, 'objects.tsv')
  const listed = await run(['listbucket2', deliveryTarget.bucket, '--prefix', bundlePrefix, '--show-fields', 'Key,FileSize,Hash,PutTime,MimeType,FileType,EndUser', '--max-retry', '2', '--outfile', listing])
  if (listed.code !== 0) throw new Error(`七牛对象列表读取失败：${listed.output}`)
  return parseListing(readFileSync(listing, 'utf8'))
}

const identical = (left, right) => left?.size === right.size && left?.etag === right.etag

async function publishFile(bundle, file, { remote, run, replacements }) {
  const { size, sha256, etag, contentType } = await inspectFile(file)
  if (contentType !== 'application/zip' || bundle.legacyFile && (size !== bundle.size || sha256 !== bundle.sha256)) throw new Error(`分类包文件与计划不匹配：${bundle.key}`)
  const { key, fingerprint, filename } = bundle
  const entry = { key, fingerprint, filename, size, sha256, etag }
  const existing = remote.get(key)
  if (identical(existing, entry)) return { entry, action: '已存在' }
  if (existing && !replacements.has(key)) throw new Error(`规范键已存在不同内容：${key}；更新时使用 --replace ${key}。`)
  const args = uploadArguments({ ...entry, contentType }, file)
  if (existing) args[4] = '--overwrite=true'
  args.push('--up-host', 'https://upload-z2.qiniup.com')
  for (let attempt = 1; attempt <= 4; attempt++) {
    const uploaded = await run(args, { timeout: 1800000 })
    if (uploaded.code === 0) return { entry, action: existing ? '已更新' : '已上传' }
    if (attempt === 4 || uploaded.code === 130) throw new Error(`七牛上传失败：${key}\n${uploaded.output.slice(-2500)}`)
    console.warn(`上传连接中断，重试 ${attempt}/3：${key}`)
  }
}

async function publishBundle(bundle, context) {
  const known = context.previous.get(bundle.key)
  if (!bundle.legacyFile && known?.fingerprint === bundle.fingerprint && known.filename === bundle.filename && identical(context.remote.get(bundle.key), known)) {
    return { entry: known, action: '已存在' }
  }
  if (bundle.legacyFile) return publishFile(bundle, bundle.legacyFile, context)
  const work = mkdtempSync(path.join(context.work, 'zip-'))
  try {
    const staging = path.join(work, 'source')
    mkdirSync(staging)
    const archive = path.join(work, 'bundle.zip')
    await packCategoryBundle(bundle, staging, archive)
    return await publishFile(bundle, archive, context)
  } finally { rmSync(safePath(context.work, path.basename(work)), { recursive: true, force: true }) }
}

async function publishAll(plan, context) {
  const entries = []
  let cursor = 0, done = 0
  const workers = Array.from({ length: Math.min(context.concurrency, plan.length) }, async () => {
    while (cursor < plan.length) {
      const index = cursor++
      const { entry, action } = await publishBundle(plan[index], context)
      await verifyCategoryBundle(entry)
      entries[index] = entry
      console.log(`[${++done}/${plan.length}] ${action} HEAD 200 ${entry.size} ${entry.etag} ${entry.key}`)
    }
  })
  const outcomes = await Promise.allSettled(workers)
  const failures = outcomes.filter(outcome => outcome.status === 'rejected')
  if (failures.length) throw new AggregateError(failures.map(outcome => outcome.reason), '分类包未全部通过上传核验。')
  return entries
}

async function main() {
  const { values } = parseArgs({ options: {
    'from-dist': { type: 'boolean' }, publish: { type: 'boolean' }, replace: { type: 'string', multiple: true }, help: { type: 'boolean' }, qshell: { type: 'string' }
  } })
  if (values.help) {
    console.log('npm run storage:bundles -- --publish [--replace <规范对象键>] [--qshell <exe>]：按当前资料打包并上传，逐包匿名核验后更新清单。\n' +
      'npm run storage:bundles -- --from-dist：一次性迁移旧 dist 成品；上传核验通过后运行 npm run docs:build。\n' +
      '稳定键更新后，若 CDN 尚缓存旧内容，请刷新对应七牛 CDN 文件地址，再重跑命令。')
    return
  }
  if (Boolean(values.publish) === Boolean(values['from-dist']) || values['from-dist'] && values.replace) throw new Error('请选择 --publish 或 --from-dist；仅 --publish 可显式更新指定规范键。')
  const executable = findQshell(values.qshell)
  await assertTrustedQshell(executable)
  const abort = new AbortController()
  const stop = () => abort.abort()
  const run = makeRunner(executable, abort.signal)
  mkdirSync(cacheRoot, { recursive: true })
  const release = acquireApplyLock(safePath(projectRoot, '.cache/docs-site/category-bundles.lock', { optional: true }))
  process.once('SIGINT', stop)
  process.once('SIGTERM', stop)
  try {
    const plan = await planCurrentCategoryBundles()
    const bundles = values['from-dist'] ? migrationPlan(plan) : plan
    const replacements = new Set(values.replace ?? [])
    for (const key of replacements) if (!plan.some(bundle => bundle.key === key)) throw new Error(`不是当前分类包对象键：${key}`)
    const work = mkdtempSync(safePath(projectRoot, '.cache/docs-site/category-upload-', { optional: true }))
    try {
      const remote = await listObjects(run, work)
      const manifest = path.join(projectRoot, bundleManifestPath)
      const previous = existsSync(manifest) ? readCategoryBundleManifest(projectRoot) : new Map()
      const entries = await publishAll(bundles, { previous, remote, run, work, replacements, concurrency: values['from-dist'] ? 8 : 2 })
      writeChanged(manifest, JSON.stringify({ schemaVersion: 1, bundles: entries }, null, 2) + '\n')
    } finally { rmSync(safePath(cacheRoot, path.basename(work)), { recursive: true, force: true }) }
  } finally {
    process.off('SIGINT', stop)
    process.off('SIGTERM', stop)
    release()
  }
}

try { await main() } catch (error) { console.error(error); process.exitCode = 1 }
