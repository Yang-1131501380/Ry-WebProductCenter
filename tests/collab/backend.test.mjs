import assert from 'node:assert/strict'
import test from 'node:test'
import { inspect } from 'node:util'
import WebSocket from 'ws'
import { HocuspocusProvider } from '@hocuspocus/provider'
import * as Y from 'yjs'
import { adapter, callback, closeHttp, day, digest, fake, fixture, host, identity, listening, pair, runNpm, securityHeaders, unauthorized, valueOf, waitFor } from './fixture.mjs'

const origin = 'https://workbench.acceptance.invalid'
const epoch = Date.now()
const batch = '/batches/381aa7af-e4ac-4396-b9e4-d7312f302537'
const chapter = 'fa558e97-99c8-4f08-a0f3-31a7957deee1'
const resource = '/api/resources/381aa7af-e4ac-4396-b9e4-d7312f302537'
const history = `/api/chapters/${chapter}/history`

test('collab 5.2: real MariaDB, HTTP and WebSocket', { timeout: 120_000 }, async t => {
  const { pool, ensureSchema, createCollabServer, cleanup } = await fixture(t, origin)
  const rows = async (sql, params = []) => (await pool.execute(sql, params))[0]
  await t.test('repeated schema bootstrap preserves chapters and history', async () => {
    await ensureSchema()
    const snapshot = () => rows(`SELECT chapter_id, generation, SHA2(body,256) AS body, (SELECT COUNT(*) FROM collab_history h WHERE h.chapter_id=c.chapter_id) AS revisions FROM collab_chapters c ORDER BY chapter_id`)
    const manual = '75a804ad-f643-465e-b51e-80bb630a54fc'
    const doc = new Y.Doc()
    doc.getXmlFragment('body').insert(0, [new Y.XmlElement('paragraph')])
    await pool.execute("INSERT INTO collab_manuals VALUES (?, 'zh-CN', 'Fixture')", [manual])
    const body = Buffer.from(Y.encodeStateAsUpdate(doc))
    doc.destroy()
    await pool.execute("INSERT INTO collab_chapters (chapter_id,manual_id,title,position,body) VALUES (?,?,'Chapter',0,?)", [chapter, manual, body])
    const { appendVersion } = await import('../../src/collab/server/history.ts')
    const db = await pool.getConnection()
    try { await appendVersion(db, chapter, 1, body, 'fixture') } finally { db.release() }
    const before = await snapshot()
    assert.equal(before.length, 1)
    await ensureSchema()
    assert.deepEqual(await snapshot(), before)
  })

  let current = epoch
  const now = () => new Date(current)
  const failedCode = `${fake.code}-rejected`
  const deniedCredentials = [fake.secret, failedCode, fake.token, process.env.COLLAB_MARIADB_URL]
  const api = createCollabServer({ port: 0, now, adapter: {
    ...adapter,
    async exchangeCode(code) {
      if (code === failedCode) throw new Error(deniedCredentials.join(' '))
      return adapter.exchangeCode(code)
    },
  } })
  const peers = new Set()
  cleanup(async () => { for (const peer of peers) peer.terminate(); await closeHttp(api) })
  const http = `http://${host}:${await listening(api)}`
  const syncHttp = http
  const wsUrl = syncHttp.replace(/^http/, 'ws')
  const request = (path, { base = http, cookie, ...options } = {}) => fetch(base + path, { ...options, redirect: 'manual', headers: { ...options.headers, ...(cookie ? { Cookie: cookie } : {}) } })
  const write = (path, cookie, options = {}) => request(path, { method: 'POST', cookie, ...options, headers: { Origin: origin, 'Content-Type': 'application/json', ...options.headers } })
  async function begin() {
    const res = await request('/api/auth/feishu')
    assert.equal(res.status, 302)
    const url = new URL(res.headers.get('location'))
    assert.equal(url.searchParams.get('redirect_uri'), origin + callback)
    const state = url.searchParams.get('state')
    const raw = res.headers.getSetCookie()[0]
    assert.ok(Buffer.from(state, 'base64url').length >= 32)
    assert.ok(valueOf(pair(raw)) === digest(state), 'state cookie must contain only the digest')
    for (const attr of ['Path=' + callback, 'HttpOnly', 'SameSite=Lax', 'Secure']) assert.ok(raw.split('; ').includes(attr), attr)
    return { state, cookie: pair(raw) }
  }
  const finish = (flow, cookie = flow.cookie, code = fake.code) => request(callback + '?' + new URLSearchParams({ state: flow.state, code }), { cookie })
  async function getSession(res) {
    assert.equal(res.status, 302)
    securityHeaders(res)
    const cookies = res.headers.getSetCookie()
    const raw = cookies.find(c => c.startsWith('collab_session='))
    assert.ok(raw, 'callback did not set session cookie')
    for (const attr of ['Path=/', 'Max-Age=604800', 'HttpOnly', 'SameSite=Lax', 'Secure']) assert.ok(raw.split('; ').includes(attr), attr)
    assert.ok(cookies.some(c => /^collab_oauth_state=;/.test(c) && c.includes('Max-Age=0')), 'callback did not clear state cookie')
    const cookie = pair(raw)
    assert.ok(Buffer.from(valueOf(cookie), 'base64url').length >= 32)
    return cookie
  }
  const login = async () => getSession(await finish(await begin()))
  const me = cookie => request('/api/auth/me', { cookie })
  async function rejected(res, credentials = []) {
    assert.equal(res.status, 403)
    securityHeaders(res)
    const text = await res.text()
    for (const secret of [fake.secret, fake.code, fake.token, process.env.COLLAB_MARIADB_URL, ...credentials])
      assert.ok(!text.includes(secret), 'sensitive value found in response body')
    assert.doesNotMatch(text, /\n\s+at |node:internal/)
  }

  await t.test('state is hashed, browser-bound, expires, and is consumed atomically', async () => {
    const a = await begin(), b = await begin()
    assert.equal((await rows('SELECT state_hash FROM collab_oauth_states WHERE state_hash = ?', [digest(a.state)])).length, 1)
    assert.equal((await rows('SELECT state_hash FROM collab_oauth_states WHERE state_hash = ?', [a.state])).length, 0)
    await rejected(await finish({ state: '', cookie: a.cookie }))
    await rejected(await finish(a, ''))
    await rejected(await finish(a, b.cookie))
    const missing = 'missing-state'
    await rejected(await finish({ state: missing, cookie: a.cookie.split('=')[0] + '=' + digest(missing) }))
    const attempts = await Promise.all([finish(a), finish(a)])
    assert.deepEqual(attempts.map(res => res.status).sort(), [302, 403])
    await getSession(attempts.find(res => res.status === 302))
    await rejected(await finish(a))
    current += 11 * 60_000
    await rejected(await finish(b))
  })

  await t.test('OAuth upstream errors are not reflected in responses or application logs', async st => {
    const loggers = ['log', 'info', 'warn', 'error', 'debug'].map(method => st.mock.method(console, method, () => {}))
    const exchanged = await begin()
    const secrets = [...deniedCredentials, exchanged.cookie]
    const response = await finish(exchanged, exchanged.cookie, failedCode)
    for (const [, value] of response.headers)
      assert.ok(secrets.every(secret => !value.includes(secret)), 'failure headers contain a sensitive value')
    await rejected(response, secrets)
    await rejected(await finish(exchanged))
    const logs = inspect(loggers.flatMap(logger => logger.mock.calls.map(call => call.arguments)))
    assert.ok(secrets.every(secret => !logs.includes(secret)), 'application logs contain a sensitive value')
  })

  await t.test('only hashed session IDs persist; idle expiry, sliding window and absolute cap', async () => {
    const start = current
    const cookie = await login(), idle = await login()
    const id = valueOf(cookie), hash = digest(id)
    assert.ok(cookie !== idle, 'multiple devices must receive different sessions')
    const [session] = await rows('SELECT * FROM collab_sessions WHERE session_hash=?', [hash])
    assert.ok(session && !JSON.stringify(session).includes(id), 'stored session must contain digest and not raw ID')
    assert.equal(session.open_id, identity.openId)
    assert.equal(session.expires_at.getTime(), start + 7 * day)
    assert.equal(session.absolute_expires_at.getTime(), start + 30 * day)
    for (const days of [6, 12, 18, 24, 29]) {
      current = start + days * day
      const res = await me(cookie)
      assert.equal(res.status, 200)
      securityHeaders(res)
      assert.deepEqual(await res.json(), identity)
      const [row] = await rows('SELECT expires_at,last_seen_at FROM collab_sessions WHERE session_hash=?', [hash])
      assert.equal(row.last_seen_at.getTime(), current)
      assert.equal(row.expires_at.getTime(), Math.min(current + 7 * day, start + 30 * day))
      if (days === 12) await unauthorized(await me(idle))
    }
    current = start + 30 * day
    await unauthorized(await me(cookie))
  })

  await t.test('every business route requires a session; writes require exact origin and content type', async () => {
    for (const [method, path, base] of [
      ['GET', '/api/auth/me'], ['GET', '/api/chapters'], ['GET', history], ['GET', `/api/chapters/${chapter}/preview`], ['GET', '/api/publication-status'], ['POST', '/api/tree'],
      ['GET', resource], ['POST', '/api/resources'], ['GET', '/api/future-business-route'], ['GET', batch],
      ['GET', batch, syncHttp], ['POST', batch, syncHttp],
    ]) await unauthorized(await request(path, { method, base, headers: { Origin: origin, Accept: 'text/html' } }))
    const page = await request('/', { headers: { Accept: 'text/html', Host: 'untrusted.invalid' } })
    assert.equal(page.status, 302)
    assert.equal(new URL(page.headers.get('location'), origin).href, origin + '/api/auth/feishu')
    const cookie = await login()
    const rejectWrites = async (path, base, method) => {
      for (const [headers, code] of [[{ Origin: origin + '.invalid' }, 403], [{ 'Content-Type': 'text/plain' }, 415]]) {
        const res = await write(path, cookie, { base, method, headers })
        securityHeaders(res)
        assert.equal(res.status, code, `${method} ${path}`)
      }
    }
    for (const method of ['POST', 'PUT', 'PATCH', 'DELETE']) await rejectWrites('/api/tree', http, method)
    await rejectWrites('/api/resources', http, 'POST')
    await rejectWrites('/api/auth/logout', http, 'POST')
    await rejectWrites(batch, syncHttp, 'POST')
    const res = await request('/api/chapters', { cookie })
    assert.equal(res.status, 200)
    assert.ok(!Object.hasOwn(await res.json(), 'syncPort'))
  })

  function connect(path, cookie, requestOrigin = origin) {
    const peer = new WebSocket(wsUrl + path, { origin: requestOrigin, headers: cookie ? { Cookie: cookie } : {}, handshakeTimeout: 4000 })
    peers.add(peer)
    peer.once('close', () => peers.delete(peer))
    peer.on('error', () => {})
    return peer
  }
  const handshake = (path, cookie, requestOrigin) => new Promise((resolve, reject) => {
    const peer = connect(path, cookie, requestOrigin)
    peer.once('unexpected-response', (_req, res) => { res.resume(); resolve(res.statusCode); peer.terminate() })
    peer.once('open', () => { resolve(101); peer.terminate() })
    peer.once('error', reject)
  })
  await t.test('upgrade is rejected before WS protocol for missing cookie, wrong origin and wrong path', async () => {
    current = Date.now()
    const cookie = await login()
    assert.equal(await handshake('/sync'), 401)
    assert.equal(await handshake('/sync', cookie, origin + '.invalid'), 403)
    assert.ok([401, 403].includes(await handshake('/sync-invalid', cookie)), 'wrong WS path must return 401 or 403')
    assert.ok([401, 403].includes(await handshake('/sync?extra=1', cookie)), 'WS path must be exact')
    assert.equal(await handshake('/sync', cookie), 101)
  })

  await t.test('Sync time seam independently rejects a session at idle expiry', async () => {
    current = Date.now()
    const cookie = await login()
    current += 7 * day
    try { assert.equal(await handshake('/sync', cookie), 401) } finally { current = Date.now() }
  })

  async function joinChapter(st, cookie) {
    const [{ generation }] = await rows('SELECT generation FROM collab_chapters WHERE chapter_id=?', [chapter])
    const doc = new Y.Doc()
    let firstPeer, synced = false
    class SessionSocket extends WebSocket {
      constructor(url) {
        super(url, { origin, headers: { Cookie: cookie } })
        firstPeer ??= this
        peers.add(this)
        this.once('close', () => peers.delete(this))
      }
    }
    const provider = new HocuspocusProvider({ url: wsUrl + '/sync', name: `${chapter}:${generation}`, document: doc, WebSocketPolyfill: SessionSocket, onSynced: ({ state }) => { synced = state } })
    st.after(() => { provider.destroy(); doc.destroy() })
    await waitFor(() => synced, 'provider did not sync with real server')
    return { provider, doc, peer: firstPeer }
  }

  await t.test('real Hocuspocus edit records authenticated author, not awareness name', { timeout: 15_000 }, async st => {
    current = Date.now()
    const before = (await rows('SELECT MAX(revision) AS n FROM collab_history WHERE chapter_id=?', [chapter]))[0].n
    const { doc, provider } = await joinChapter(st, await login())
    const pretend = 'untrusted-awareness-name'
    provider.setAwarenessField('user', { name: pretend, color: '#123456' })
    const node = new Y.XmlElement('paragraph')
    doc.getXmlFragment('body').push([node]); node.push([new Y.XmlText('authenticated acceptance edit')])
    provider.sendStateless('checkpoint')
    const result = await waitFor(async () => {
      const result = await rows('SELECT label FROM collab_history WHERE chapter_id=? AND revision>? ORDER BY revision DESC', [chapter, before])
      return result.length && result
    }, 'new chapter revision did not persist')
    assert.ok(result.some(({ label }) => label.includes(identity.name)), 'trusted author missing from persisted history')
    assert.ok(!result.some(({ label }) => label.includes(pretend)), 'client-supplied awareness author was persisted')
  })

  await t.test('logout disconnects only its session; revoke-user CLI disconnects every remaining device', async st => {
    current = Date.now()
    const a = await login(), b = await login(), c = await login()
    const [wa, wb, wc] = (await Promise.all([a, b, c].map(cookie => joinChapter(st, cookie)))).map(({ peer }) => peer)
    const logout = await write('/api/auth/logout', a)
    assert.equal(logout.status, 204)
    securityHeaders(logout)
    assert.ok(logout.headers.getSetCookie().some(c => /^collab_session=;/.test(c) && c.includes('Max-Age=0')), 'logout did not clear cookie')
    await unauthorized(await me(a))
    assert.equal((await me(b)).status, 200)
    const closedOnLogout = await waitFor(() => wa.readyState === WebSocket.CLOSED, 'logout left the revoked peer connected', 6500).then(() => true, () => false)
    assert.equal(wb.readyState, WebSocket.OPEN)
    assert.equal(wc.readyState, WebSocket.OPEN)
    runNpm('run', 'admin', '--', 'revoke-user', identity.openId)
    await unauthorized(await me(b)); await unauthorized(await me(c))
    assert.equal(await handshake('/sync', b), 401)
    const closedOnRevoke = await waitFor(() => [wb, wc].every(peer => peer.readyState === WebSocket.CLOSED), 'CLI left revoked peers connected', 6500).then(() => true, () => false)
    assert.deepEqual({ closedOnLogout, closedOnRevoke }, { closedOnLogout: true, closedOnRevoke: true })
  })
})


