import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { mkdir, readFile } from 'node:fs/promises'
import { join } from 'node:path'
import test from 'node:test'
import { load } from 'cheerio'
import { chromium } from 'playwright-core'
import { prosemirrorJSONToYDoc } from '@tiptap/y-tiptap'
import { createServer } from 'vite'
import * as Y from 'yjs'
import { exportResource, renderChapterPage } from '../../src/collab/chapter-render.ts'
import { editorSchema } from '../../src/collab/editor-schema.ts'
import { exportChapterMarkdown, readSavedChapter } from '../../src/collab/export-markdown.ts'
import { toEditorDocument } from '../../src/core/editor/markdown.mjs'
import { closeHttp, ephemeralPort, fake, fixture, host, listening, waitFor } from './fixture.mjs'

const picture = { block: 'block.svg', inline: 'inline.svg', auto: 'auto.svg' }
const resource = Object.fromEntries(Object.keys(picture).map(key => [key, randomUUID()]))
const photo = (key, type, attrs = {}) => ({ type, attrs: { resourceId: resource[key], blockId: randomUUID(), filename: picture[key], alt: picture[key], ...attrs } })
const text = value => ({ type: 'text', text: value })
const paragraph = (...content) => ({ type: 'paragraph', content })
const body = { type: 'doc', content: [
  photo('block', 'resourceBlock', { kind: 'media' }),
  paragraph(text('前文 '), photo('inline', 'inlineResource', { width: 240, height: 120 }), text(' 后文')),
  paragraph(photo('auto', 'inlineResource')),
] }
function mapPhotos(node) {
  if (['resourceBlock', 'inlineResource'].includes(node.type)) {
    const filename = node.attrs.filename
    return exportResource(node, `/images/${filename}`, filename)
  }
  return node.content ? { ...node, content: node.content.map(mapPhotos) } : node
}
function dimensions(document, type = 'image') {
  const result = {}
  function visit(node) {
    if (node.type === type || (type === 'resourceBlock' && node.type === 'inlineResource')) {
      const { alt, filename, width, height } = node.attrs
      result[filename ?? alt] = [width ?? null, height ?? null]
    }
    node.content?.forEach(visit)
  }
  visit(document)
  return result
}
const sizes = (block, inline, legacyHeight = null) => ({
  [picture.block]: [block, null], [picture.inline]: [inline, legacyHeight], [picture.auto]: [null, null],
})

async function checkMarkup(markdown, expected, draft = false) {
  const { html } = await renderChapterPage(markdown, 'chapter', 'zh-CN', undefined, draft)
  const $ = load(html)
  assert.equal($('img').length, 3)
  for (const [alt, [width, height]] of Object.entries(expected)) {
    const image = $(`img[alt="${alt}"]`)
    assert.equal(image.attr('width'), width == null ? undefined : String(width))
    assert.equal(image.attr('height'), height == null ? undefined : String(height))
    if (width) assert.match(image.attr('style'), new RegExp(`--manual-image-width:${width}px;.*max-width:100%;height:auto`))
    else assert.equal(image.attr('data-image-size'), undefined)
  }
}

void test('块级与行内图片 Markdown 往返：单值、旧宽高、自动与标题/上下文', async () => {
  const original = structuredClone(body)
  original.content[0].attrs.width = 720
  original.content[1].content[1].attrs.title = '图注'
  original.content[1].content[1].attrs.align = 'right'
  const source = exportChapterMarkdown(mapPhotos(original))
  assert.match(source, /image-size: 720 -->/)
  assert.match(source, /image-size: 240x120 -->/)
  const imported = toEditorDocument(source)
  assert.deepEqual(dimensions(imported), sizes(720, 240, 120))
  assert.equal(imported.content[1].content[1].attrs.title, '图注')
  assert.equal(imported.content[1].content[1].attrs.align, 'right')
  assert.equal(imported.content[1].content[2].text, ' 后文')
  await checkMarkup(source, sizes(720, 240, 120), true)
  await checkMarkup(source, sizes(720, 240, 120))
  original.content[0].attrs.width = null
  original.content[1].content[1].attrs.width = null
  original.content[1].content[1].attrs.height = null
  const cleared = exportChapterMarkdown(mapPhotos(original))
  assert.doesNotMatch(cleared, /image-size:/)
  assert.deepEqual(dimensions(toEditorDocument(cleared)), sizes(null, null))
  assert.throws(() => toEditorDocument('![](a.png)<!-- image-size: 0 -->'), /图片尺寸标记/)
})

const haveDatabase = process.env.ACCEPTANCE_MARIADB_BIN || process.env.ACCEPTANCE_ISOLATED_MARIADB_URL
const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="1000" viewBox="0 0 1600 1000"><rect width="1600" height="1000" fill="navy"/></svg>'

void test('隔离浏览器与 MariaDB：图片尺寸编辑、协作保存、历史恢复、草稿及冻结 HTML', {
  skip: haveDatabase ? false : 'requires isolated MariaDB fixture', timeout: 55_000,
}, async t => {
  const port = await ephemeralPort(), origin = `http://${host}:${port}`
  const { pool, ensureSchema, createCollabServer, sandbox, cleanup } = await fixture(t, origin)
  process.env.COLLAB_PUBLISH_TARGET = join(sandbox, 'publisher')
  process.env.COLLAB_QINIU_PUBLIC_BASE = 'https://assets.invalid'
  await ensureSchema()
  const chapter = randomUUID(), manual = randomUUID(), title = '圖片尺寸驗收'
  const doc = prosemirrorJSONToYDoc(editorSchema(), body, 'body')
  const encoded = Buffer.from(Y.encodeStateAsUpdate(doc))
  doc.destroy()
  await pool.execute('INSERT INTO collab_manuals (manual_id,language,title) VALUES (?, ?, ?)', [manual, 'zh-CN', title])
  await pool.execute('INSERT INTO collab_chapters (chapter_id,manual_id,title,position,body) VALUES (?, ?, ?, 0, ?)', [chapter, manual, title, encoded])
  for (const [key, id] of Object.entries(resource)) {
    await pool.execute('INSERT INTO collab_resources (resource_id,object_key,filename,bytes,qetag,sha256,owner_manual_id) VALUES (?,?,?,1,?,?,?)',
      [id, `collab/${id}`, picture[key], '1'.repeat(28), '2'.repeat(64), manual])
  }
  const { createSession } = await import('../../src/collab/server/auth.ts')
  const api = createCollabServer({ port: 0 })
  cleanup(() => closeHttp(api))
  const apiOrigin = `http://${host}:${await listening(api)}`, ws = `ws://${host}:${await listening(api)}`
  const vite = await createServer({
    configFile: 'src/collab/vite.config.mjs', cacheDir: join(sandbox, 'vite-cache'), envDir: false,
    server: { host, port, strictPort: true, hmr: false, proxy: { '/api/': apiOrigin, '/batches/': ws.replace('ws:', 'http:'), '/sync': { target: ws, ws: true } } },
  })
  cleanup(() => vite.close())
  await vite.listen()
  const browser = await chromium.launch(process.env.ACCEPTANCE_CHROME ? { executablePath: process.env.ACCEPTANCE_CHROME } : { channel: 'chrome' })
  cleanup(() => browser.close())
  const chapterURL = `${origin}/#${chapter}`, draftURL = `${origin}/api/chapters/${chapter}/preview`
  const saved = page => page.locator('[data-saved="true"]').waitFor({ timeout: 12_000 })
  async function reader(name) {
    const session = await createSession({ openId: name, appId: fake.appId, name, avatarUrl: '' })
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, serviceWorkers: 'block' })
    await context.addCookies([{ name: 'collab_session', value: session, url: origin, httpOnly: true }])
    await context.route('**/*', async route => {
      const url = new URL(route.request().url())
      if (url.pathname.startsWith('/api/resources/') || url.hostname === 'assets.invalid') return route.fulfill({ contentType: 'image/svg+xml', body: svg })
      return url.origin === origin ? route.continue() : route.abort()
    })
    const page = await context.newPage()
    await page.goto(chapterURL)
    await saved(page)
    return page
  }
  const editorPhoto = (page, key) => page.locator(`.tiptap img[alt="${picture[key]}"]`)
  const input = page => page.getByRole('spinbutton', { name: '图片宽度像素' })
  async function widthInDb(expected) {
    return waitFor(async () => {
      const [[row]] = await pool.execute('SELECT body,generation FROM collab_chapters WHERE chapter_id=?', [chapter])
      const widths = dimensions(readSavedChapter(row.body), 'resourceBlock')
      return JSON.stringify(widths) === JSON.stringify(expected) ? row : null
    }, `MariaDB dimensions not ${JSON.stringify(expected)}`)
  }
  async function waitWidth(locator, width) {
    await waitFor(async () => (await locator.getAttribute('width')) === (width === null ? null : String(width)), `HTML width was not ${width}`)
  }
  async function edit(page, key, value, applyKey = 'Enter') {
    await editorPhoto(page, key).click()
    await input(page).fill(value)
    await input(page).press(applyKey)
    await waitWidth(editorPhoto(page, key), value === '' ? null : Number(value))
  }
  async function box(locator, expected, clamp = false) {
    await locator.evaluate(img => img.decode())
    const { width, available, height } = await locator.evaluate(img => {
      const { width, height } = img.getBoundingClientRect()
      const parent = img.parentElement, style = getComputedStyle(parent)
      const available = parent.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight)
      return { width, available, height }
    })
    assert.ok(Math.abs(width - Math.min(expected, available)) < 1, `image ${width}, expected ${expected}, container ${available}`)
    assert.ok(Math.abs(height - width * 1000 / 1600) < 1, `image ratio distorted: ${width}x${height}`)
    if (clamp) assert.ok(width < expected)
  }

  let author = await reader('writer')
  const peer = await reader('peer')
  await editorPhoto(peer, 'inline').click()
  assert.equal(await input(peer).inputValue(), '240')
  assert.equal(await editorPhoto(peer, 'inline').getAttribute('height'), '120')
  await edit(author, 'block', '690')
  await edit(author, 'inline', '705')
  const stored = await widthInDb(sizes(690, 705))
  await waitWidth(editorPhoto(peer, 'inline'), 705)
  await waitFor(async () => (await input(peer).inputValue()) === '705', 'selected peer control did not refresh')
  await waitWidth(editorPhoto(peer, 'block'), 690)
  const [[version]] = await pool.execute('SELECT MAX(revision) AS revision FROM collab_history WHERE chapter_id=?', [chapter])
  const revision = Number(version.revision)
  assert.ok(revision > 0)
  await author.reload(); await saved(author)
  await waitWidth(editorPhoto(author, 'block'), 690)
  await editorPhoto(author, 'block').click()
  await input(author).fill('8193')
  await input(author).press('Enter'); await input(author).press('Tab')
  await waitWidth(editorPhoto(author, 'block'), 690)
  for (const [key, width] of [['block', 690], ['inline', 705]]) await box(editorPhoto(author, key), width)
  await author.setViewportSize({ width: 390, height: 844 })
  for (const [key, width] of [['block', 690], ['inline', 705]]) await box(editorPhoto(author, key), width, true)
  await author.setViewportSize({ width: 1440, height: 900 })

  await edit(author, 'block', '')
  await edit(author, 'inline', '', 'Tab')
  await widthInDb(sizes(null, null))
  for (const key of ['block', 'inline']) await waitWidth(editorPhoto(peer, key), null)
  const history = author.getByRole('region', { name: '章节历史' })
  await author.getByRole('button', { name: '章节历史' }).click()
  await history.getByRole('button', { name: `比较 #${revision}`, exact: true }).click()
  author.once('dialog', dialog => dialog.accept())
  await history.getByRole('button', { name: /恢复/ }).click()
  const restored = await widthInDb(sizes(690, 705))
  assert.equal(restored.generation, stored.generation + 1)
  await peer.getByRole('button', { name: '打开当前版本' }).click()
  await saved(peer)
  await waitWidth(editorPhoto(peer, 'block'), 690)
  await waitWidth(editorPhoto(peer, 'inline'), 705)
  await author.context().close()
  author = await reader('fresh-profile')
  await waitWidth(editorPhoto(author, 'block'), 690)
  await waitWidth(editorPhoto(author, 'inline'), 705)

  const draft = await author.context().newPage()
  assert.equal((await draft.goto(draftURL)).status(), 200)
  const { capture } = await import('../../src/collab/publish/snapshot.ts')
  const { prepare } = await import('../../src/collab/publish/prepare.ts')
  const { prepareSnapshot } = await import('../../src/site/build/snapshot-input.mjs')
  const dir = join(sandbox, 'frozen'), inputDir = join(dir, 'input')
  await mkdir(inputDir, { recursive: true })
  const db = await pool.getConnection()
  try { await prepare(db, inputDir, (await capture(db, true)).manifest) } finally { db.release() }
  await prepareSnapshot({ dir, input: inputDir, outDir: join(dir, 'out') })
  const markdown = await readFile(join(inputDir, `${chapter}.md`), 'utf8')
  assert.deepEqual(dimensions(toEditorDocument(markdown)), sizes(690, 705))
  const published = await author.context().newPage()
  await published.setContent(`<style>${await readFile('src/core/content/collab-chapter.css', 'utf8')}</style><div class="chapter-page"><main class="chapter-sheet"><article class="chapter-prose" data-site-content>${await readFile(join(inputDir, `${chapter}.html`), 'utf8')}</article></main></div>`)
  for (const page of [draft, published]) {
    for (const [key, width] of [['block', 690], ['inline', 705]]) await box(page.locator(`img[alt="${picture[key]}"]`), width)
    await page.setViewportSize({ width: 390, height: 844 })
    for (const [key, width] of [['block', 690], ['inline', 705]]) await box(page.locator(`img[alt="${picture[key]}"]`), width, true)
  }
})
