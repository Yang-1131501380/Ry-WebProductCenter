import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import test from 'node:test'
import { loadModel } from '../../src/core/model/model-io.mjs'
import { projectRoot } from '../../src/core/filesystem/paths.mjs'
import { migrateLegacyProducts, planLegacyProducts } from '../../src/collab/server/products-migration.ts'
import { emptyProductLocale, listSnapshotProducts, productReadiness, readProductInput } from '../../src/collab/server/products.ts'
import { adapter, callback, closeHttp, fake, fixture, host, listening, pair, unauthorized } from './fixture.mjs'

const model = loadModel(projectRoot)
const origin = 'https://products.acceptance.invalid'
const bySlug = slug => model.catalog.products.find(product => product.slug === slug)
const sourceFor = id => {
  const definition = model.manuals[id]
  return { manual_id: randomUUID(), locale: definition.locale ?? 'zh-CN', source_id: id, directory: definition.sourceDirectory }
}
const cardFor = slug => {
  const { filename, sha256, size } = model.assets.assets[bySlug(slug).image]
  return { resource_id: randomUUID(), filename, sha256, bytes: size, object_key: `ProductCenter/test/${filename}` }
}

void test('legacy catalog preserves primary selection, sibling manuals, card and unresolved original references', () => {
  const main = sourceFor('ethercat-en'), extra = sourceFor('ethercat-dual-en'), zh = sourceFor('ethercat')
  const card = cardFor('ethercat')
  const plan = planLegacyProducts(model, [extra, main, zh], [card])
  const ethercat = plan.find(row => row.product.product_id === 'ethercat')
  assert.equal(ethercat.product.card_resource_id, card.resource_id)
  assert.equal(ethercat.product.line, '生态产品')
  assert.equal(ethercat.product.position, bySlug('ethercat').order)
  assert.equal(ethercat.product.locales.find(row => row.language === 'en').manual_id, main.manual_id)
  assert.equal(ethercat.product.locales.find(row => row.language === 'zh-CN').manual_id, zh.manual_id)
  assert.ok(ethercat.localeMappings[1].candidates.some(row => row.mappedManualId === extra.manual_id))
  assert.ok(ethercat.issues.some(issue => issue.source === 'ethercat-dual-en' && issue.reason === 'additional-manual-not-primary'))
  assert.ok(ethercat.downloadRoutes.includes('/en/products/ethercat/downloads.html'))
  const hand = plan.find(row => row.product.product_id === 'ry-h2')
  assert.equal(hand.product.card_resource_id, null)
  assert.equal(hand.image.sha256, cardFor('ry-h2').sha256)
  assert.ok(hand.issues.some(issue => issue.source === 'ry-h2-software' && issue.reason === 'software-reference-unmapped'))
  assert.ok(hand.downloadRoutes.includes('/products/ry-h2/downloads.html'))
  assert.ok(hand.legacy.softwareSourceIds.includes('ry-h2-software'))
  assert.notEqual(hand.product.locales[0].description, '')
  assert.equal(hand.product.locales[1].description, '')
})

void test('localized readiness identifies actual missing references and shares one main manual across different products', () => {
  const manual = { manual_id: randomUUID(), language: 'zh-CN', title: '共享主手册' }
  const chapter = { chapter_id: randomUUID(), manual_id: manual.manual_id, title: '入口', parent_id: null }
  const card = cardFor('ry-h2')
  const locale = { ...emptyProductLocale('zh-CN'), name: '型号', description: '说明', manual_id: manual.manual_id }
  const product = { product_id: 'first', position: 0, line: '灵巧手', card_resource_id: card.resource_id,
    locales: [locale, { ...emptyProductLocale('en'), manual_id: manual.manual_id, download_chapter_id: chapter.chapter_id }] }
  const refs = { images: [card], manuals: [manual], chapters: [chapter] }
  const status = productReadiness(product, refs)
  assert.deepEqual(status[0], { language: 'zh-CN', missing: [], entry_chapter_id: chapter.chapter_id, download: 'unset' })
  assert.deepEqual(status[1], { language: 'en', missing: ['name', 'description', 'manual-language'], entry_chapter_id: null, download: 'wrong-manual' })
  assert.deepEqual(productReadiness({ ...product, product_id: 'second' }, refs), status)
  assert.deepEqual(productReadiness(product, { ...refs, chapters: [] })[0].missing, ['entry-missing'])
  assert.deepEqual(productReadiness(product, { ...refs, manuals: [], images: [] })[0].missing, ['card-invalid', 'manual-missing'])
  assert.throws(() => readProductInput({ ...product, product_id: 'new-id' }, 'first'), /标识不能修改/)
  assert.throws(() => readProductInput({ ...product, locales: [locale, locale] }), /只能保存一条/)
})

const isolated = Boolean(process.env.ACCEPTANCE_MARIADB_BIN || process.env.ACCEPTANCE_ISOLATED_MARIADB_URL)
void test('isolated MariaDB: schema, one-time migration, authenticated creation and rename keep stable route', {
  skip: !isolated && 'provide isolated MariaDB fixture', timeout: 120_000,
}, async t => {
  const { pool, ensureSchema, createCollabServer, cleanup } = await fixture(t, origin)
  await ensureSchema()
  await ensureSchema()
  await assert.rejects(migrateLegacyProducts(pool), /先导入旧手册与卡片资源/)
  assert.equal((await pool.query('SELECT COUNT(*) n FROM collab_product_migrations'))[0][0].n, 0)
  const zh = sourceFor('ry-h2'), en = sourceFor('ry-h2-en'), empty = sourceFor('ethercat')
  for (const row of [zh, en, empty]) {
    await pool.query('INSERT INTO collab_manuals(manual_id,language,title) VALUES (?,?,?)', [row.manual_id, row.locale, row.source_id])
    await pool.query('INSERT INTO collab_manual_sources VALUES (?,?,?,?)', [row.manual_id, row.locale, row.source_id, row.directory])
  }
  const chapter = randomUUID()
  await pool.query('INSERT INTO collab_chapters (chapter_id,manual_id,title,position,body) VALUES (?,?,?,?,?)', [chapter, zh.manual_id, '介绍', 0, Buffer.from([0, 0])])
  await pool.query('INSERT INTO collab_chapter_sources VALUES (?,?,?,?)', [chapter, zh.manual_id, 'index', 'index'])
  const card = cardFor('ry-h2')
  await pool.query('INSERT INTO collab_resources(resource_id,object_key,filename,bytes,qetag,sha256) VALUES (?,?,?,?,?,?)',
    [card.resource_id, card.object_key, card.filename, card.bytes, 'test', card.sha256])
  await pool.query('INSERT INTO collab_products VALUES (?,?,?,NULL)', ['ry-h5', '已编辑', 50])
  const [report, parallelReplay] = await Promise.all([migrateLegacyProducts(pool), migrateLegacyProducts(pool)])
  assert.deepEqual(parallelReplay, report)
  assert.equal(report.products.find(row => row.product.product_id === 'ry-h5').result, 'preserved-existing')
  assert.equal(report.products.find(row => row.product.product_id === 'ry-h2').product.card_resource_id, card.resource_id)

  const api = createCollabServer({ port: 0, adapter })
  cleanup(() => closeHttp(api))
  const url = `http://${host}:${await listening(api)}`
  const request = (path, options) => fetch(url + path, { redirect: 'manual', ...options })
  const route = '/api/products'
  await unauthorized(await request(route))
  await unauthorized(await request(route, { method: 'POST' }))
  const begin = await request('/api/auth/feishu')
  const state = new URL(begin.headers.get('location')).searchParams.get('state')
  const finish = await request(callback + '?' + new URLSearchParams({ state, code: fake.code }), {
    headers: { Cookie: pair(begin.headers.getSetCookie()[0]) },
  })
  const session = pair(finish.headers.getSetCookie().find(cookie => cookie.startsWith('collab_session=')))
  const get = path => request(path, { headers: { Cookie: session } })
  const write = (path, method, data, requestOrigin = origin) => request(path, { method, body: JSON.stringify(data),
    headers: { Cookie: session, Origin: requestOrigin, 'Content-Type': 'application/json' } })
  const options = await (await get(route)).json()
  const { readiness, ...product } = options.products.find(row => row.product_id === 'ry-h2')
  assert.deepEqual(readiness[0].missing, [])
  assert.equal(options.chapters.find(row => row.chapter_id === chapter).can_upload, true)
  assert.equal(readiness[0].entry_chapter_id, chapter)
  assert.deepEqual(readiness[1].missing, ['description', 'entry-missing'])
  assert.equal(options.products.find(row => row.product_id === 'ry-h5').line, '已编辑')
  const chaptersBefore = await (await get('/api/chapters')).json()
  const before = chaptersBefore.chapters.find(row => row.chapter_id === chapter).route
  assert.equal(chaptersBefore.manuals.find(row => row.manual_id === zh.manual_id).counterpart_id, en.manual_id)
  assert.equal((await write(route, 'POST', product, 'https://other.invalid')).status, 403)
  assert.equal((await write(route, 'POST', product)).status, 409)
  assert.equal((await write(`${route}/ry-h2`, 'PUT', { ...product, product_id: 'changed' })).status, 400)
  const renamed = { ...product, locales: product.locales.map(row => row.language === 'zh-CN' ?
    { ...row, name: '新展示名', download_chapter_id: chapter } : row) }
  const response = await write(`${route}/ry-h2`, 'PUT', renamed)
  assert.equal(response.status, 200)
  assert.equal((await response.json()).readiness[0].download, 'ready')
  const create = { ...renamed, product_id: 'new-product' }
  assert.equal((await write(route, 'POST', create)).status, 201)
  assert.equal((await write(route, 'POST', { ...create, product_id: 'invalid-manual', locales: [{ ...create.locales[0], manual_id: en.manual_id }] })).status, 400)
  assert.equal(await (await get('/api/chapters')).json().then(data => data.chapters.find(row => row.chapter_id === chapter).route), before)
  assert.equal((await migrateLegacyProducts(pool)).migration, 'legacy-product-catalog-v1')
  assert.deepEqual(await migrateLegacyProducts(pool, () => assert.fail('already migrated; should not read old files')), report)
  const frozen = await listSnapshotProducts(pool)
  assert.deepEqual(frozen.find(row => row.product_id === 'ry-h2'), renamed)
  assert.equal(frozen.find(row => row.product_id === 'new-product').locales[0].manual_id, zh.manual_id)
  await pool.query('DELETE FROM collab_chapter_sources WHERE chapter_id=?', [chapter])
  await pool.query('DELETE FROM collab_chapters WHERE chapter_id=?', [chapter])
  const { products } = await (await get(route)).json()
  assert.deepEqual(products.find(row => row.product_id === 'ry-h2').readiness[0], {
    language: 'zh-CN', missing: ['entry-missing'], entry_chapter_id: null, download: 'missing',
  })
})
