import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { load } from 'cheerio'
import { renderChapterPage } from '../../src/collab/chapter-render.ts'
import { editorSchema } from '../../src/collab/editor-schema.ts'
import { prosemirrorJSONToYDoc } from '@tiptap/y-tiptap'
import * as Y from 'yjs'
import { chapterHeadings, manualTree } from '../../src/collab/chapter-tree.ts'
import { exportSavedChapterMarkdown, readSavedChapter } from '../../src/collab/export-markdown.ts'
import { legacyDownloadGuide } from '../../src/collab/import/download-chapters.ts'
import { prepareFrozenDownloads, frozenDownloadPaths, frozenDownloadDocument, verifyFrozenDownloadOutput } from '../../src/site/build/frozen-downloads.mjs'

const oldBase = '/products/docs/'
const legacyPages = async language => JSON.parse(await readFile(new URL(`../../content/site-definitions/${language}/pages.json`, import.meta.url), 'utf8'))
  .pages.map(p => p.path).filter(p => /(?:^|\/)downloads\.html$/.test(p))
const id = n => `00000000-0000-8000-8000-${n.toString(16).padStart(12, '0')}`
const toBody = (body) => {
  const doc = prosemirrorJSONToYDoc(editorSchema(), body, 'body')
  try { return exportSavedChapterMarkdown(Y.encodeStateAsUpdate(doc)) }
  finally { doc.destroy() }
}
async function snapshot(root, legacy) {
  const m = { products: [], chapters: [], siteDownloads: [] }, index = []
  let n = 1
  for (const { language, urls } of legacy) {
    for (const url of urls) {
      const productId = url.match(/\/products\/([^/]+)\/downloads\.html$/)?.[1]
      const manualId = id(n++), chapterId = id(n++)
      const route = `${oldBase}${language}/manuals/${productId ?? 'common'}/download-guide/`
      const { title, body } = legacyDownloadGuide(language, productId)
      const { html, ...reading } = await renderChapterPage(toBody(body), chapterId, language, title)
      await writeFile(join(root, `${chapterId}.html`), html)
      await writeFile(join(root, `${chapterId}.reading.json`), JSON.stringify(reading))
      index.push({ manual_id: manualId, language, chapters: [{ id: chapterId, title, route }] })
      m.chapters.push({ chapter_id: chapterId, manual_id: manualId, title, route })
      if (productId) {
        let product = m.products.find(p => p.product_id === productId)
        if (!product) m.products.push(product = { product_id: productId, card_resource_id: null, locales: [] })
        product.locales.push({ language, name: '', description: '', manual_id: manualId, download_chapter_id: chapterId })
      } else m.siteDownloads.push({ language, chapter_id: chapterId })
    }
  }
  await writeFile(join(root, 'index.json'), JSON.stringify(index))
  await prepareFrozenDownloads(m, root)
  return m
}

void test('22 old .html URLs are emitted from frozen language associations without needing complete product cards', async t => {
  const root = await mkdtemp(join(tmpdir(), 'frozen-downloads-'))
  t.after(() => rm(root, { recursive: true, force: true }))
  const legacy = await Promise.all(['zh-CN', 'en'].map(async language => ({ language, urls: await legacyPages(language) })))
  await snapshot(root, legacy)
  const paths = await frozenDownloadPaths(root)
  const expected = legacy.flatMap(({ urls }) => urls.map(url => oldBase + url.slice(1))).sort((a, b) => a.localeCompare(b))
  assert.equal(expected.length, 22)
  assert.deepEqual(paths.map(({ params }) => `${oldBase}${params.download}.html`).sort((a, b) => a.localeCompare(b)), expected)
  const out = join(root, 'out')
  for (const { props: { page } } of paths) {
    const document = await frozenDownloadDocument(root, page, '')
    const $ = load(document)
    assert.equal($('html').attr('lang'), page.language)
    assert.equal($('h1').length, 1)
    assert.match($('article').text(), page.language === 'en' ? /Applicable models/ : /适用型号/)
    assert.doesNotMatch($('article').html(), /feishu[.]cn|Feishu|飞书/)
    const output = join(out, `${page.path}.html`)
    await mkdir(dirname(output), { recursive: true })
    await writeFile(output, document)
  }
  await verifyFrozenDownloadOutput(root, out)
  const summary = load(await readFile(join(out, 'downloads.html'), 'utf8'))
  const oldChineseSummary = JSON.parse(await readFile(new URL('../../content/site-definitions/zh-CN/pages.json', import.meta.url)))
    .pages.find(p => p.path === '/downloads.html')
  for (const anchor of Object.keys(oldChineseSummary.anchorTargets)) assert.equal(summary(`article [id="${anchor}"]`).length, 1)
  assert.match(summary('article').text(), /RY-J1-0102-90/)
  const englishSummary = load(await readFile(join(out, 'en/downloads.html'), 'utf8'))
  for (const category of ['hands', 'grippers', 'ecosystem']) assert.equal(englishSummary(`#models-${category}`).length, 1)
  const model = load(await readFile(join(out, 'en/products/ry-h1-16-a2/downloads.html'), 'utf8'))
  assert.equal(model('article [id="ry-h1-16-a2"]').length, 1)

  await writeFile(join(out, 'downloads.html'), '<article>Wrong version</article>')
  await assert.rejects(verifyFrozenDownloadOutput(root, out), /与冻结章节正文不符/)
})

void test('an existing frozen download is unchanged when a later snapshot carries the edit', async t => {
  const root = await mkdtemp(join(tmpdir(), 'download-frozen-'))
  t.after(() => rm(root, { recursive: true, force: true }))
  const first = join(root, 'first'), next = join(root, 'next')
  await Promise.all([mkdir(first), mkdir(next)])
  const legacy = [{ language: 'zh-CN', urls: ['/products/ry-h1-16-a2/downloads.html'] }]
  for (const dir of [first, next]) await snapshot(dir, legacy)
  const [path] = await frozenDownloadPaths(first)
  const { page } = path.props
  const original = await frozenDownloadDocument(first, page, '')
  await writeFile(join(next, `${page.chapterId}.html`), '<p>已更新适用型号与下载说明。</p>')
  assert.match(await frozenDownloadDocument(next, page, ''), /已更新/)
  assert.equal(await frozenDownloadDocument(first, page, ''), original)
})

void test('old inputs and invalid bindings are skipped; changing the main manual preserves an existing download', async t => {
  const root = await mkdtemp(join(tmpdir(), 'download-old-input-'))
  t.after(() => rm(root, { recursive: true, force: true }))
  assert.deepEqual(await frozenDownloadPaths(root), [])
  const manualId = id(1), chapterId = id(2)
  const chapters = [{ chapter_id: chapterId, manual_id: manualId }]
  await writeFile(join(root, 'index.json'), JSON.stringify([{ manual_id: manualId, language: 'zh-CN', chapters: [{ id: chapterId, title: '下载' }] }]))
  await prepareFrozenDownloads({ chapters }, root)
  assert.deepEqual(await frozenDownloadPaths(root), [])
  await rm(join(root, 'download-pages.json'))
  await prepareFrozenDownloads({ chapters, siteDownloads: [{ language: 'en', chapter_id: chapterId }], products: [
    { product_id: 'wrong-manual', locales: [{ language: 'zh-CN', manual_id: id(3), download_chapter_id: chapterId }] },
    { product_id: 'deleted', locales: [{ language: 'zh-CN', manual_id: manualId, download_chapter_id: id(4) }] },
  ] }, root)
  const [{ params }] = await frozenDownloadPaths(root)
  assert.equal(params.download, 'products/wrong-manual/downloads')
})


await test('workbench groups custom chapters before the bound product download and hides the global chapter', () => {
  const manual = { manual_id: 'hand', language: 'zh-CN', download_chapter_id: 'bound', site_download_chapter_id: 'global' }
  const ids = ['index', 'software', 'sdk', 'protocol', 'specifications', 'faq', 'bound', 'global', 'custom']
  const items = ids.map((chapter_id, position) => ({
    chapter_id, manual_id: 'hand', position, parent_id: null,
    source_chapter_id: position < 6 ? chapter_id : null,
  }))
  items.push({ chapter_id: 'sdk-child', manual_id: 'hand', position: 0, parent_id: 'sdk', source_chapter_id: null })
  const { groups, tree } = manualTree(items, manual)
  const outline = groups.map(group => [group.title, group.nodes.map(node => node.chapter_id)])
  assert.deepEqual(outline, [
    ['产品手册', ['index', 'software', 'custom', 'bound']],
    ['SDK 与二次开发', ['sdk']], ['通信协议', ['protocol']], ['机械资料', ['specifications']], ['常见问题', ['faq']],
  ])
  assert.equal(tree.get('sdk')[0].chapter_id, 'sdk-child')
  assert.deepEqual(manualTree(items.filter(item => item.chapter_id !== 'bound'), { ...manual, download_chapter_id: null })
    .groups[0].nodes.map(node => node.chapter_id), ['index', 'software', 'custom'])
})

await test('durable workbench headings include every H2 with the same anchors as the live editor', () => {
  const heading = (level, text, anchor) => ({ type: 'heading', attrs: { level, anchor }, content: [{ type: 'text', text }] })
  const body = { type: 'doc', content: [
    heading(1, 'Overview'), heading(2, 'Overview'), heading(2, 'Connector'), heading(3, 'Subheading'),
    heading(2, 'Mounting'), heading(2, 'Dimensions'), heading(2, '灵巧手机械图纸相关', 'drawings'), heading(2, '仿真模型'),
  ] }
  const schema = editorSchema()
  const doc = prosemirrorJSONToYDoc(schema, body, 'body')
  try {
    assert.deepEqual(chapterHeadings(readSavedChapter(Y.encodeStateAsUpdate(doc))), [
      { id: 'overview-1', text: 'Overview' }, { id: 'connector', text: 'Connector' },
      { id: 'mounting', text: 'Mounting' }, { id: 'dimensions', text: 'Dimensions' },
      { id: 'drawings', text: '灵巧手机械图纸相关' }, { id: '仿真模型', text: '仿真模型' },
    ])
  } finally { doc.destroy() }
})
