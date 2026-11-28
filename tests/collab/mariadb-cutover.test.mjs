import test from 'node:test'
import assert from 'node:assert/strict'
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { mkdir, writeFile, readFile } from 'node:fs/promises'
import { randomUUID } from 'node:crypto'
import { join } from 'node:path'
import { load } from 'cheerio'
import { fixture } from './fixture.mjs'
import { allManuals, planImport } from '../../src/collab/import/plan.ts'

const node = (...args) => promisify(execFile)(process.execPath, args, { timeout: 150_000, windowsHide: true, maxBuffer: 8 * 1024 * 1024 })
void test('full catalog cutover: legacy migration, frozen site, original download and chapter paths', {
  skip: !(process.env.ACCEPTANCE_MARIADB_BIN || process.env.ACCEPTANCE_ISOLATED_MARIADB_URL), timeout: 240_000,
}, async t => {
  const { pool, ensureSchema, sandbox } = await fixture(t, 'https://cutover.acceptance.invalid')
  process.env.COLLAB_QINIU_PUBLIC_BASE = 'https://assets.acceptance.invalid'
  await ensureSchema()
  const report = await planImport(allManuals())
  assert.deepEqual(report.blockers, [])
  assert.equal(report.resources.filter(r => r.catalogCard).length, 13)
  const { importReport } = await import('../../src/collab/import/apply.ts')
  await importReport(pool, report) // This local fixture tests registration without uploading remote files.
  const { migrateLegacyProducts } = await import('../../src/collab/server/products-migration.ts')
  const { migrateDownloadChapters } = await import('../../src/collab/import/download-chapters.ts')
  const migration = { products: await migrateLegacyProducts(pool), downloads: await migrateDownloadChapters(pool) }
  assert.ok(migration.products.products.every(p => p.product.card_resource_id))
  const unresolved = migration.downloads.filter(d => d.status !== 'migrated')
  assert.deepEqual(unresolved, [])
  const { manuals } = await import('../../src/collab/server/store.ts')
  const rows = await manuals()
  assert.equal(rows.length, report.manuals.length)
  assert.ok(rows.some(row => row.counterpart_id && row.product_line !== '通用'))
  const [[{ count }]] = await pool.query('SELECT COUNT(*) AS count FROM collab_legacy_spreadsheets')
  assert.ok(count > 0)
  const { capture } = await import('../../src/collab/publish/snapshot.ts')
  const { prepare } = await import('../../src/collab/publish/prepare.ts')
  const root = join(sandbox, 'publish'), version = join(root, 'versions', randomUUID())
  const input = join(version, 'input')
  await mkdir(input, { recursive: true })
  await writeFile(join(root, '.collab-publisher'), 'collab-v1\n')
  const db = await pool.getConnection()
  try { await prepare(db, input, (await capture(db, true)).manifest) } finally { db.release() }
  const build = await node('scripts/runtime/site/build-docs.mjs', '--snapshot', version)
  assert.match(build.stdout, /正式产物校验通过/)
  const out = join(version, 'public-output')
  const $ = load(await readFile(join(out, 'index.html'), 'utf8'))
  assert.equal($('link[rel=canonical]').attr('href'), 'https://www.ruirobot.cn/products/docs/')
  assert.ok($('[data-product-cards] a').length)
  for (const row of migration.downloads) {
    const $ = load(await readFile(join(out, ...row.path.slice('/products/docs/'.length).split('/')), 'utf8'))
    assert.equal($('main').attr('data-download-chapter'), row.chapter_id)
    assert.match($('article a[href*="feishu.cn"]').first().attr('href'), /^https:/)
  }
  for (const [legacy] of Object.entries(report.legacyChapterPaths)) {
    const $ = load(await readFile(join(out, ...legacy.slice(1).split('/')), 'utf8'))
    assert.equal($('main[data-chapter]').length, 1, legacy)
  }
  t.diagnostic(build.stdout.split('\n').find(line => line.includes('正式产物校验通过')))
})
