import { copyFileSync, existsSync, mkdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { performance } from 'node:perf_hooks'
import { digest, hashFile } from './resource-files.mjs'

export const stamp = (filename) => {
  const info = statSync(filename, { bigint: true })
  return { size: String(info.size), mtimeNs: String(info.mtimeNs), ctimeNs: String(info.ctimeNs) }
}
export const sameStamp = (left, right) => left && right && left.size === right.size && left.mtimeNs === right.mtimeNs && left.ctimeNs === right.ctimeNs

export function renameWithRetry(source, destination) {
  for (let attempt = 0; ; attempt++) {
    try { renameSync(source, destination); return } catch (error) {
      if (process.platform !== 'win32' || !['EPERM', 'EACCES', 'EBUSY'].includes(error.code) || attempt >= 9) throw error
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 25 * (attempt + 1))
    }
  }
}

export function readCache(filename, version) {
  try {
    const cached = JSON.parse(readFileSync(filename, 'utf8'))
    if (cached.version === version && cached.checksum === digest(JSON.stringify(cached.data))) return cached.data
  } catch {}
  return null
}

export function writeChanged(filename, content) {
  if (existsSync(filename) && readFileSync(filename, 'utf8') === content) return false
  mkdirSync(path.dirname(filename), { recursive: true })
  const temporary = `${filename}.${process.pid}.tmp`
  try {
    writeFileSync(temporary, content, 'utf8')
    renameWithRetry(temporary, filename)
  } finally { rmSync(temporary, { force: true }) }
  return true
}

export function writeCache(filename, version, data) {
  return writeChanged(filename, JSON.stringify({ version, checksum: digest(JSON.stringify(data)), data }) + '\n')
}

export function copyChanged(source, destination) {
  mkdirSync(path.dirname(destination), { recursive: true })
  const temporary = `${destination}.${process.pid}.tmp`
  try {
    copyFileSync(source, temporary)
    renameWithRetry(temporary, destination)
  } finally { rmSync(temporary, { force: true }) }
}

export class HashCache {
  constructor(filename, metrics, fresh = false) {
    this.filename = filename
    this.previous = fresh ? {} : readCache(filename, 1) ?? {}
    this.current = {}
    this.metrics = metrics
  }

  async get(source, absolute, signature) {
    const previous = this.previous[source]
    let sha256
    if (sameStamp(previous, signature) && /^[a-f0-9]{64}$/.test(previous.sha256 ?? '')) {
      sha256 = previous.sha256
      this.metrics.hashHits++
    } else {
      const started = performance.now()
      sha256 = await hashFile(absolute)
      if (!sameStamp(signature, stamp(absolute))) throw new Error(`计算哈希时源文件发生变化：${source}`)
      this.metrics.hashMs += performance.now() - started
      this.metrics.hashRecomputed++
    }
    this.current[source] = { ...signature, sha256 }
    return sha256
  }

  commit() { writeCache(this.filename, 1, this.current) }
}

export async function acquireLock(filename) {
  mkdirSync(path.dirname(filename), { recursive: true })
  for (let attempt = 0; attempt < 600; attempt++) {
    try {
      writeFileSync(filename, JSON.stringify({ pid: process.pid }), { flag: 'wx' })
      return () => rmSync(filename, { force: true })
    } catch (error) {
      if (error.code !== 'EEXIST') throw error
      let owner
      try { owner = JSON.parse(readFileSync(filename, 'utf8')) } catch {}
      if (Number.isInteger(owner?.pid) && owner.pid > 0) {
        try { process.kill(owner.pid, 0) } catch (failure) {
          if (failure.code === 'ESRCH') { rmSync(filename, { force: true }); continue }
        }
      }
      await new Promise((resolve) => setTimeout(resolve, 100))
    }
  }
  throw new Error('资料生成锁等待超时，请检查正在运行的生成进程。')
}
