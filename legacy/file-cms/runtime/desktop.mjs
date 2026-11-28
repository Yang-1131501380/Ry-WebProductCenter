import { networkInterfaces } from 'node:os'
// Double-click launcher; the supervisor owns its child, stop never guesses a PID.
import { spawn, execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { createServer } from 'node:http'
import { createServer as createNetServer } from 'node:net'
import { randomBytes, createHash } from 'node:crypto'
import { existsSync, readFileSync, writeFileSync, mkdirSync, openSync, closeSync, unlinkSync } from 'node:fs'
import { fileURLToPath, pathToFileURL } from 'node:url'
import path from 'node:path'
const run = promisify(execFile)
import { projectRoot } from '../../../src/shared/filesystem/paths.mjs'
const root = projectRoot
const data = path.resolve(process.env.ADMIN_DESKTOP_DATA_DIR ?? path.join(root, '.admin-data'))
const stateFile = path.join(data, 'desktop-launcher.json')
const lockFile = path.join(data, 'desktop-launcher.lock')
const key = createHash('sha256').update(path.resolve(root)).digest('hex').slice(0, 20)
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms))
const readState = () => { try { return JSON.parse(readFileSync(stateFile, 'utf8')) } catch { return null } }
async function control(state, action) {
  if (!state || state.key !== key) return null
  try { const response = await fetch(`http://127.0.0.1:${state.controlPort}/${action}`, { method: action === 'stop' ? 'POST' : 'GET', headers: { authorization: `Bearer ${state.controlToken}` }, signal: AbortSignal.timeout(1500) }); return response.ok ? response.json() : null } catch { return null }
}

// 自动化复用桌面登录与既有编辑接口，凭据仅留在进程内，不绕过正式版本冲突和编辑占用。
async function editorRequest(state, input) {
  if (!(await control(state, 'health'))?.ready) throw new Error('本项目桌面后台尚未就绪。')
  const origin = new URL(state.origin)
  if (origin.protocol !== 'http:' || !['127.0.0.1', 'localhost', '[::1]'].includes(origin.hostname)) throw new Error('桌面后台地址不是本机回环地址。')
  if (!input || typeof input.route !== 'string') throw new Error('需要编辑接口路径。')
  const route = new URL(input.route, 'http://editor.local/')
  const action = route.pathname.slice(1)
  const method = input.method ?? 'GET'
  const readable = ['bootstrap', 'docs-preview', 'render', 'lease', 'save'].includes(action) || /^resources\/(?:chapter|manual):[a-z0-9/-]+$/.test(action)
  if (route.origin !== 'http://editor.local' || !readable || !['GET', ...(action === 'lease' ? ['POST'] : action === 'save' ? ['POST'] : [])].includes(method)) throw new Error('仅支持读取编辑资源、管理编辑占用和手动保存正式文件。')
  const entered = await fetch(`${state.origin}/desktop/enter?token=${state.token}`, { redirect: 'manual', signal: AbortSignal.timeout(30000) })
  const cookie = entered.headers.get('set-cookie')?.split(';', 1)[0]
  if (entered.status !== 303 || !cookie) throw new Error('无法建立桌面后台会话。')
  const identity = await fetch(`${state.origin}/api/collaboration/me`, { headers: { cookie }, cache: 'no-store', signal: AbortSignal.timeout(30000) })
  const user = await identity.json()
  if (!identity.ok || !user.desktop || !user.csrf) throw new Error('无法确认当前桌面后台身份。')
  const headers = { cookie, origin: state.origin, 'content-type': 'application/json', 'x-csrf-token': user.csrf }
  for (const key of ['x-editor-target', 'x-editor-session', 'x-editor-lease']) if (input.headers?.[key]) headers[key] = input.headers[key]
  const response = await fetch(`${state.origin}/api/editor/${action}${route.search}`, { method, headers, body: method === 'GET' ? undefined : JSON.stringify(input.body), cache: 'no-store', redirect: 'manual', signal: AbortSignal.timeout(30000) })
  const result = await response.json()
  if (!response.ok) throw new Error(`${response.status} ${result.error ?? '编辑请求失败。'}`)
  return result
}
async function openBrowser(url) {
  if (process.env.ADMIN_NO_BROWSER === '1') return
  // Keep the launcher alive until Windows has handed the URL to the browser.
  // An unref'ed helper is killed when the double-click console closes.
  try {
    await run('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', "$ErrorActionPreference='Stop'; Start-Process -FilePath $env:RY_DESKTOP_BROWSER_URL -WindowStyle Normal"], {
      cwd: root, env: { ...process.env, RY_DESKTOP_BROWSER_URL: url }, windowsHide: true, timeout: 15000, maxBuffer: 64 * 1024
    })
  } catch {
    throw new Error('Windows 未能打开默认浏览器。请检查 HTTP 默认浏览器设置，再次双击启动脚本；不会停止已经运行的后台。')
  }
}

async function freePort() {
  for (let port = 4321; port <= 4341; port++) {
    const server = createNetServer()
    try { await new Promise((resolve, reject) => { server.once('error', reject); server.listen(port, '0.0.0.0', resolve) }); await new Promise(resolve => server.close(resolve)); return port } catch { server.close() }
  }
  throw new Error('4321—4341 端口均被占用，请先关闭不需要的本机后台。')
}
async function dependencies() {
  if (Number(process.versions.node.split('.')[0]) < 24) throw new Error('请安装 Node.js 24 或更新版本，再双击启动脚本。')
  await run('git', ['--version'], { cwd: root, windowsHide: true })
  await run('git', ['lfs', 'version'], { cwd: root, windowsHide: true })
  const hash = createHash('sha256').update(readFileSync(path.join(root, 'package-lock.json'))).digest('hex')
  const marker = path.join(root, 'node_modules', '.ry-desktop-lock')
  const lock = JSON.parse(readFileSync(path.join(root, 'package-lock.json')))
  const manifest = JSON.parse(readFileSync(path.join(root, 'package.json')))
  const matches = Object.keys({ ...manifest.dependencies, ...manifest.devDependencies }).every(name => {
    try { return JSON.parse(readFileSync(path.join(root, 'node_modules', name, 'package.json'))).version === lock.packages[`node_modules/${name}`].version } catch { return false }
  })
  if (!matches || existsSync(marker) && readFileSync(marker, 'utf8') !== hash) {
    console.log('正在按锁文件准备依赖，请稍候…')
    const command = process.platform === 'win32' ? 'cmd.exe' : 'npm'
    const args = process.platform === 'win32' ? ['/d', '/s', '/c', 'npm ci --no-audit --no-fund'] : ['ci', '--no-audit', '--no-fund']
    await run(command, args, { cwd: root, windowsHide: true, timeout: 600000, maxBuffer: 8 * 1024 * 1024 })
  }
  writeFileSync(marker, hash)
}
async function serve() {
  let lock
  try { lock = openSync(lockFile, 'wx'); writeFileSync(lock, String(process.pid)); closeSync(lock) } catch { return }
  let child, server
  const cleanup = () => {
    const state = readState()
    if (state?.pid === process.pid) { try { unlinkSync(stateFile) } catch {} }
    try { if (readFileSync(lockFile, 'utf8') === String(process.pid)) unlinkSync(lockFile) } catch {}
  }
  try {
    const port = await freePort(), token = randomBytes(32).toString('hex'), controlToken = randomBytes(32).toString('hex')
    const origin = `http://127.0.0.1:${port}`
    const record = { pid: process.pid, key, origin, token, controlToken, controlPort: 0, ready: false }
    server = createServer((request, response) => {
      if (request.headers.authorization !== `Bearer ${controlToken}`) { response.writeHead(403).end(); return }
      if (request.url === '/health' && request.method === 'GET') { response.setHeader('content-type', 'application/json'); response.end(JSON.stringify({ key, ready: record.ready })); return }
      if (request.url === '/stop' && request.method === 'POST') { response.setHeader('content-type', 'application/json'); response.end('{"stopping":true}'); child?.kill(); setTimeout(() => { cleanup(); server.close(); process.exit(0) }, 500); return }
      response.writeHead(404).end()
    })
    await new Promise(resolve => server.listen(0, '127.0.0.1', resolve))
    record.controlPort = server.address().port
    writeFileSync(stateFile, JSON.stringify(record), { mode: 0o600 })
    await dependencies()
    child = spawn(process.execPath, ['node_modules/astro/bin/astro.mjs', 'dev', '--config', 'src/admin/astro.config.mjs', '--host', '0.0.0.0', '--port', String(port)], {
      cwd: root, windowsHide: true, stdio: ['ignore', 'inherit', 'inherit'], env: { ...process.env, ADMIN_DESKTOP_TOKEN: token, ADMIN_DESKTOP_ORIGIN: origin, ADMIN_DATA_DIR: data, ADMIN_WORKSPACE: root }
    })
    child.once('exit', () => { cleanup(); server.close(); process.exit(0) })
    child.once('error', error => { console.error(error.message); cleanup(); server.close(); process.exit(1) })
    process.on('SIGINT', () => child.kill()); process.on('SIGTERM', () => child.kill())
    for (let i = 0; i < 240; i++) {
      try { const response = await fetch(`${origin}/desktop/health`, { headers: { 'x-desktop-launcher': token }, signal: AbortSignal.timeout(1500) }); if (response.ok && (await response.json()).key === key) { record.ready = true; writeFileSync(stateFile, JSON.stringify(record), { mode: 0o600 }); return } } catch {}
      await sleep(500)
    }
    throw new Error('后台启动超时。请查看 .admin-data/desktop.log。')
  } catch (error) { child?.kill(); server?.close(); cleanup(); throw error }
}
function showLanLinks(state) {
  const access = createHash('sha256').update(`${state.token}:lan-access`).digest('hex')
  for (const item of Object.values(networkInterfaces()).flat().filter(item => item?.family === 'IPv4' && !item.internal)) console.log(`LAN 访问链接（仅分享给可信成员，8 小时会话）：http://${item.address}:${new URL(state.origin).port}/desktop/enter?access=${access}`)
}
async function start() {
  let state = readState()
  if ((await control(state, 'health'))?.ready) { await openBrowser(`${state.origin}/desktop/enter?access=${createHash('sha256').update(`${state.token}:lan-access`).digest('hex')}`); console.log('已打开 LAN 后台。'); showLanLinks(state); return }
  if (existsSync(lockFile)) {
    let alive = false
    try { const pid = Number(readFileSync(lockFile, 'utf8')); if (pid > 0) { process.kill(pid, 0); alive = true } } catch {}
    if (!alive) unlinkSync(lockFile)
  }
  if (!existsSync(lockFile)) {
    await dependencies()
    const out = openSync(path.join(data, 'desktop.log'), 'a')
    const worker = spawn(process.execPath, [fileURLToPath(import.meta.url), 'serve'], { cwd: root, windowsHide: true, detached: true, stdio: ['ignore', out, out] })
    worker.unref(); closeSync(out)
  }
  for (let i = 0; i < 300; i++) { state = readState(); if ((await control(state, 'health'))?.ready) { await openBrowser(`${state.origin}/desktop/enter?access=${createHash('sha256').update(`${state.token}:lan-access`).digest('hex')}`); console.log('后台已就绪，浏览器已打开。'); showLanLinks(state); return } await sleep(500) }
  throw new Error('后台未能启动，请查看 .admin-data/desktop.log；不会修改或提交现有文件。')
}
if (!['origin', 'editor-request'].includes(process.argv[2])) mkdirSync(data, { recursive: true })
try {
  const action = process.argv[2] ?? 'start'
  if (action === 'serve') await serve()
  else if (action === 'stop') {
    const state = readState(), result = await control(state, 'stop')
    if (result) {
      for (let i = 0; i < 50 && readState()?.pid === state.pid; i++) await sleep(100)
      if (readState()?.pid === state.pid) throw new Error('后台尚未停止，请稍后重试；不会终止其他进程。')
    }
    console.log(result ? '本项目后台已停止。' : '本项目后台尚未运行，无需停止。')
  }
  else if (action === 'start') await start()
  else if (action === 'origin') {
    const state = readState()
    if (!(await control(state, 'health'))?.ready) throw new Error('本项目桌面后台尚未就绪。')
    console.log(state.origin)
  }
  else if (action === 'editor-request') console.log(JSON.stringify(await editorRequest(readState(), JSON.parse(readFileSync(0, 'utf8')))))
  else throw new Error('未知的启动操作。')
} catch (error) {
  console.error(error.message)
  if (['origin', 'editor-request'].includes(process.argv[2])) process.exit(1)
  const text = String(error.message).replace(/[&<>]/g, value => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[value])
  const file = path.join(data, 'desktop-start-error.html')
  writeFileSync(file, `<!doctype html><html lang="zh-CN"><meta charset="utf-8"><title>后台启动未完成</title><body><h1>后台启动未完成</h1><p>${text}</p><p>修正后重新双击启动脚本。现有改动不会被覆盖或提交。</p></body></html>`)
  try { await openBrowser(pathToFileURL(file).href) } catch (browserError) { console.error(browserError.message) }
  process.exitCode = 1
}
