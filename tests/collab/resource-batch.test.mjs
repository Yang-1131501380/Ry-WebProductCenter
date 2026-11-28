import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import test from 'node:test'
import * as Y from 'yjs'

process.env.COLLAB_MARIADB_URL = 'mysql://unused:unused@127.0.0.1:1/unused'
const { pool } = await import('../../src/collab/server/store.ts')
const { batchRequest } = await import('../../src/collab/resources/batch.ts')
const { references, readReference } = await import('../../src/collab/resources/replace.ts')

void test('batch review and confirm replace only references in the reviewed manual', async t => {
  const [manual, other, first, sibling, outside, oldResource, replacement] = Array.from({ length: 7 }, randomUUID)
  const rows = [first, sibling, outside].map(chapter_id => ({ chapter_id, manual_id: chapter_id === outside ? other : manual,
    generation: 1, language: 'zh-CN', title: chapter_id, manual_title: 'Same title' }))
  const docs = new Map(rows.map(({ chapter_id }) => {
    const doc = new Y.Doc()
    const resource = new Y.XmlElement('resourceBlock')
    for (const [k,v] of Object.entries({ blockId: randomUUID(), resourceId: oldResource, filename: 'old.webp', kind: 'media' })) resource.setAttribute(k,v)
    doc.getXmlFragment('body').push([resource])
    Object.assign(doc, { name: `${chapter_id}:1`, broadcastStateless() {} })
    return [chapter_id, doc]
  }))
  t.after(() => { for (const doc of docs.values()) doc.destroy() })
  const body = id => Buffer.from(Y.encodeStateAsUpdate(docs.get(id)))
  const scans = [], saved = [], done = new Set()
  let plan, selected
  t.mock.method(pool, 'query', async (sql, params) => {
    if (!params.length) return [rows]
    assert.match(sql, /WHERE c\.manual_id=\?/)
    return [rows.filter(row => row.manual_id === params[0])]
  })
  t.mock.method(pool, 'execute', async (sql, params) => {
    const [arg] = params
    if (sql.includes('FROM collab_resources')) return [[{ filename: arg === replacement ? 'new.webp' : 'old.webp' }]]
    if (sql.includes('SELECT generation')) {
      if (sql.includes('body')) scans.push(arg)
      return [[{ generation: 1, body: body(arg) }]]
    }
    if (sql.startsWith('INSERT INTO collab_resource_batches')) { plan = { id: arg, scope_json: params[2] }; return [] }
    if (sql.startsWith('UPDATE collab_resource_batches')) { selected = arg; return [] }
    if (sql.includes('SELECT scope_json')) return [[{ ...plan, kind: 'media', replacement: selected }]]
    if (sql.includes('SELECT batch_id')) return [[{ batch_id: plan.id }]]
    if (sql.includes('FROM collab_resource_batch_done')) return [[...done].map(chapter_id => ({ chapter_id }))]
    throw Error(sql)
  })
  t.mock.method(pool, 'getConnection', async () => ({
    async beginTransaction() {}, async commit() {}, async rollback() {}, release() {},
    async execute(sql, params) {
      if (sql.startsWith('SELECT body')) return [[{ body: body(params[0]) }]]
      if (sql.includes('FROM collab_resource_batch_done')) return [[]]
      if (sql.includes('JOIN collab_chapters')) return [[{ owner_manual_id: manual, manual_id: rows.find(row => row.chapter_id === params[0]).manual_id }]]
      if (sql.includes('INSERT INTO collab_resource_batch_done')) { done.add(params[1]); return [] }
      if (sql.includes('SELECT checkpoint')) return [[]]
      if (sql.includes('INSERT INTO collab_history')) return []
      if (sql.startsWith('UPDATE collab_chapters')) { saved.push(params[1]); return [] }
      throw Error(sql)
    },
  }))
  const engine = { documents: new Map(), async openDirectConnection(room) { return { document: docs.get(room.split(':')[0]), async disconnect() {} } } }
  const target = readReference(references(docs.get(first))[0])
  const request = async (action, extra) => JSON.parse(await batchRequest(engine, `${first}:1`, JSON.stringify({ action, target, ...extra }), 'Tester'))
  assert.equal((await request('review', { manualId: '' })).status, 'error')
  assert.equal((await request('review', { manualId: other })).status, 'error')
  scans.length = 0
  assert.equal((await request('review')).scope.length, 3) // Older clients keep the original default.
  scans.length = 0
  const review = await request('review', { manualId: manual })
  assert.deepEqual(scans, [first, sibling])
  assert.deepEqual(review.scope.map(row => row.chapterId), [first, sibling])
  assert.deepEqual(JSON.parse(plan.scope_json), review.scope)
  const result = await request('confirm', { batchId: review.batchId, resourceId: replacement, kind: 'media', manualId: other })
  assert.equal(result.status, 'batch-result')
  assert.deepEqual(result.results, [first, sibling].map(chapterId => ({ chapterId, done: true })))
  assert.deepEqual(saved, [first, sibling])
  assert.equal(readReference(references(docs.get(first))[0]).resourceId, replacement)
  assert.equal(readReference(references(docs.get(outside))[0]).resourceId, oldResource)
})
