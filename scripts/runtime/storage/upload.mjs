import { randomUUID } from 'node:crypto'
import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { projectRoot } from '../../../src/core/filesystem/paths.mjs'
import { safePath } from '../../../src/core/filesystem/resource-files.mjs'
import { approvedManifest, manifestDigest, buildApprovedPlan, readApprovedManifest, target, uploadCache } from './upload-plan.mjs'
import { acquireApplyLock, assertTrustedQshell, findQshell, makeAdapter, makeRunner, redact } from './upload-qshell.mjs'
import { performUpload, summarize, validateTrial } from './upload-run.mjs'

export function optionsFrom(args) {
  const options = { apply: false, dryRun: false, manifest: approvedManifest, retries: 2 }
  for (let i = 0; i < args.length; i++) {
    const arg = args[i]
    if (arg === '--apply') options.apply = true
    else if (arg === '--dry-run') options.dryRun = true
    else if (arg === '--confirm') { options.dryRun = true; options.legacyConfirm = true }
    else if (arg === '--help') options.help = true
    else if (['--manifest', '--qshell', '--retries', '--trial', '--authorize-sha256'].includes(arg)) {
      if (!args[i + 1] || args[i + 1].startsWith('--')) throw new Error(`${arg} 缺少参数。`)
      if (arg === '--trial' && options.trial !== undefined) throw new Error('--trial 只能指定一个确切对象键。')
      options[arg.slice(2)] = args[++i]
    } else throw new Error(`不支持参数：${arg}；仅 --apply 可以写入。`)
  }
  if (options.apply && options.dryRun) throw new Error('--dry-run 不可与 --apply 混用。')
  if (!/^[0-3]$/.test(String(options.retries))) throw new Error('--retries 必须为 0 至 3。')
  options.retries = Number(options.retries)
  return options
}

export function makeTrialReceipt(results, trial, manifestSha256) {
  if (trial === undefined) return null
  validateTrial(results, trial)
  const summary = summarize(results)
  const entry = results.find(item => item.key === trial)
  if (!entry.selected || entry.status !== 'verified' || summary.conflicts || summary.failed || summary.ready) return null
  return { schemaVersion: 1, manifestSha256, key: entry.key, size: entry.size, sha256: entry.sha256, etag: entry.etag, contentType: entry.contentType, verifiedAt: new Date().toISOString() }
}

export function validateTrialReceipt(receipt, entries, manifestSha256) {
  if (!receipt || receipt.schemaVersion !== 1 || receipt.manifestSha256 !== manifestSha256 || typeof receipt.key !== 'string') throw new Error('缺少本确认清单的有效试传记录，禁止批量。')
  validateTrial(entries, receipt.key)
  const entry = entries.find(item => item.key === receipt.key)
  if (['size', 'sha256', 'etag', 'contentType'].some(field => receipt[field] !== entry[field]) || typeof receipt.verifiedAt !== 'string' || !Number.isFinite(Date.parse(receipt.verifiedAt))) throw new Error('试传记录与确认对象不一致，禁止批量。')
  return entry.key
}

function writeJsonAtomic(file, value) {
  const temporary = `${file}.${randomUUID()}.tmp`
  writeFileSync(temporary, `${JSON.stringify(value, null, 2)}\n`, { flag: 'wx', encoding: 'utf8' })
  renameSync(temporary, file)
}

export async function main(args = process.argv.slice(2)) {
  const options = optionsFrom(args)
  if (options.help) {
    console.log('storage:upload [--manifest 已确认清单] [--trial 确切对象键] [--dry-run | --apply --authorize-sha256 清单摘要] [--qshell 可执行文件] [--retries 0..3]')
    console.log('默认离线预演，不连接远端；仅 --apply 可向固定目标原子新增，重复执行自动核对已完成对象。')
    console.log('批量执行前需先用 --trial 对一个新增对象试传并核验；试传不会自动批量。')
    console.log('旧 --confirm 入口仅预演；不支持 --limit、--only、--retry，以免改变确认范围。')
    return
  }
  const manifest = readApprovedManifest(options.manifest)
  const manifestSha256 = manifestDigest(manifest)
  const plan = await buildApprovedPlan(manifest)
  validateTrial(plan.entries, options.trial)
  console.log(`清单 SHA-256：${manifestSha256}`)
  console.log(`目标：${target.bucket}/${target.prefix}；确认范围：${plan.entries.length} 个对象，${plan.bytes} 字节。`)
  if (!options.apply) {
    if (options.legacyConfirm) console.log('旧双击入口仅预演；如需写入，必须由操作者显式使用 --apply。')
    if (options.trial !== undefined) console.log(`试传选择：${options.trial}；其余 ${plan.entries.length - 1} 项本次不执行。`)
    console.log('离线预演完成：清单、路径、大小、SHA-256、七牛 qetag 和 MIME 已核验；没有访问或写入远端。')
    return { mode: 'dry-run', total: plan.entries.length, bytes: plan.bytes, selected: options.trial === undefined ? plan.entries.length : 1, notSelected: options.trial === undefined ? 0 : plan.entries.length - 1 }
  }

  if (options['authorize-sha256'] !== manifestSha256) throw new Error('真实上传（包括试传）必须在展示完整清单并取得明确确认后，显式提供 --authorize-sha256 本清单摘要。')
  for (const entry of plan.entries.filter(entry => options.trial === undefined || entry.key === options.trial)) console.log(`${entry.source} -> ${entry.key} (${entry.size} bytes)` )
  const executable = findQshell(options.qshell)
  await assertTrustedQshell(executable)
  safePath(projectRoot, '.cache/storage-upload', { optional: true })
  mkdirSync(uploadCache, { recursive: true })
  const release = acquireApplyLock(path.join(uploadCache, 'apply.lock'))
  const abort = new AbortController()
  const interrupt = () => { abort.abort(); console.error('收到中断，等待 qshell 退出后释放锁。') }
  process.once('SIGINT', interrupt)
  process.once('SIGTERM', interrupt)
  let runDirectory, adapter, lastResults = []
  try {
    const runs = safePath(projectRoot, '.cache/storage-upload/runs', { optional: true })
    mkdirSync(runs, { recursive: true })
    runDirectory = path.join(runs, `${new Date().toISOString().replace(/[:.]/g, '-')}-${randomUUID()}`)
    mkdirSync(runDirectory)
    const receiptPath = safePath(projectRoot, '.cache/storage-upload/trial-confirmed.json', { optional: true })
    let requiredRemoteKey
    if (options.trial === undefined) {
      let receipt
      try { receipt = JSON.parse(readFileSync(receiptPath, 'utf8')) } catch { throw new Error('请先成功试传并核验一个新增对象，再执行完整批量。') }
      requiredRemoteKey = validateTrialReceipt(receipt, plan.entries, manifestSha256)
    }
    const run = makeRunner(executable, abort.signal)
    adapter = makeAdapter(run, runDirectory, executable, { assertLock: release.assertHeld, manifestSha256 })
    const save = async results => {
      lastResults = results
      writeJsonAtomic(path.join(runDirectory, 'results.json'), { target, manifest: options.manifest, manifestSha256, trial: options.trial ?? null, summary: summarize(results), entries: results })
    }
    const results = await performUpload(plan.entries, { adapter, apply: true, trial: options.trial, requiredRemoteKey, retries: options.retries, onUpdate: save, signal: abort.signal })
    const receipt = makeTrialReceipt(results, options.trial, manifestSha256)
    if (receipt) {
      release.assertHeld()
      writeJsonAtomic(receiptPath, receipt)
      console.log('新增对象试传已核验并记录；不会自动开始批量。')
    } else if (options.trial !== undefined) console.log('本次没有新增对象的成功核验记录；如仍需批量，请选择远端不存在的确认对象试传。')
    const summary = summarize(results)
    console.log('逐对象远端核验结果：', summary)
    console.log(`运行目录：${runDirectory}`)
    if (summary.failed || summary.conflicts || summary.ready || abort.signal.aborted) process.exitCode = 1
    return { mode: 'apply', runDirectory, summary }
  } finally {
    process.removeListener('SIGINT', interrupt)
    process.removeListener('SIGTERM', interrupt)
    try { adapter?.cleanup(lastResults) } catch { console.error('本次暂存未能安全清理，请人工检查运行目录。'); process.exitCode = 1 }
    release()
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main().catch(error => { console.error(redact(error.message)); process.exitCode = 1 })
