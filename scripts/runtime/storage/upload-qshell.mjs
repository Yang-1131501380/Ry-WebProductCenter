import { spawn } from 'node:child_process'
import { createHash, randomUUID } from 'node:crypto'
import { copyFileSync, existsSync, linkSync, lstatSync, mkdirSync, readFileSync, readdirSync, rmdirSync, statSync, unlinkSync, utimesSync, writeFileSync, constants } from 'node:fs'
import path from 'node:path'
import { hashFile, safePath } from '../../../src/core/filesystem/resource-files.mjs'
import { projectRoot } from '../../../src/core/filesystem/paths.mjs'
import { target, verifyFile } from './upload-plan.mjs'

// 与七牛官方 v2.19.2 Windows amd64 发布包内的 qshell.exe 一致。
// 该版本 fput/rput 在 overwrite=false 时签发 insertOnly=1；未知二进制禁止写入。
export const trustedQshellSha256 = '85d72280438c0801f51f54d021b93dfc8c1744ce21228144ae6ac3d44d8a6537'

export function redact(value) {
  return String(value).replace(/\b(?:QBox|Qiniu|Bearer)\s+[^\s"']+/gi, '[REDACTED AUTH]')
    .replace(/\b[A-Za-z0-9_-]{20,}:[A-Za-z0-9_-]{20,}(?::[A-Za-z0-9_=-]+)?/g, '[REDACTED TOKEN]')
    .replace(/([?&](?:token|sign|signature|access_key|secret_key)=)[^&\s"']+/gi, '$1[REDACTED]')
    .replace(/((?:access[_-]?key|secret[_-]?key|authorization|uptoken|\bAK|\bSK)["']?\s*[:=]\s*["']?)[^\s,"'}]+/gi, '$1[REDACTED]')
}

export function findQshell(explicit) {
  const directories = (process.env.PATH ?? '').split(path.delimiter).map(directory => directory.replace(/^"|"$/g, ''))
  const candidates = explicit ? [path.resolve(explicit)] : directories.flatMap(directory => (process.platform === 'win32' ? ['qshell.exe', 'qshell.ps1', 'qshell.cmd'] : ['qshell']).map(name => path.join(directory, name)))
  for (const candidate of candidates) {
    if (!existsSync(candidate) || !statSync(candidate).isFile()) continue
    if (/\.exe$/i.test(candidate)) return candidate
    const ps1 = candidate.replace(/\.cmd$/i, '.ps1')
    if (existsSync(ps1)) {
      const match = /\$basedir[\\/](node_modules[\\/][^"\r\n]+\.[cm]?js)/.exec(readFileSync(ps1, 'utf8'))
      if (match) {
        const entry = path.resolve(path.dirname(ps1), match[1])
        const native = path.resolve(path.dirname(entry), '../bin/windows-amd64/qshell.exe')
        if (existsSync(native)) return native
      }
    }
  }
  throw new Error('找不到已验证的 Windows qshell 可执行文件。')
}

export async function assertTrustedQshell(executable) {
  if (!/\.exe$/i.test(executable) || await hashFile(executable) !== trustedQshellSha256) throw new Error('qshell 二进制未通过原子仅新增能力校验，禁止远程写入。')
}

export function acquireApplyLock(filename) {
  const token = randomUUID()
  try { writeFileSync(filename, JSON.stringify({ pid: process.pid, token, started: new Date().toISOString() }), { flag: 'wx' }) } catch (error) {
    if (error.code === 'EEXIST') throw new Error('已有上传锁；请人工核对进程后处理旧锁，不自动抢占。')
    throw error
  }
  const assertHeld = () => {
    const info = lstatSync(filename)
    if (info.isSymbolicLink() || !info.isFile()) throw new Error('上传锁不再是普通文件。')
    const lock = JSON.parse(readFileSync(filename, 'utf8'))
    if (lock.token !== token || lock.pid !== process.pid) throw new Error('上传锁所有权已变化，禁止继续。')
  }
  const release = () => { assertHeld(); unlinkSync(filename) }
  release.assertHeld = assertHeld
  return release
}

/** @param {string} executable @param {AbortSignal} [signal] @param {{ spawnProcess?: typeof spawn }} [options] */
export function makeRunner(executable, signal, { spawnProcess = spawn } = {}) {
  return async (args, { timeout = 120000 } = {}) => {
    if (!['fput', 'rput', 'listbucket2'].includes(args[0])) throw new Error('不允许的 qshell 命令。')
    if (signal?.aborted) return { code: 130, output: '' }
    return new Promise(resolve => {
      let output = '', error, timer
      const child = spawnProcess(executable, args, { cwd: projectRoot, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'], signal })
      for (const stream of [child.stdout, child.stderr]) stream?.on('data', chunk => { if (output.length < 1024 * 1024) output += chunk.toString('utf8').slice(0, 1024 * 1024 - output.length) })
      child.on('error', value => { error = value })
      // AbortError 早于 close；必须等可执行文件退出后才能释放上传锁。
      child.on('close', code => { clearTimeout(timer); resolve({ code: code ?? (signal?.aborted ? 130 : 1), output: redact(output), error: error ? 'qshell 子进程异常' : undefined }) })
      timer = setTimeout(() => child.kill(), timeout)
    })
  }
}

export function parseListing(text) {
  // 固定版本的 listbucket2 为输出文件写入完整表头，即使结果为空也有表头和换行。
  const header = 'Key\tFileSize\tHash\tPutTime\tMimeType\tFileType\tEndUser'
  if (typeof text !== 'string' || !text.endsWith('\n')) throw new Error('qshell 对象清单缺失或截断。')
  const lines = text.replace(/^\uFEFF/, '').split(/\r?\n/)
  lines.pop()
  if (lines.shift() !== header) throw new Error('qshell 对象清单表头无效。')
  const objects = new Map()
  for (const line of lines) {
    const fields = line.split('\t')
    const size = Number(fields[1])
    if (fields.length !== 7 || !fields[0].startsWith(target.prefix) || !/^\d+$/.test(fields[1]) || !Number.isSafeInteger(size) ||
        !/^[Fl][A-Za-z0-9_-]{27}$/.test(fields[2]) || !/^\d+$/.test(fields[3]) || !/^[^\s;]+\/[^\s;]+(?:;[^\r\n]*)?$/.test(fields[4]) || !/^\d+$/.test(fields[5])) {
      throw new Error('qshell 对象清单格式无效，不能假定远端为空。')
    }
    if (objects.has(fields[0])) throw new Error(`远端清单对象重复：${fields[0]}`)
    objects.set(fields[0], { key: fields[0], size, etag: fields[2], putTime: fields[3], contentType: fields[4] })
  }
  return objects
}

export function uploadArguments(entry, staged) {
  const large = entry.size > 8 * 1024 * 1024
  return [large ? 'rput' : 'fput', target.bucket, entry.key, staged, '--overwrite=false', '--mimetype', entry.contentType, '--detect-mime=-1', ...(large ? ['--resumable-api-v2=true', '--worker', '2'] : [])]
}

// 内容寻址快照的稳定时间戳供 qshell/Go SDK 重启后识别同一个分块记录。
const stableSnapshotTime = new Date('2000-01-01T00:00:00.000Z')
const largeFileThreshold = 8 * 1024 * 1024

/** @param {{ root?: string, verifyExecutable?: typeof assertTrustedQshell, assertLock: () => void, manifestSha256: string }} options */
export function makeAdapter(run, runDirectory, executable, { root = projectRoot, verifyExecutable = assertTrustedQshell, assertLock, manifestSha256 }) {
  if (!/^[a-f0-9]{64}$/.test(manifestSha256 ?? '')) throw new Error('需要当前明确清单的摘要。')
  if (typeof assertLock !== 'function') throw new Error('上传适配器必须持有本项目上传锁。')
  const stageRoot = path.join(runDirectory, 'files')
  const resumeRoot = path.join(root, '.cache/storage-upload/resume', manifestSha256)
  const checked = absolute => safePath(root, path.relative(root, absolute).replaceAll('\\', '/'), { optional: true })
  checked(runDirectory)
  let listing = 0
  const staged = new Map()
  const sourceFor = entry => {
    const source = safePath(root, entry.source)
    if (source !== entry.absolute) throw new Error('源路径发生变化。')
    return source
  }
  const snapshotDirectoryFor = entry => {
    const identity = createHash('sha256').update(JSON.stringify([target.bucket, entry.key, entry.source, entry.size, entry.sha256, entry.etag, entry.contentType])).digest('hex')
    return checked(path.join(resumeRoot, identity))
  }
  const checkSnapshot = async (entry, file, persistent) => {
    const name = checked(file), info = lstatSync(name)
    if (info.isSymbolicLink() || !info.isFile() || info.nlink !== 1) throw new Error(`暂存不是独立的普通文件：${entry.source}`)
    await verifyFile(entry, name)
    if (persistent && statSync(checked(file)).mtimeMs !== stableSnapshotTime.getTime()) throw new Error(`续传快照时间戳变化：${entry.source}`)
  }
  const resumeSnapshot = async (entry, source) => {
    const directory = snapshotDirectoryFor(entry), extension = path.extname(entry.source)
    mkdirSync(directory, { recursive: true })
    const uuid = '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}'
    const snapshotPattern = new RegExp(`^snapshot-(${uuid})$`)
    const pendingPattern = new RegExp(`^pending-${uuid}$`)
    const snapshots = [], pending = new Set()
    for (const name of readdirSync(checked(directory))) {
      const file = checked(path.join(directory, name)), info = lstatSync(file)
      if (info.isSymbolicLink() || !info.isFile()) throw new Error('续传目录包含非普通文件。')
      if (pendingPattern.test(name)) { pending.add(name); continue }
      const stem = extension && name.endsWith(extension) ? name.slice(0, -extension.length) : extension ? '' : name
      const match = snapshotPattern.exec(stem)
      if (!match) throw new Error('续传目录包含未知数据。')
      snapshots.push({ file, id: match[1] })
    }
    if (snapshots.length > 1) throw new Error('同一确认对象有多个续传快照，禁止选择。')
    if (snapshots.length) {
      const { file, id } = snapshots[0]
      const interrupted = `pending-${id}`
      if (pending.has(interrupted)) {
        const part = checked(path.join(directory, interrupted)), original = lstatSync(file), partial = lstatSync(part)
        if (original.nlink !== 2 || original.dev !== partial.dev || original.ino !== partial.ino) throw new Error('续传快照与中断暂存不一致。')
        unlinkSync(part)
      }
      return file
    }
    // 文件名在一次快照生命周期内固定；新建快照使用新身份，避免误用已失效的旧分片记录。
    const id = randomUUID(), file = checked(path.join(directory, `snapshot-${id}${extension}`))
    const temporary = checked(path.join(directory, `pending-${id}`))
    let created = false
    try {
      copyFileSync(source, temporary, constants.COPYFILE_EXCL)
      created = true
      utimesSync(checked(temporary), stableSnapshotTime, stableSnapshotTime)
      await checkSnapshot(entry, temporary, true)
      assertLock()
      // 同一目录硬链接以不覆盖方式原子发布；不支持时停止，不降级覆盖。
      linkSync(checked(temporary), checked(file))
    } finally {
      if (created && existsSync(checked(temporary))) unlinkSync(checked(temporary))
    }
    return file
  }
  return {
    async list() {
      assertLock()
      const file = checked(path.join(runDirectory, `remote-${++listing}.tsv`))
      const result = await run(['listbucket2', target.bucket, '--prefix', target.prefix, '--show-fields', 'Key,FileSize,Hash,PutTime,MimeType,FileType,EndUser', '--max-retry', '2', '--outfile', file])
      assertLock()
      if (result.code !== 0 || !existsSync(file)) throw new Error('远端只读预检失败。')
      return parseListing(readFileSync(checked(file), 'utf8'))
    },
    async stage(entry) {
      assertLock()
      const source = sourceFor(entry)
      await verifyFile(entry, source)
      assertLock()
      const persistent = entry.size > largeFileThreshold
      let file
      if (persistent) {
        file = await resumeSnapshot(entry, source)
      } else {
        mkdirSync(checked(stageRoot), { recursive: true })
        file = checked(path.join(stageRoot, `${createHash('sha256').update(entry.source).digest('hex')}${path.extname(entry.source)}`))
        copyFileSync(source, file, constants.COPYFILE_EXCL)
        staged.set(entry.key, { file, persistent })
      }
      await checkSnapshot(entry, file, persistent)
      assertLock()
      staged.set(entry.key, { file, persistent })
    },
    async upload(entry) {
      assertLock()
      const snapshotInfo = staged.get(entry.key)
      if (!snapshotInfo) throw new Error('对象不在本次已校验暂存中。')
      await verifyExecutable(executable)
      await verifyFile(entry, sourceFor(entry))
      await checkSnapshot(entry, snapshotInfo.file, snapshotInfo.persistent)
      assertLock()
      return run(uploadArguments(entry, checked(snapshotInfo.file)), { timeout: entry.size > largeFileThreshold ? 3600000 : 900000 })
    },
    cleanup(results = []) {
      assertLock()
      const verified = new Set(results.filter(entry => entry.selected && ['verified', 'same-content'].includes(entry.status)).map(entry => entry.key))
      for (const [key, item] of staged) {
        if (item.persistent && !verified.has(key)) continue
        const destination = checked(item.file)
        if (existsSync(destination)) unlinkSync(destination)
      }
      const directory = checked(stageRoot)
      if (existsSync(directory)) rmdirSync(directory)
    }
  }
}
