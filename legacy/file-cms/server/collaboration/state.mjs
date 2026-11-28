import { mkdirSync, existsSync, readFileSync, writeFileSync, renameSync, rmSync, statSync, openSync, closeSync, fsyncSync, unlinkSync } from 'node:fs'
import path from 'node:path'
import { randomUUID } from 'node:crypto'

export class Fault extends Error {
  constructor(code, message, status = 400) { super(message); this.code = code; this.status = status }
}
export const fail = (code, message, status) => { throw new Fault(code, message, status) }
export function config() {
  return { root: path.resolve(process.env.ADMIN_DATA_DIR ?? '.admin-data') }
}
// Single-host file persistence. Every mutation holds the same cross-process lock.
// State is replaced atomically; an interrupted writer cannot truncate the live file.
const transactions = new Map()
const recordKey = (kind, id) => JSON.stringify([kind, id])
function readState(root) {
  const filename = path.join(root, 'state.json')
  if (!existsSync(filename)) return { version: 1, records: {} }
  try {
    const value = JSON.parse(readFileSync(filename, 'utf8'))
    if (value.version !== 1 || !value.records || Array.isArray(value.records) || typeof value.records !== 'object') throw new Error('Invalid format')
    return value
  } catch { fail('STATE_CORRUPT', '运行状态文件损坏，已停止写入，请从备份恢复。', 503) }
}
function alive(pid) {
  if (!Number.isSafeInteger(pid) || pid < 1) return false
  try { process.kill(pid, 0); return true } catch (error) { return error.code !== 'ESRCH' }
}
function readOwner(directory) {
  try { return JSON.parse(readFileSync(path.join(directory, 'owner.json'), 'utf8')) } catch { return null }
}
function removeLock(root, target) {
  if (path.dirname(path.resolve(target)) !== path.resolve(root) || !path.basename(target).startsWith('.state-')) fail('INVALID_PATH', '拒绝清理运行目录之外的锁。', 500)
  rmSync(target, { recursive: true, force: true })
}
function stale(directory) {
  const owner = readOwner(directory)
  if (owner) return !alive(owner.pid)
  try { return Date.now() - statSync(directory).mtimeMs > 30000 } catch { return false }
}
function acquireFileLock(root) {
  mkdirSync(root, { recursive: true, mode: 0o700 })
  const directory = path.join(root, '.state-lock')
  const recovery = path.join(root, '.state-recovery')
  const owner = { id: randomUUID(), pid: process.pid, created: Date.now() }
  if (existsSync(recovery)) fail('BUSY', '状态锁正在恢复，请稍后重试。', 409)
  try { mkdirSync(directory, { mode: 0o700 }) }
  catch (error) {
    if (error.code !== 'EEXIST') throw error
    if (!stale(directory)) fail('BUSY', '状态文件正在写入，请稍后重试。', 409)
    // One reaper at a time, so a competing recovery cannot move a new owner's lock.
    try { mkdirSync(recovery, { mode: 0o700 }) }
    catch { fail('BUSY', '状态锁正在恢复，请稍后重试。', 409) }
    try {
      writeFileSync(path.join(recovery, 'owner.json'), JSON.stringify(owner), { mode: 0o600 })
      if (!stale(directory)) fail('BUSY', '状态文件正在写入，请稍后重试。', 409)
      const abandoned = path.join(root, '.state-abandoned-' + randomUUID())
      renameSync(directory, abandoned)
      removeLock(root, abandoned)
      mkdirSync(directory, { mode: 0o700 })
    } finally { removeLock(root, recovery) }
  }
  try { writeFileSync(path.join(directory, 'owner.json'), JSON.stringify(owner), { flag: 'wx', mode: 0o600 }) }
  catch (error) { removeLock(root, directory); throw error }
  return () => {
    if (readOwner(directory)?.id === owner.id) removeLock(root, directory)
  }
}
function writeState(root, state) {
  const temporary = path.join(root, '.state-' + randomUUID() + '.tmp')
  let descriptor
  try {
    descriptor = openSync(temporary, 'wx', 0o600)
    writeFileSync(descriptor, JSON.stringify(state) + '\n')
    fsyncSync(descriptor)
    closeSync(descriptor); descriptor = undefined
    renameSync(temporary, path.join(root, 'state.json'))
    if (process.platform !== 'win32') {
      const directory = openSync(root, 'r')
      try { fsyncSync(directory) } finally { closeSync(directory) }
    }
  } finally {
    if (descriptor !== undefined) closeSync(descriptor)
    if (existsSync(temporary)) unlinkSync(temporary)
  }
}
export function initializeState() { atomic(() => {}) }
export function get(kind, id) {
  const root = config().root
  const state = transactions.get(root) ?? readState(root)
  return structuredClone(state.records[recordKey(kind, id)] ?? null)
}
export function all(kind) {
  const root = config().root
  const state = transactions.get(root) ?? readState(root)
  return Object.entries(state.records).filter(([key]) => JSON.parse(key)[0] === kind).map(([, value]) => structuredClone(value))
}
export function put(kind, id, value) {
  return atomic(() => { transactions.get(config().root).records[recordKey(kind, id)] = structuredClone(value); return value })
}
export function remove(kind, id) {
  return atomic(() => { delete transactions.get(config().root).records[recordKey(kind, id)] })
}
export function atomic(fn, { readOnly = false } = {}) {
  const root = config().root
  if (transactions.has(root)) return fn()
  const release = acquireFileLock(root)
  try {
    const state = readState(root)
    transactions.set(root, state)
    const result = fn()
    if (result && typeof result.then === 'function') fail('ASYNC_TRANSACTION', '文件事务中不能执行异步操作。', 500)
    if (!readOnly) writeState(root, state)
    return result
  } finally { transactions.delete(root); release() }
}
export function errorResponse(error) { return Response.json({error:error instanceof Fault ? error.message : '操作失败，请查看服务器日志。',code:error.code ?? 'INTERNAL'}, {status:error.status ?? 500,headers:{'cache-control':'no-store'}}) }

