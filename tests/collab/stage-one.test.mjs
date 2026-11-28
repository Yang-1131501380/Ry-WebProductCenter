import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { once } from 'node:events'
import test from 'node:test'
import { runInNewContext } from 'node:vm'
import WebSocket from 'ws'

process.env.COLLAB_ORIGIN = 'http://127.0.0.1:18300'
process.env.COLLAB_MARIADB_URL = 'mysql://stub:stub@127.0.0.1:1/stub'
process.env.COLLAB_QINIU_AK = 'test-ak'
process.env.COLLAB_QINIU_SK = 'test-sk'

const { createCollabServer } = await import('../../src/collab/server/api.ts')
const { pool } = await import('../../src/collab/server/store.ts')
const { allManuals, planImport } = await import('../../src/collab/import/plan.ts')
const { collectSeedAssets } = await import('../../src/collab/admin/seed-assets.ts')
const { renewChapterIds } = await import('../../src/collab/admin/reset.ts')
const { qetag } = await import('../../src/collab/resources/qetag.ts')
const originalFetch = globalThis.fetch

void test('phase 1 seed: real source tree has valid mirror keys and fresh Yjs room IDs', async () => {
  const seed = await planImport(allManuals(), {}, 'https://img.ruiyanrobot.com')
  assert.deepEqual(seed.blockers, [])
  assert.deepEqual(seed.legacyChapterPaths, {})
  const assets = await collectSeedAssets()
  const keys = new Set(assets.map(asset => asset.key))
  assert.equal(keys.size, assets.length)
  for (const asset of assets) assert.equal(asset.key, `ProductsCenter/${asset.source}`)
  for (const chapter of seed.manuals.flatMap(manual => manual.chapters)) {
    for (const ref of chapter.references) if (ref.key) assert.ok(keys.has(ref.key), ref.key)
  }
  const old = new Set(seed.manuals.flatMap(manual => manual.chapters.map(chapter => chapter.id)))
  renewChapterIds(seed.manuals)
  for (const { chapters } of seed.manuals) for (const chapter of chapters) {
    assert.ok(!old.has(chapter.id))
    if (chapter.parentId) assert.ok(chapters.some(parent => parent.id === chapter.parentId))
  }
})

void test('one listener serves static HTTP, batches and /sync; direct upload registers verified metadata only', async t => {
  const session = Buffer.alloc(32, 9).toString('base64url')
  const digest = createHash('sha256').update(session).digest('hex')
  const chapterId = 'b724c719-afbf-47ed-b822-5c033872ba54'
  const bytes = 201 * 1024 * 1024
  const hash = qetag(Buffer.from('stub'))
  let statCount = 0
  const registered = []
  t.mock.method(pool, 'query', async () => [[]])
  t.mock.method(pool, 'execute', async (sql, params) => {
    if (sql.includes('DELETE FROM')) return [[]]
    if (sql.includes('UPDATE collab_sessions')) return [{ affectedRows: Number(params[2] === digest) }]
    if (sql.includes('FROM collab_sessions')) return [[{ session_hash: digest, open_id: 'test', name: 'Test' }]]
    if (sql.includes('FROM collab_chapters')) return [[{ manual_id: chapterId }]]
    if (sql.includes('INSERT INTO collab_resources')) { registered.push(params); return [[]] }
    throw Error(`Unexpected query ${sql}`)
  })
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    assert.match(url, /^https:\/\/rs\.qiniuapi\.com\/stat\//)
    assert.match(options.headers.Authorization, /^Qiniu test-ak:/)
    statCount++
    return Response.json({ hash, fsize: bytes })
  })
  const server = createCollabServer({ port: 0 })
  t.after(async () => { await new Promise(r => server.close(r)); await pool.end() })
  await once(server, 'listening')
  const base = `http://127.0.0.1:${server.address().port}`
  const origin = process.env.COLLAB_ORIGIN
  const call = (route, body, header = origin) => originalFetch(`${base}${route}`, { method: 'POST',
    headers: { Origin: header, Cookie: `collab_session=${session}`, 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
  const offline = await originalFetch(`${base}/offline.js`)
  assert.equal(offline.status, 200)
  assert.match(offline.headers.get('content-type'), /^text\/javascript/)
  assert.equal(offline.headers.get('cache-control'), 'no-store')
  const listeners = new Map(), deleted = []
  let skipped = false, unregistered = false
  runInNewContext(await offline.text(), {
    self: {
      addEventListener: (type, handler) => listeners.set(type, handler),
      skipWaiting: () => { skipped = true },
      registration: { unregister: async () => { unregistered = true } },
    },
    caches: {
      keys: async () => ['collab-shell:legacy', 'unrelated'],
      delete: async key => { deleted.push(key) },
    },
  })
  assert.equal(listeners.has('fetch'), false)
  listeners.get('install')()
  assert.equal(skipped, true)
  await new Promise((resolve, reject) => {
    listeners.get('activate')({ waitUntil: promise => { void Promise.resolve(promise).then(resolve, reject) } })
  })
  assert.deepEqual(deleted, ['collab-shell:legacy'])
  assert.equal(unregistered, true)
  const unauthedBatch = await originalFetch(`${base}/batches/${chapterId}`)
  assert.equal(unauthedBatch.status, 401)
  const peer = new WebSocket(`${base.replace('http:', 'ws:')}/sync`, { origin })
  assert.match(String((await once(peer, 'error'))[0]), /401/)
  const credential = '/api/resources/upload-token', input = { chapterId, kind: 'attachment', filename: 'object.zip', bytes }
  assert.equal((await call(credential, input, 'https://other.invalid')).status, 403)
  const signed = await call(credential, input)
  assert.equal(signed.status, 200)
  const { key, ticket, token } = await signed.json()
  const policy = JSON.parse(Buffer.from(token.split(':')[2], 'base64url').toString())
  assert.equal(policy.scope, `ruiyanrobot:${key}`)
  assert.equal(policy.fsizeLimit, bytes)
  assert.equal(policy.insertOnly, 1)
  assert.equal((await call('/api/resources', { ticket: `${ticket}x` })).status, 400)
  const result = await call('/api/resources', { ticket })
  assert.equal(result.status, 201)
  const { resourceId } = await result.json()
  assert.equal(statCount, 1)
  assert.deepEqual(registered, [[resourceId, key, 'object.zip', bytes, hash, chapterId]])
})
