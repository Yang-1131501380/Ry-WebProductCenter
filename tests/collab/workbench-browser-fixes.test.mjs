import assert from 'node:assert/strict'
import test from 'node:test'
import { createServer } from 'node:http'
import { once } from 'node:events'
import { access, readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { Hocuspocus } from '@hocuspocus/server'
import { prosemirrorJSONToYDoc } from '@tiptap/y-tiptap'
import { WebSocketServer } from 'ws'
import { chromium } from 'playwright-core'
import * as Y from 'yjs'
import { editorSchema } from '../../src/collab/editor-schema.ts'

const start = '2419f525-f2a7-8682-8527-cfe3dd48a9ae'
const target = 'cd0a7337-f0c6-8b77-81a2-7aad4c77c1f9'
const manual = 'hands'
const documentRoute = '/docs/zh-CN/products/hands/common/documents/modbus-rtu/'
const workbook = 'https://img.ruiyanrobot.com/ProductCenter/ry-j1-0102-110/zh-CN/documents/sheet.xlsx'
const media = '9977f222-504c-48a9-acf1-3181c221a053'
const p = content => ({ type: 'paragraph', content: typeof content === 'string' ? [{ type: 'text', text: content }] : content })
const h = (text, level, anchor) => ({ type: 'heading', attrs: { level, anchor }, content: [{ type: 'text', text }] })
const link = (text, href, chapterTarget) => ({ type: 'text', text, marks: [{ type: 'link', attrs: { href, chapterTarget } }] })
const cell = (type, text) => ({ type, content: [p(text)] })

const chrome = process.env.ACCEPTANCE_CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe'
test('Chromium 工作台：改链接、表格拖列宽、目录导航与工作表新标签', { timeout: 35_000 }, async t => {
  try { await access(chrome); await access('dist-collab/index.html') } catch { t.skip('需要 Chrome 与协同工作台产物'); return }
  const saved = new Map()
  const schema = editorSchema()
  const engine = new Hocuspocus({
    async onLoadDocument({ documentName, document }) {
      const content = documentName.startsWith(start) ? [
        h('通信协议', 1, 'protocol'), p([link('Modbus 说明', documentRoute + '#frame', target + '#frame')]),
        p([link('110mm 二指夹爪通信协议', workbook)]),
        { type: 'table', content: [
          { type: 'tableRow', content: [cell('tableHeader', '命令'), cell('tableHeader', '说明')] },
          { type: 'tableRow', content: [cell('tableCell', '0x03'), cell('tableCell', '数据帧')] },
        ] },
        p([{ type: 'inlineResource', attrs: { resourceId: media, width: 40, height: 40, alt: '示意图' } }]),
      ] : [h('Modbus RTU 说明', 1, 'modbus'), h('数据帧', 2, 'frame')]
      const local = prosemirrorJSONToYDoc(schema, { type: 'doc', content }, 'body')
      Y.applyUpdate(document, saved.get(documentName) || Y.encodeStateAsUpdate(local))
      local.destroy()
    },
    async onStateless({ document, connection }) {
      connection.sendStateless(JSON.stringify({ type: 'committed', snapshot: Buffer.from(Y.encodeSnapshot(Y.snapshot(document))).toString('base64') }))
    },
    async onChange({ documentName, document }) {
      saved.set(documentName, Y.encodeStateAsUpdate(document))
      document.broadcastStateless(JSON.stringify({ type: 'committed', snapshot: Buffer.from(Y.encodeSnapshot(Y.snapshot(document))).toString('base64') }))
    },
  })
  const ws = new WebSocketServer({ noServer: true })
  const server = createServer(async (req, res) => {
    const { pathname } = new URL(req.url, 'http://localhost')
    const json = value => res.writeHead(200, { 'Content-Type': 'application/json' }).end(JSON.stringify(value))
    if (pathname === '/api/auth/me') return json({ openId: 'test', name: '验收用户' })
    if (pathname === '/api/chapters') return json({ manuals: [
      { manual_id: manual, title: '灵巧手手册', language: 'zh-CN', product_line: '灵巧手', counterpart_id: 'hands-en' },
      { manual_id: 'grippers', title: '夹爪手册', language: 'zh-CN', product_line: '夹爪' },
      { manual_id: 'hands-en', title: 'Hands manual', language: 'en', product_line: '灵巧手', counterpart_id: manual },
    ], chapters: [
      { chapter_id: start, parent_id: null, title: '通信协议', route: '/docs/hands/', manual_id: manual, position: 0, generation: 1 },
      { chapter_id: target, parent_id: start, title: 'Modbus RTU 说明', route: documentRoute, manual_id: manual, position: 0, generation: 1 },
    ] })
    if (pathname === '/api/spreadsheet-preview') return res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }).end('<h1>工作表预览</h1>')
    if (pathname === `/api/resources/${media}`) return res.writeHead(200, { 'Content-Type': 'image/svg+xml' }).end('<svg xmlns="http://www.w3.org/2000/svg" width="40" height="40"/>')
    const file = pathname === '/' ? 'index.html' : /^\/assets\/[\w-]+\.(?:js|css|woff2)$/.test(pathname) ? pathname.slice(1) : ''
    if (!file) return res.writeHead(404).end()
    const mime = file.endsWith('.css') ? 'text/css' : file.endsWith('.js') ? 'text/javascript' : file.endsWith('.woff2') ? 'font/woff2' : 'text/html'
    res.writeHead(200, { 'Content-Type': mime }).end(await readFile(join('dist-collab', file)))
  }).listen(0, '127.0.0.1')
  server.on('upgrade', (req, socket, head) => ws.handleUpgrade(req, socket, head, peer => {
    const client = engine.handleConnection(peer, new Request(`http://127.0.0.1:${server.address().port}/sync`))
    peer.on('message', data => client.handleMessage(data))
    peer.on('close', () => client.handleClose())
    peer.on('pong', () => client.touch())
  }))
  const browser = await chromium.launch({ executablePath: chrome })
  t.after(async () => {
    await browser.close()
    for (const client of ws.clients) client.terminate()
    ws.close()
    await new Promise(resolve => server.close(resolve))
  })
  if (!server.listening) await once(server, 'listening')
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } })
  page.setDefaultTimeout(6500)
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  page.on('dialog', dialog => dialog.accept())
  await page.goto(`http://127.0.0.1:${server.address().port}/#${start}`)
  await page.locator('.tiptap h1').waitFor()
  assert.equal(await page.locator('.chapter-sheet h1').count(), 1)
  assert.equal(await page.locator('.tiptap').getAttribute('spellcheck'), 'false')
  const products=page.getByRole('navigation',{name:'产品类型'})
  assert.deepEqual(await products.locator('summary').allTextContents(), ['灵巧手','夹爪','伺服器','生态产品'])
  assert.equal(await products.getByText('Hands manual').count(),0)
  await products.getByText('灵巧手',{exact:true}).click();await products.getByRole('button',{name:'灵巧手手册'}).click()
  const modbus = page.locator('.tiptap a').filter({ hasText: 'Modbus 说明' })
  await modbus.click()
  await page.getByLabel('链接文字').fill('打开 Modbus')
  await page.getByRole('button', { name: '保存链接' }).click()
  const renamed = page.locator('.tiptap').getByRole('link', { name: '打开 Modbus' })
  assert.equal(await renamed.getAttribute('data-chapter-target'), target + '#frame')
  await renamed.click()
  await page.getByRole('button',{name:'打开链接'}).click()
  await page.locator(`.tiptap h2[id=frame]`).waitFor()
  assert.ok(page.url().endsWith(`#${target}#frame`))
  assert.equal(await page.getByRole('button', { name: '上一页 · 通信协议' }).count(), 0)
  await page.getByRole('navigation', { name: '章节目录' }).getByRole('button', { name: '通信协议', exact: true }).click()
  await page.locator('.tiptap table').waitFor()
  await renamed.click({ modifiers: ['Alt'] })
  await page.getByRole('button', { name: '插入或编辑链接' }).click()
  await page.getByLabel('链接地址').fill('https://example.invalid/reference')
  await page.getByRole('button', { name: '保存链接' }).click()
  assert.equal(await renamed.getAttribute('href'), 'https://example.invalid/reference')
  assert.equal(await renamed.getAttribute('data-chapter-target'), null)
  await renamed.click({ modifiers: ['Alt'] })
  await page.getByRole('button', { name: '插入或编辑链接' }).click()
  await page.getByRole('button', { name: '取消链接' }).click()
  assert.equal(await renamed.count(), 0)
  assert.equal(await page.locator('.tiptap').getByText('打开 Modbus', { exact: true }).count(), 1)
  const popup = page.waitForEvent('popup')
  await page.locator('.tiptap').getByRole('link', { name: '110mm 二指夹爪通信协议' }).click()
  await page.getByRole('button',{name:'打开链接'}).click()
  const sheet = await popup
  await sheet.waitForLoadState(); assert.match(sheet.url(), /\/api\/spreadsheet-preview\?/)
  sheet.setDefaultTimeout(3500)
  await sheet.getByRole('heading', { name: '工作表预览' }).waitFor()
  await sheet.close()

  await page.locator('.tiptap th').first().click()
  await page.getByRole('button', { name: '表格居中' }).click()
  assert.equal(await page.locator('.tiptap table').getAttribute('data-align'), 'center')
  const box = await page.locator('.tiptap th').first().boundingBox()
  await page.mouse.move(box.x + box.width - 1, box.y + box.height / 2)
  await page.locator('.column-resize-handle').first().waitFor()
  await page.mouse.down(); await page.mouse.move(box.x + box.width + 45, box.y + box.height / 2, { steps: 5 }); await page.mouse.up()
  assert.ok(Number(await page.locator('.tiptap th').first().getAttribute('colwidth')) > box.width)
  await page.getByRole('img', { name: '示意图' }).click()
  await page.getByRole('button', { name: '图片右对齐' }).click()
  assert.equal(await page.getByRole('img', { name: '示意图' }).getAttribute('data-align'), 'right')
  await page.locator('.tiptap th').first().click()
  await page.getByRole('spinbutton',{name:'列宽'}).fill('164'); await page.getByRole('button',{name:'应用列宽'}).click()
  assert.equal(await page.locator('.tiptap td').first().getAttribute('colwidth'),'164')
  const nameSection = async (action, title) => {
    await page.getByRole('button',{name: action, exact:true}).click()
    await page.getByLabel('小节标题').fill(title)
    await page.getByRole('button',{name:'确定',exact:true}).click()
  }
  await page.getByRole('button',{name:'编辑小节'}).click()
  await nameSection('新增小节','甲节')
  await page.locator('.tiptap p').last().click();await page.keyboard.insertText('随甲移动的正文')
  await nameSection('新增小节','乙节');await page.getByRole('button',{name:'上移 乙节'}).click()
  assert.deepEqual(await page.locator('.chapter-outline li button').allTextContents(), ['乙节','甲节'])
  await page.getByRole('navigation', { name: '本页目录' }).getByRole('button',{name:'甲节',exact:true}).click()
  await nameSection('改名 甲节','新甲节')
  await page.locator('output[data-saved=true]').waitFor()
  await page.reload();await page.locator('.tiptap h2').filter({hasText:'新甲节'}).waitFor()
  assert.deepEqual(await page.locator('.tiptap h2').allTextContents(), ['乙节','新甲节'])
  assert.equal(await page.locator('.tiptap h2 + p').last().textContent(),'随甲移动的正文')
  assert.equal(await page.locator('.tiptap th').first().getAttribute('colwidth'),'164')
  assert.equal(await page.locator('.product-bar img').evaluate(img=>img.naturalWidth>0),true)
  assert.deepEqual(errors, [])
})

