import assert from 'node:assert/strict'
import { once } from 'node:events'
import { createHash, randomUUID } from 'node:crypto'
import { spawn, spawnSync } from 'node:child_process'
import { createServer } from 'node:net'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'
import mysql from 'mysql2/promise'

export const host = '127.0.0.1'
export const day = 86_400_000
export const digest = value => createHash('sha256').update(value).digest('hex')
export const callback = '/api/auth/feishu/callback'
export const identity = { openId: 'acceptance-open-id', name: '验收飞书用户', avatarUrl: '' }
export const fake = { appId: 'acceptance-app', secret: 'acceptance-secret', code: 'acceptance-code', token: 'acceptance-token' }
export const adapter = {
  async exchangeCode(code) {
    if (code !== fake.code) throw Error('isolated mock rejected code')
    return fake.token
  },
  async getUserInfo(token) {
    if (token !== fake.token) throw Error('isolated mock rejected token')
    return identity
  },
}
export async function listening(server) {
  if (!server.listening) await once(server, 'listening')
  assert.equal(server.address().address, host)
  return server.address().port
}
export async function ephemeralPort() {
  const server = createServer().listen(0, host)
  const port = await listening(server)
  await new Promise(resolve => server.close(resolve))
  return port
}
export function runNpm(...args) {
  const windows = process.platform === 'win32'
  const command = windows ? process.execPath : 'npm'
  const cli = windows ? [join(process.execPath, '..', 'node_modules', 'npm', 'bin', 'npm-cli.js')] : []
  const result = spawnSync(command, [...cli, ...args], { windowsHide: true, encoding: 'utf8', timeout: 45_000 })
  const output = (result.stderr ?? '') + '\n' + (result.stdout ?? '')
  // Expose error classes only; connection strings and raw driver output never enter test logs.
  const sqlCode = output.match(/\b(?:ER_[A-Z_]+|ECONNREFUSED|MODULE_NOT_FOUND)\b/)?.[0]
  assert.equal(result.status, 0, `npm ${args[0]} ${args[1]} failed${sqlCode ? ` (${sqlCode})` : ''}`)
  return output
}
export async function waitFor(fn, label, timeout = 8_000) {
  const end = Date.now() + timeout
  do {
    const value = await fn()
    if (value) return value
    await delay(100)
  } while (Date.now() < end)
  assert.fail(label)
}
export async function fixture(t, origin) {
  const bin = process.env.ACCEPTANCE_MARIADB_BIN
  const isolated = process.env.ACCEPTANCE_ISOLATED_MARIADB_URL
  assert.ok(bin || isolated, 'Set ACCEPTANCE_MARIADB_BIN or provide an empty isolated MariaDB schema')
  const sandbox = await mkdtemp(join(tmpdir(), 'ry-collab-acceptance-'))
  const data = join(sandbox, 'data')
  const port = await ephemeralPort()
  assert.ok(port > 1024)
  const cleanups = []
  let pool, child, stopped
  t.after(async () => {
    try {
      for (const cleanup of cleanups.reverse()) await cleanup()
    } finally {
      await pool?.end()
      if (child?.exitCode === null && child.signalCode === null) { child.kill(); await stopped }
      await rm(sandbox, { recursive: true, force: true, maxRetries: 5 })
    }
  })
  let databaseUrl = isolated
  if (isolated) {
    const target = new URL(isolated)
    assert.equal(target.hostname, host)
    assert.ok(/^\/acceptance_[a-f0-9]{32}$/.test(target.pathname) && target.port && !target.search)
    const probe = await mysql.createConnection({ uri: isolated, connectTimeout: 1000 })
    try {
      const [[row]] = await probe.query('SELECT VERSION() AS version, (SELECT COUNT(*) FROM information_schema.tables WHERE table_schema=DATABASE()) AS tables')
      assert.ok(row.version.includes('MariaDB') && Number(row.tables) === 0, 'fixture requires an empty MariaDB schema')
    } finally { await probe.end() }
  } else {
    const install = spawnSync(join(bin, 'mysql_install_db.exe'), [`--datadir=${data}`, `--port=${port}`, '--silent'], { windowsHide: true, timeout: 45_000 })
    assert.equal(install.status, 0, 'isolated MariaDB bootstrap failed')
    child = spawn(join(bin, 'mariadbd.exe'), ['--no-defaults', `--datadir=${data}`, `--bind-address=${host}`, `--port=${port}`, '--default-time-zone=+00:00'], { windowsHide: true, stdio: 'ignore' })
    stopped = once(child, 'exit')
    void stopped.catch(() => {})
    let admin
    await waitFor(async () => {
      assert.equal(child.exitCode, null, 'isolated mariadbd exited before accepting connections')
      try { admin = await mysql.createConnection({ host, port, user: 'root', connectTimeout: 500 }); return true } catch { return false }
    }, 'isolated MariaDB never became ready', 12_000)
    const database = `acceptance_${randomUUID().replaceAll('-', '')}`
    try {
      const [[row]] = await admin.query('SELECT VERSION() AS version, @@datadir AS data')
      assert.ok(row.version.includes('MariaDB'), 'not MariaDB')
      const norm = value => value.replaceAll('\\', '/').replace(/\/$/, '').toLowerCase()
      assert.ok(norm(row.data) === norm(data), 'database directory is not the owned fixture')
      await admin.query(`CREATE DATABASE \`${database}\` CHARACTER SET utf8mb4`)
    } finally { await admin.end() }
    databaseUrl = `mysql://root@${host}:${port}/${database}`
  }
  Object.assign(process.env, {
    COLLAB_MARIADB_URL: databaseUrl,
    COLLAB_ORIGIN: origin,
    COLLAB_BIND: host,
    FEISHU_APP_ID: fake.appId,
    FEISHU_APP_SECRET: fake.secret,
    FEISHU_REDIRECT_URI: origin + callback,
    TZ: 'UTC',
  })
  const [{ pool: appPool }, { createCollabServer }, { ensureSchema }] = await Promise.all([
    import('../../src/collab/server/store.ts'), import('../../src/collab/server/api.ts'), import('../../src/collab/server/migrate.ts'),
  ])
  pool = appPool
  return { pool, createCollabServer, ensureSchema, sandbox, cleanup: fn => cleanups.push(fn) }
}
export function securityHeaders(res) {
  for (const [key, value] of Object.entries({ 'cache-control': 'no-store', pragma: 'no-cache', 'x-content-type-options': 'nosniff', 'x-robots-tag': 'noindex, nofollow, noarchive' }))
    assert.equal(res.headers.get(key), value, key)
}
export async function unauthorized(res) {
  assert.equal(res.status, 401)
  securityHeaders(res)
  assert.match(res.headers.get('content-type'), /^application\/json\b/)
  assert.deepEqual(await res.json(), { error: 'UNAUTHORIZED' })
}
export const pair = raw => raw.split(';')[0]
export const valueOf = cookie => cookie.slice(cookie.indexOf('=') + 1)
export function closeHttp(server) {
  return new Promise(resolve => { server.close(resolve); server.closeAllConnections() })
}


