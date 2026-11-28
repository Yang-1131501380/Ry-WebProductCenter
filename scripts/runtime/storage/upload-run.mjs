import { setTimeout as wait } from 'node:timers/promises'

export function summarize(results) {
  const count = status => results.filter(entry => entry.status === status).length
  const selected = results.filter(entry => entry.selected).length
  return { total: results.length, selected, notSelected: results.length - selected, verified: count('verified'), skipped: count('same-content'), conflicts: count('conflict'), failed: count('failed'), ready: count('ready') }
}

export function matches(entry, remote) {
  return Boolean(remote && remote.etag === entry.etag && remote.size === entry.size)
}

const correctMime = (entry, remote) => typeof remote.contentType === 'string' && remote.contentType.split(';')[0].trim().toLowerCase() === entry.contentType

export function validateTrial(entries, trial) {
  if (trial === undefined) return
  if (typeof trial !== 'string' || !trial || entries.filter(entry => entry.key === trial).length !== 1) throw new Error('试传对象键必须精确匹配确认清单中的唯一一项。')
}

/** @param {{ adapter: ReturnType<typeof import('./upload-qshell.mjs').makeAdapter>, apply?: boolean,
 * trial?: string, requiredRemoteKey?: string, retries?: number, onUpdate?: (rows: unknown[]) => (void | Promise<void>),
 * signal?: AbortSignal, delay?: (ms: number) => Promise<unknown> }} options */
export async function performUpload(entries, options) {
  const { apply = false, adapter, trial, requiredRemoteKey, retries = 2, onUpdate, signal, delay = wait } = options
  if (!Number.isInteger(retries) || retries < 0 || retries > 3) throw new Error('重试次数必须为 0 至 3。')
  validateTrial(entries, trial)
  validateTrial(entries, requiredRemoteKey)
  if (trial !== undefined && requiredRemoteKey !== undefined) throw new Error('试传和批量试传记录不能同时指定。')
  const results = entries.map(entry => {
    const selected = trial === undefined || entry.key === trial
    return { ...entry, selected, status: selected ? 'ready' : 'not-selected' }
  })
  const update = async () => onUpdate?.(results)
  const failReady = reason => {
    for (const entry of results) if (entry.status === 'ready') { entry.status = 'failed'; entry.error = reason }
  }
  const reconcile = snapshot => {
    for (const entry of results) {
      if (entry.status === 'conflict' || entry.status === 'failed') continue
      const remote = snapshot.get(entry.key)
      if (!remote) {
        if (entry.status === 'same-content' || entry.status === 'verified') { entry.status = 'failed'; entry.error = '已核验对象在远端消失。' }
        continue
      }
      entry.remote = remote
      if (!matches(entry, remote)) { entry.status = 'conflict'; entry.error = '同键对象内容不同；不覆盖。' }
      else if (!correctMime(entry, remote)) { entry.status = 'failed'; entry.error = '远端 MIME 不符；不修改元数据。' }
      else if (entry.status === 'ready') entry.status = 'same-content'
    }
  }
  const failed = () => results.some(entry => entry.status === 'conflict' || entry.status === 'failed')
  const readRemote = async () => {
    try { return await adapter.list() } catch {
      for (const entry of results) if (entry.status !== 'conflict') {
        if (entry.selected) entry.status = 'failed'
        entry.error = '远端列表不可用，无法安全核对。'
      }
      return null
    }
  }

  let snapshot = await readRemote()
  if (snapshot && requiredRemoteKey !== undefined && !snapshot.has(requiredRemoteKey)) {
    const entry = results.find(item => item.key === requiredRemoteKey)
    entry.status = 'failed'
    entry.error = '此前成功试传的对象已不在远端，禁止批量。'
  }
  if (snapshot) reconcile(snapshot)
  await update()
  if (!apply) return results
  if (!snapshot || failed() || signal?.aborted) {
    failReady(signal?.aborted ? '运行中断。' : '预检失败，未上传。')
    await update()
    return results
  }

  // 完整清单远端预检后，仅暂存本次选中的对象；任何暂存失败都阻止写入。
  for (const entry of results.filter(item => item.status === 'ready')) {
    if (signal?.aborted) break
    try { await adapter.stage(entry) } catch { entry.status = 'failed'; entry.error = '源文件暂存或校验失败。'; break }
  }
  if (signal?.aborted || failed()) {
    failReady(signal?.aborted ? '运行中断。' : '暂存失败，未上传。')
    await update()
    return results
  }
  snapshot = await readRemote()
  if (snapshot) reconcile(snapshot)
  if (!snapshot || failed() || signal?.aborted) {
    failReady(signal?.aborted ? '运行中断。' : '写入前预检失败，未上传。')
    await update()
    return results
  }
  await update()

  for (const entry of results) {
    if (entry.status !== 'ready') continue
    for (let attempt = 1; attempt <= retries + 1; attempt++) {
      if (signal?.aborted) break
      let command
      try { command = await adapter.upload(entry) } catch {
        entry.status = 'failed'
        entry.error = '上传安全检查失败或子进程异常，已停止。'
        break
      }
      entry.attempts = attempt
      entry.commandCode = command.code
      snapshot = await readRemote()
      if (!snapshot) break
      reconcile(snapshot)
      // 七牛对并发出现的同内容对象也可能返回成功，不能声称一定由本进程创建。
      if (entry.status === 'same-content' && command.code === 0) entry.status = 'verified'
      await update()
      if (failed() || entry.status !== 'ready') break
      if (attempt <= retries && !signal?.aborted) await delay(1000 * attempt)
    }
    if (entry.status === 'ready') { entry.status = 'failed'; entry.error = signal?.aborted ? '运行中断。' : '重试后仍未核验到对象。' }
    if (failed() || signal?.aborted) { failReady('前一对象失败或冲突，未继续上传。'); break }
  }
  if (signal?.aborted) failReady('运行中断。')
  await update()
  return results
}
