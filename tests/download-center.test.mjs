import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import test from 'node:test'
import { load } from 'cheerio'
import { downloadBundlesEnabled, downloadCategories } from '../content/publishing/downloads.mjs'
import { resourceSource } from '../src/core/content/resource-state.mjs'
import { englishUi } from '../src/core/site/localization.mjs'
import { renderDownloadPage } from '../src/core/site/english-pages.mjs'
import { readArchiveIndex } from '../src/site/build/archive-index.mjs'
import { packCategoryBundle, planCategoryBundles } from '../src/site/build/category-bundles.mjs'
import { categoryBundleUrl, loadPublishedCategoryBundles, verifyCategoryBundle } from '../src/site/build/category-bundle-delivery.mjs'
import { downloadModules, manualProductAliasesFrom, productDownloadFiles } from '../src/site/build/downloads-data.mjs'
import { createResourceUsageCollector } from '../src/site/build/used-resources.mjs'

const moduleIds = ['software', 'mechanical', 'sdk-windows', 'sdk-linux', 'sdk-arm', 'actions', 'config', 'repair']
const englishTitles = ['Host Software and Drivers', 'Mechanical and Simulation Resources', 'Windows Development Resources', 'Linux Development Resources', 'Embedded & ARM Development Resources', 'Hand Motion Groups', 'Configuration Files', 'Repair Tools']
const chineseTitles = ['上位机软件与驱动', '机械与仿真资料', 'Windows 开发资料', 'Linux 开发资料', '嵌入式 / ARM 开发资料', '手部动作组', '配置文件', '修复工具']
const product = { id: 'ry-h1-16', slug: 'ry-h1-16', title: 'RY-H1(16) 灵巧手' }
const resource = (relative, owner = product.id, locale = 'zh-CN') => ({
  id: relative, filename: path.posix.basename(relative), product: owner, locale,
  source: `${locale}/products/hands/${product.slug}/${relative}`, sha256: createHash('sha256').update(path.posix.basename(relative)).digest('hex')
})

void test('download modules and localized titles have the required order', () => {
  assert.equal(downloadBundlesEnabled, true)
  assert.deepEqual(downloadCategories.map(item => item.id), moduleIds)
  assert.deepEqual(downloadCategories.map(item => item.title), chineseTitles)
  assert.deepEqual(Object.keys(englishUi.downloadCategories), moduleIds)
  assert.deepEqual(Object.values(englishUi.downloadCategories).map(item => item.title), englishTitles)
})

void test('classifies platform, driver, simulation, and legacy example files', () => {
  const cases = {
    software: ['software/Rui_Hand_setup.zip', 'software/rui-hand_2.0.8_arm64.deb', 'software/Upgrade-tools.zip', 'software/drivers/npcap.zip', 'software/JCurve.zip'],
    mechanical: ['mechanical/cad/part.STEP', 'mechanical/simulation/MuJoCo.7z', 'mechanical/urdf/model.rar'],
    'sdk-windows': ['sdk/windows/ryhandlibx64.dll', 'sdk/demo_windows_cpp.zip', 'sdk/windows.zip', 'sdk/examples/rh6_rm.zip', 'sdk/examples/SmartHand.zip', 'sdk/examples/RyClaw-110.rar', 'sdk/examples/ecat2xx.rar', 'sdk/examples/ryhand15.rar'],
    'sdk-linux': ['sdk/linux/libryhand.so', 'sdk/setup-can-linux.sh', 'sdk/demo_linux_x64_cpp.zip', 'sdk/linux.zip', 'sdk/examples/angles2motor.py', 'sdk/motor2angles.py', 'sdk/examples/ryecat2canfd.c', 'sdk/examples/ryhand-en.zip'],
    'sdk-arm': ['sdk/libryhandarm.so', 'sdk/arm/libryhandarm64.so', 'sdk/demo_linux_ARM64_cpp.zip', 'sdk/demo_arm64_cpp.zip'],
    actions: ['actions/wave.txt'],
    config: ['config/dexhand6.xml', 'config/rm-v1-0-3-1.realman'],
    repair: ['software/repair/DirectXRepair-v3.7.zip']
  }
  for (const [category, relatives] of Object.entries(cases)) {
    for (const relative of relatives) assert.deepEqual(downloadModules(resource(relative)), [category], relative)
  }
  assert.deepEqual(downloadModules(resource('sdk/common/ryhandlib.h')), ['sdk-windows', 'sdk-linux'])
  for (const relative of ['videos/demo.zip', 'software/demo.mp4', 'documents/protocol.zip', 'sdk/guide.docx', 'software/table.xlsx', 'mechanical/drawing.pdf', 'sdk/README.md', 'images/gallery.zip', 'mechanical/image.png']) {
    assert.deepEqual(downloadModules(resource(relative)), [], relative)
  }
})

void test('packs each populated module and renders just one ZIP link in each localized section', async t => {
  const root = await mkdtemp(path.join(tmpdir(), 'download-modules-'))
  t.after(() => rm(root, { recursive: true, force: true }))
  const contentRoot = path.join(root, 'content')
  const translated = 'ry-h1-16-en'
  const aliases = manualProductAliasesFrom({ manuals: {
    [translated]: { id: translated, productId: product.id },
    'hand-software-en': { id: 'hand-software-en', kind: 'software', translationOf: 'hand-software' }
  } })
  const host = resource('software/Rui_Hand_setup.zip', 'hand-software-en', 'en')
  const cad = resource('mechanical/cad/hand.step')
  const simulation = resource('mechanical/simulation/hand.7z', translated, 'en')
  const header = resource('sdk/common/ryhandlib.h')
  const files = [host, cad, simulation, header, resource('sdk/windows/demo.zip'), resource('sdk/linux/demo.zip'), resource('sdk/arm/demo.zip'), resource('actions/wave.txt'), resource('config/settings.xml'), resource('software/repair/tool.zip'), resource('videos/demo.mp4'), resource('documents/guide.pdf'), resource('images/photo.png')]
  for (const file of files) {
    const target = path.join(contentRoot, file.source)
    await mkdir(path.dirname(target), { recursive: true })
    await writeFile(target, file.filename)
  }
  const downloads = productDownloadFiles({ filesByProduct: Object.groupBy(files, file => file.product) }, aliases)
  // Keep the shared host chapter scoped to one fixture product for this ZIP test.
  assert.ok(downloads.find(file => file.source === host.source).applicableProducts.includes(product.slug))
  const plan = planCategoryBundles(downloads.map(file => ({ ...file, applicableProducts: [product.slug] })))
  const bundles = plan.map(item => ({ ...item, url: categoryBundleUrl(item.key, item.filename), size: 100 }))
  assert.deepEqual(bundles.map(bundle => bundle.category), moduleIds)
  const byModule = Object.fromEntries(bundles.map(bundle => [bundle.category, bundle]))
  assert.deepEqual(new Set(byModule.mechanical.sources), new Set([cad.source, simulation.source]))
  assert.ok(byModule['sdk-windows'].sources.includes(header.source))
  assert.ok(byModule['sdk-linux'].sources.includes(header.source))
  assert.ok(!byModule['sdk-arm'].sources.includes(header.source))
  assert.match(byModule['sdk-arm'].filename, /-嵌入式-ARM 开发资料\.zip$/)
  const archive = path.join(root, 'mechanical.zip')
  const staging = path.join(root, 'stage')
  await mkdir(staging)
  await packCategoryBundle(byModule.mechanical, staging, archive, contentRoot)
  const index = await readArchiveIndex(archive)
  assert.deepEqual(index.entries.filter(item => item.kind === 'file').map(item => item.path).sort(), [
    'RY-H1(16)/Readme.txt', 'RY-H1(16)/mechanical/cad/hand.step', 'RY-H1(16)/mechanical/simulation/hand.7z'
  ])

  const visible = bundles.filter(bundle => bundle.category !== 'sdk-arm')
  const visibleIds = moduleIds.filter(id => id !== 'sdk-arm')
  for (const locale of ['zh-CN', 'en']) {
    const page = { id: 'downloads', path: `${locale === 'en' ? '/en' : ''}/products/${product.slug}/downloads.html`, productId: product.id, locale }
    const rendered = renderDownloadPage({ model: { catalog: { products: [product] }, manuals: {} }, page, categoryBundles: visible.toReversed() })
    const $ = load(rendered.content)
    const sections = $('[data-download-section]').toArray()
    assert.deepEqual(sections.map(section => $(section).attr('data-download-section')), visibleIds)
    assert.deepEqual(rendered.headings.map(heading => heading.slug), visibleIds.map(id => `download-${id}`))
    assert.equal($('#ry-h1-16').length, 1)
    assert.equal($('a').length, visibleIds.length)
    for (const section of sections) {
      const id = $(section).attr('data-download-section')
      const bundle = byModule[id]
      const title = locale === 'en' ? englishUi.downloadCategories[id].title : downloadCategories.find(category => category.id === id).title
      assert.deepEqual($(section).children().toArray().map(el => el.tagName), ['h2', 'p', 'a'])
      assert.equal($(section).find('h2').text(), title)
      assert.ok($(section).find('p.download-section__intro').text())
      const href = $(section).find('a').attr('href')
      assert.equal(href, categoryBundleUrl(bundle.key, `${bundle.model}-${title}.zip`))
      assert.equal(new URL(href).pathname, `/ProductsCenter/bundles/hands/ry-h1-16/${id}.zip`)
      assert.match($(section).find('.download-card__size').text(), /\d+(?:\.\d+)? (?:B|KB)\)/)
    }
    assert.doesNotMatch(rendered.content, /完整资料包|Complete Bundle|预览|Preview|wave\.txt|guide\.pdf/)
    const usage = createResourceUsageCollector(files, bundles)
    usage.addPage(page.path, rendered.content)
    assert.ok(usage.result().usedResourceSources.includes(resourceSource(simulation.source)))
    assert.ok(!usage.result().usedResourceSources.includes(resourceSource(resource('videos/demo.mp4').source)))
  }
})

void test('published bundles require a current manifest and public HTTP 200, size, and qetag', async t => {
  const root = await mkdtemp(path.join(tmpdir(), 'bundle-manifest-'))
  t.after(() => rm(root, { recursive: true, force: true }))
  const [item] = planCategoryBundles([{ ...resource('sdk/linux/demo.zip'), category: 'sdk-linux', applicableProducts: [product.slug] }])
  const entry = { key: item.key, filename: item.filename, fingerprint: item.fingerprint, size: 123, sha256: '0'.repeat(64), etag: 'F' + 'a'.repeat(27) }
  const directory = path.join(root, 'content/publishing')
  await mkdir(directory, { recursive: true })
  await writeFile(path.join(directory, 'category-bundles.json'), JSON.stringify({ schemaVersion: 1, bundles: [entry] }))
  const head = (url, options) => {
    assert.equal(url, categoryBundleUrl(item.key, item.filename))
    assert.equal(options.method, 'HEAD')
    assert.deepEqual(options.headers, { 'accept-encoding': 'identity' })
    return new Response(null, { status: 200, headers: { 'content-length': '123', etag: `"${entry.etag}"` } })
  }
  assert.equal((await loadPublishedCategoryBundles([item], { root, request: head }))[0].size, 123)
  await assert.rejects(loadPublishedCategoryBundles([{ ...item, fingerprint: '0'.repeat(64) }], { root, request: head }), /源文件已更新/)
  for (const [status, headers] of [
    [404, { 'content-length': '123', etag: entry.etag }],
    [200, { etag: entry.etag }],
    [200, { 'content-length': '124', etag: entry.etag }],
    [200, { 'content-length': '123', etag: 'F' + 'b'.repeat(27) }]
  ]) {
    await assert.rejects(verifyCategoryBundle(entry, () => new Response(null, { status, headers })), /匿名 HEAD/)
  }
})
