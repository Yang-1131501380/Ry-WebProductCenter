import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { mkdtemp, mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { projectRoot } from '../../src/core/filesystem/paths.mjs'
import { join, sep } from 'node:path'
import { pathToFileURL } from 'node:url'
import test from 'node:test'
import { load } from 'cheerio'
import * as Y from 'yjs'

process.env.COLLAB_MARIADB_URL = 'mysql://unused:unused@127.0.0.1:1/unused'
process.env.COLLAB_QINIU_PUBLIC_BASE = 'https://assets.invalid'
process.env.COLLAB_PUBLIC_ORIGIN = 'https://snapshot.invalid'
process.env.ASTRO_TELEMETRY_DISABLED = '1'
const { capture, hash } = await import('../../src/collab/publish/snapshot.ts')
const { prepare } = await import('../../src/collab/publish/prepare.ts')
const { publish } = await import('../../src/collab/publish/run.ts')
const { readRelease } = await import('../../src/collab/publish/links.mjs')
const { pool } = await import('../../src/collab/server/store.ts')
const { prepareSnapshot } = await import('../../src/site/build/snapshot-input.mjs')
const { verifySnapshot } = await import('../../src/site/build/verify-snapshot.mjs')
const { build } = await import('astro')

const [zh, en, zhChapter, enChapter, card] = Array.from({length: 5}, randomUUID)
const doc = new Y.Doc()
const p = new Y.XmlElement('paragraph')
doc.getXmlFragment('body').push([p])
p.push([new Y.XmlText('Frozen body')])
const body = Buffer.from(Y.encodeStateAsUpdate(doc)); doc.destroy()
const digest = hash(body)
const json = async path => JSON.parse(await readFile(path, 'utf8'))
const rootChapter = (manual_id, chapter_id, locale, manual_source) => ({ chapter_id, manual_id,
  parent_id: null, position: 0, title: 'Manual introduction', digest, slug: 'index', locale, manual_source,
  chapter_source: 'index', directory: `${locale}/products/hands/stable-model/manual` })

function fakeDatabase() {
  const snapshots = new Map(), runs = new Map()
  const resource = {resource_id: card, filename: 'model.webp', object_key: `collab/${card}`, bytes: 123,
    sha256: 'a'.repeat(64), qetag: 'x'.repeat(28)}
  const products = [{product_id: 'stable-model', line: 'hands', position: 0, card_resource_id: card}]
  const locales = [{product_id: 'stable-model', language: 'zh-CN', name: '原型号', description: '卡片描述', manual_id: zh, download_chapter_id: null},
    {product_id: 'stable-model', language: 'en', name: 'English model', description: 'Description', manual_id: zh, download_chapter_id: null}]
  let captures = 0, reading = false
  const state = { missingBody: false }
  const writeQuery = (sql, args, id) => {
    if (sql.includes('SELECT DATABASE')) return [[{ dbName: 'snapshot_test' }]]
    if (sql.includes('GET_LOCK')) return [[{ acquired: 1 }]]
    if (sql.includes('INSERT INTO collab_publish_runs')) { runs.set(id, { status: 'running' }); return [] }
    if (sql.includes("WHERE status='running'") || sql.includes('INSERT INTO collab_publish_bodies') || sql.startsWith('SET TRANSACTION')) return []
    if (sql.includes('SET fingerprint=')) { runs.get(args[1]).fingerprint = id; return [] }
    if (sql.includes('SET stage=')) { runs.get(id).stage = sql.includes("'sync'") ? 'sync' : 'build'; return [] }
    if (sql.includes('SET status=')) { runs.get(args[2]).status = id; return [] }
    if (sql.includes('INSERT INTO collab_publish_snapshots')) { snapshots.set(id, args[1]); return [] }
    if (sql.includes('FROM collab_publish_bodies')) return [[id === digest && !state.missingBody ? { body } : undefined]]
    return null
  }
  const snapshotQuery = (sql, args) => {
    assert.ok(reading, sql)
    if (sql.includes('FROM collab_manuals')) return [[{ manual_id: zh, language: 'zh-CN', title: '中文手册' }, { manual_id: en, language: 'en', title: 'English manual' }]]
    if (sql.includes('FROM collab_site_downloads') || sql.includes('FROM collab_legacy_chapter_paths')) return [[]]
    if (sql.includes('FROM collab_product_locales')) return [structuredClone(locales)]
    if (sql.includes('FROM collab_products')) return [structuredClone(products)]
    if (sql.includes('FROM collab_chapters c')) return [[rootChapter(zh, zhChapter, 'zh-CN', 'stable-model'), rootChapter(en, enChapter, 'en', 'stable-model-en')]]
    if (sql.includes('SELECT body FROM collab_chapters')) return [[{ body }]]
    if (sql.includes('FROM collab_resources')) { assert.deepEqual(args, [card]); return [[{ ...resource }]] }
    throw Error(`Unexpected SQL: ${sql}`)
  }
  async function execute(sql, args = []) {
    const [id] = args
    const handled = writeQuery(sql, args, id)
    if (handled !== null) return handled
    if (sql.startsWith('START TRANSACTION')) { reading = true; captures++; return [] }
    return snapshotQuery(sql, args)
  }
  return { state, locales, resource, runs, get captures() {return captures}, db: { execute, query: execute,
    async commit() {reading = false}, async rollback() {reading = false}, destroy() {} } }
}

async function fixture(t, parent = join(projectRoot, '.cache')) {
  await mkdir(parent, { recursive: true })
  const root = await mkdtemp(join(parent, 'snapshot-entries-'))
  t.after(() => rm(root, {recursive:true, force:true}))
  return root
}

void test('capture freezes product fields and card-only resource; rename keeps routes; an incomplete locale leaves chapters', async t => {
  const {db, locales, resource} = fakeDatabase()
  const {manifest, fingerprint} = await capture(db)
  assert.equal(manifest.resources[0].filename, 'model.webp')
  const root = await fixture(t)
  const products = async (name, frozen) => {
    const input = join(root,name); await mkdir(input); await prepare(db, input, frozen)
    return [await json(join(input,'products.json')), await json(join(input,'index.json'))]
  }
  const [[first], chapters] = await products('initial', manifest)
  assert.deepEqual(first.locales.map(l=>l.entry_url), ['/products/docs/zh-CN/products/hands/stable-model/manual/', null])
  assert.equal(first.card_url, `https://assets.invalid/collab/${card}`)
  locales[0].name = '型号改名'
  locales[1].manual_id = en
  const renamed = await capture(db)
  assert.notEqual(renamed.fingerprint, fingerprint)
  const [[second], sameChapters] = await products('renamed', renamed.manifest)
  assert.equal(second.locales[0].entry_url, first.locales[0].entry_url)
  assert.ok(second.locales[1].entry_url.includes('/en/'))
  assert.deepEqual(sameChapters, chapters)
  resource.filename = 'not-a-card.pdf'
  const broken = await capture(db)
  const [[third], unchanged] = await products('incomplete', broken.manifest)
  assert.ok(third.locales.every(l=>l.entry_url === null))
  assert.deepEqual(unchanged, chapters)
  const {products: ignored, publicMount, legacyRoutes, ...old} = manifest
  const [oldProducts, oldIndex] = await products('old', old)
  assert.deepEqual(oldProducts, [])
  assert.ok(oldIndex[0].chapters[0].route.startsWith('/docs/'))
})

void test('publisher builds and syncs the verified snapshot, preserves live on failure and skips unchanged data', async t => {
  const root = await fixture(t, tmpdir())
  const target = join(root, 'target'), work = join(root, 'work')
  await mkdir(target)
  process.env.COLLAB_PUBLISH_TARGET = target
  process.env.COLLAB_WORK_DIR = work
  t.after(() => { delete process.env.COLLAB_PUBLISH_TARGET; delete process.env.COLLAB_WORK_DIR })
  const state = fakeDatabase()
  t.mock.method(pool, 'getConnection', async () => state.db)
  const home = join(target, 'index.html')
  const original = await publish()
  assert.equal(original.status, 'published')
  assert.deepEqual(await readRelease(target), { id: original.id, fingerprint: original.fingerprint })
  const originalHome = await readFile(home, 'utf8')
  const $ = load(originalHome)
  assert.equal($('[data-product-nav] a').text(), '原型号')
  assert.equal($('[data-product-cards] strong').text(), '原型号')
  for (const prefix of [[], ['en']])
    assert.match(await readFile(join(target, ...prefix, 'products', 'stable-model', 'index.html'), 'utf8'), /Frozen body/)
  assert.equal(load(await readFile(join(target, 'en', 'index.html'), 'utf8'))('html').attr('lang'), 'en')
  assert.equal(load(await readFile(join(target, 'categories', 'hands.html'), 'utf8'))('[data-product-cards] strong').text(), '原型号')

  state.locales[0].name = '失败运行冻结名称'
  state.state.missingBody = true
  await assert.rejects(publish(), /发布运行/)
  assert.equal(await readFile(home, 'utf8'), originalHome)
  assert.equal((await readRelease(target)).id, original.id)
  const [failedId, failed] = [...state.runs].find(([, run]) => run.status === 'failed')
  assert.ok(!(await readdir(join(work, 'versions'))).includes(failedId))

  state.state.missingBody = false
  state.locales[0].name = '重新冻结的名称'
  await writeFile(join(target, 'obsolete.html'), 'obsolete')
  const next = await publish()
  assert.equal(next.status, 'published')
  assert.notEqual(next.fingerprint, failed.fingerprint)
  assert.equal(state.captures, 3)
  assert.match(await readFile(home, 'utf8'), /重新冻结的名称/)
  await assert.rejects(readFile(join(target, 'obsolete.html')), { code: 'ENOENT' })
  assert.equal((await publish()).status, 'skipped')
  assert.equal((await readRelease(target)).id, next.id)
})

void test('pre-product frozen inputs still rebuild in their original mounts', async t => {
  const { db } = fakeDatabase(), root = await fixture(t)
  const { manifest: {products, publicMount, legacyRoutes, siteDownloads, ...old} } = await capture(db)
  const v1 = { ...old, format: 1, chapters: old.chapters.map(({route, ...c}) => c) }
  for (const frozen of [v1, old]) {
    const dir = join(root, String(frozen.format)), input = join(dir,'input'), outDir = join(dir,'public-output')
    await mkdir(input,{recursive:true}); await prepare(db,input,frozen)
    await build({...await prepareSnapshot({dir,input,outDir}), root:pathToFileURL(dir + sep), outDir, logLevel:'silent'})
    await verifySnapshot(outDir, await json(join(input,'contracts.json')))
    const $ = load(await readFile(join(outDir,'index.html'),'utf8'))
    assert.equal($('[data-product-nav], [data-product-cards]').length, 0)
    assert.equal($('main[data-catalog] nav a').length, 2)
  }
})
