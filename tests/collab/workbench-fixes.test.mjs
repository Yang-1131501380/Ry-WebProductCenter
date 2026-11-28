import assert from 'node:assert/strict'
import test from 'node:test'
import { randomUUID } from 'node:crypto'
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { load } from 'cheerio'
import { exportChapterMarkdown } from '../../src/collab/export-markdown.ts'
import { renderChapterPage } from '../../src/collab/chapter-render.ts'
import { spreadsheetLink } from '../../src/collab/spreadsheet-link.ts'
import { publicObjectUrl, routeSegments } from '../../src/core/content/collab-paths.mjs'

const spreadsheet = publicObjectUrl('https://img.ruiyanrobot.com', 'ProductsCenter/zh-CN/products/grippers/ry-j1-0102-110/documents/嵌入式功能模块通信协议-二指夹爪110.xlsx')

test('正文标题去重判断保留锚点，草稿中的 Excel 链接在新标签页预览', async () => {
  const source = `# 产品说明 {#intro}\n\n## 正文小节\n\n[110mm 二指夹爪通信协议](${spreadsheet})`
  const page = await renderChapterPage(source, 'chapter', 'zh-CN', '产品说明', true)
  assert.equal(page.hasOwnTitle, true)
  assert.equal(page.headings[0].anchor, 'intro')
  const different = await renderChapterPage(source, 'chapter', 'zh-CN', '另一标题')
  assert.equal(different.hasOwnTitle, false)
  const $ = load(page.html)
  assert.equal($('a').attr('href'), spreadsheetLink(spreadsheet))
  assert.equal($('a').attr('target'), '_blank')
})

const paragraph = text => ({ type: 'paragraph', content: [{ type: 'text', text }] })
const cell = (type, text, colwidth, colspan = 1) => ({ type, attrs: { colwidth, colspan, rowspan: 1 }, content: [paragraph(text)] })
test('普通及合并表格保留对齐与列宽，图片保留右对齐', async () => {
  const body = { type: 'doc', content: [
    { type: 'table', attrs: { align: 'center' }, content: [
      { type: 'tableRow', content: [cell('tableHeader', '甲', [120]), cell('tableHeader', '乙', [180])] },
      { type: 'tableRow', content: [cell('tableCell', 'A', [120]), cell('tableCell', 'B', [180])] },
    ] },
    { type: 'table', attrs: { align: 'right' }, content: [
      { type: 'tableRow', content: [cell('tableHeader', '合并', [140, 195], 2)] },
      { type: 'tableRow', content: [cell('tableCell', 'C', [140]), cell('tableCell', 'D', [195])] },
    ] },
    { type: 'paragraph', content: [{ type: 'image', attrs: { src: 'https://example.invalid/photo.png', alt: 'photo', align: 'right', width: 420 } }] },
  ] }
  const { html } = await renderChapterPage(exportChapterMarkdown(body), 'chapter', 'zh-CN')
  const $ = load(html)
  assert.equal($('.markdown-table[data-align="center"] col').length, 2)
  assert.match($('table').eq(0).find('col').eq(1).attr('style'), /180px/)
  assert.equal($('table[data-align="right"] th').attr('colspan'), '2')
  assert.match($('table[data-align="right"] col').eq(1).attr('style'), /195px/)
  assert.equal($('img').attr('data-align'), 'right')
  assert.equal($('img').attr('width'), '420')
  assert.match($('img').attr('style'), /--manual-image-width:420px/)
})

test('110mm 二指夹爪协议原件生成真实工作表，未登记链接不接受', async () => {
  process.env.COLLAB_MARIADB_URL ||= 'mysql://unused@127.0.0.1:1/unused'
  const { spreadsheetPreview } = await import('../../src/collab/server/spreadsheet-preview.ts')
  const legacy = JSON.parse(await readFile('content/publishing/resource-delivery.json', 'utf8'))
  const registration = legacy.resources.find(row => row.key && publicObjectUrl(legacy.origin, row.key) === spreadsheet)
  assert.ok(registration, '110mm 工作表应在规范资源清单内')
  const lookup = async href => href === spreadsheet ? {
    name: registration.originalName, download: href, load: async () => {
      const data = await readFile(registration.source)
      return data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength)
    },
  } : null
  const html = await spreadsheetPreview(spreadsheet, lookup)
  const $ = load(html)
  assert.ok($('table td').length > 0, $('body').text())
  assert.equal($('a[download]').attr('href'), spreadsheet)
  assert.equal(await spreadsheetPreview('https://example.invalid/unregistered.xlsx', lookup), null)
})

test('隔离快照通过生产校验，保留 Modbus 路由、目录、上下页与锚点', { timeout: 120_000 }, async t => {
  const root = await mkdtemp(join(tmpdir(), 'ry-workbench-navigation-'))
  t.after(() => rm(root, { recursive: true, force: true }))
  const version = join(root, 'versions', randomUUID()), input = join(version, 'input')
  const parent = { id: randomUUID(), title: '通信协议', depth: 0, route: '/docs/zh-CN/products/hands/common/documents/' }
  const modbus = { id: 'cd0a7337-f0c6-8b77-81a2-7aad4c77c1f9', title: 'Modbus RTU 说明', depth: 1, route: `${parent.route}modbus-rtu/` }
  await mkdir(input, { recursive: true })
  await Promise.all([
    writeFile(join(root, '.collab-publisher'), 'collab-v1\n'),
    writeFile(join(input, 'mount.json'), JSON.stringify({ origin: 'https://editor.tooma666.xyz' })),
    writeFile(join(input, 'index.json'), JSON.stringify([{ title: '灵巧手资料', language: 'zh-CN', chapters: [parent, modbus] }])),
    writeFile(join(input, 'contracts.json'), JSON.stringify([parent, modbus].map(({ id, route }) => ({ id, route, refs: [], tables: [] })))),
    writeFile(join(input, `${parent.id}.md`), `[Modbus](${modbus.route}#frame)`),
    writeFile(join(input, `${modbus.id}.md`), '# Modbus RTU 说明\n\n## 数据帧 {#frame}\n\n正文'),
  ])
  await promisify(execFile)(process.execPath, ['scripts/runtime/site/build-docs.mjs', '--snapshot', version], { timeout: 100_000, windowsHide: true })
  const $ = load(await readFile(join(version, 'public-output', ...routeSegments(modbus.route), 'index.html'), 'utf8'))
  assert.equal($('h1').length, 1)
  assert.equal($('.published-tree a[aria-current="page"]').attr('href'), modbus.route)
  assert.equal($('.chapter-neighbors a').attr('href'), parent.route)
  assert.equal($('.published-outline a[href="#frame"]').text(), '数据帧')
})
