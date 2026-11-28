import { planImport } from '../../src/collab/import/plan.ts'
import { contentRoot } from '../../src/core/filesystem/paths.mjs'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { createHash, randomUUID, X509Certificate } from 'node:crypto'
import { mkdir, readFile } from 'node:fs/promises'
import { request } from 'node:http'
import { createServer } from 'node:https'
import { connect } from 'node:net'
import { join } from 'node:path'
import test from 'node:test'
import { chromium } from 'playwright-core'
import { prosemirrorJSONToYDoc } from '@tiptap/y-tiptap'
import { editorSchema } from '../../src/collab/editor-schema.ts'
import * as Y from 'yjs'
import { adapter, callback, closeHttp, day, ephemeralPort, fake, fixture, host, identity, listening, waitFor } from './fixture.mjs'

// Test-only TLS termination; HTTP and WebSocket still reach the real app factories.
async function gateway(cleanup, sandbox, port, apiPort, syncPort, authorize) {
  const key = join(sandbox, 'tls-key.pem'), cert = join(sandbox, 'tls-cert.pem')
  execFileSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-days', '1', '-subj', '/CN=127.0.0.1', '-keyout', key, '-out', cert], { windowsHide: true, stdio: 'ignore' })
  const certificate = await readFile(cert)
  const spki = createHash('sha256').update(new X509Certificate(certificate).publicKey.export({ type: 'spki', format: 'der' })).digest('base64')
  const server = createServer({ key: await readFile(key), cert: certificate }, (req, res) => {
    if (req.headers.host === 'accounts.feishu.cn') return authorize(req, res)
    const upstream = request({ hostname: host, port: req.url.startsWith('/batches/') ? syncPort : apiPort, method: req.method, path: req.url, headers: req.headers }, response => {
      res.writeHead(response.statusCode, response.headers)
      response.pipe(res)
    })
    upstream.on('error', () => { res.writeHead(502).end() })
    req.pipe(upstream)
  })
  const sockets = new Set(), attempts = []
  server.on('upgrade', (req, socket, head) => {
    attempts.push(req.url)
    const upstream = connect(syncPort, host, () => {
      upstream.write(`${req.method} ${req.url} HTTP/1.1\r\n${Object.entries(req.headers).map(([key, value]) => `${key}: ${value}`).join('\r\n')}\r\n\r\n`)
      upstream.write(head)
      socket.pipe(upstream).pipe(socket)
    })
    for (const [a, b] of [[socket, upstream], [upstream, socket]]) {
      sockets.add(a)
      a.once('close', () => { sockets.delete(a); b.destroy() })
      a.on('error', () => b.destroy())
    }
  })
  cleanup(async () => { for (const socket of sockets) socket.destroy(); await closeHttp(server) })
  server.listen(port, host)
  await listening(server)
  return { attempts, spki }
}

test('collab 5.2: Chromium reading, editing and online-only same-origin WSS', { timeout: 90_000 }, async t => {
  const port = await ephemeralPort(), origin = `https://${host}:${port}`
  const { pool, ensureSchema, sandbox, createCollabServer, cleanup } = await fixture(t, origin)
  await ensureSchema()
  const report = await planImport()
  const {importReport} = await import('../../src/collab/import/apply.ts')
  const sample = report.manuals.map(m => ({ ...m, chapters: m.chapters.filter(c => c.slug === (m.chapters.length === 1 ? 'index' : 'specifications')) }))
  // Demo manuals share several source assets; give each fixture manual its own resource registrations.
  const assets = new Map(report.resources.map(asset => [asset.key, asset]))
  const resources = []
  for (const manual of sample) {
    const registrations = new Map()
    for (const chapter of manual.chapters) {
      for (const ref of chapter.references.filter(ref => ref.status === 'resource')) {
        let asset = registrations.get(ref.key)
        if (!asset) {
          asset = { ...assets.get(ref.key), key: `${manual.id}/${ref.key}`, id: randomUUID() }
          registrations.set(ref.key, asset)
          resources.push(asset)
        }
        const oldId = ref.resourceId
        ref.key = asset.key
        ref.resourceId = asset.id
        chapter.body = JSON.parse(JSON.stringify(chapter.body, (key, value) => key === 'resourceId' && value === oldId ? asset.id : value))
      }
    }
  }
  assert.equal((await importReport(pool, { ...report, resources, manuals: sample })).chapters, 4)
  let clock = Date.now()
  const now = () => new Date(clock)
  const api = createCollabServer({ port: 0, now, adapter })
  let logins = 0
  cleanup(async () => { await closeHttp(api) })
  const { attempts, spki } = await gateway(cleanup, sandbox, port, await listening(api), await listening(api), (req, res) => {
    const authorize = new URL(req.url, 'https://accounts.feishu.cn')
    if (authorize.pathname !== '/open-apis/authen/v1/authorize' || authorize.searchParams.get('redirect_uri') !== origin + callback)
      return res.writeHead(400).end()
    logins++
    const target = new URL(callback, origin)
    target.searchParams.set('state', authorize.searchParams.get('state'))
    target.searchParams.set('code', fake.code)
    res.writeHead(302, { location: target.href }).end()
  })
  // Chromium maps the provider hostname to the local fixture, even across HTTP redirects.
  const browser = await chromium.launch({
    ...(process.env.ACCEPTANCE_CHROME ? { executablePath: process.env.ACCEPTANCE_CHROME } : { channel: 'chrome' }),
    args: ['--no-proxy-server', `--ignore-certificate-errors-spki-list=${spki}`, `--host-resolver-rules=MAP accounts.feishu.cn ${host}:${port}, MAP * ~NOTFOUND, EXCLUDE ${host}`],
  })
  cleanup(() => browser.close())
  const context = await browser.newContext({ ignoreHTTPSErrors: true })
  context.setDefaultTimeout(8000)
  const assetById = new Map(resources.map(e=>[e.id,e]))
  await context.route('**/api/resources/*',async route=>{
    const asset = assetById.get(new URL(route.request().url()).pathname.split('/').at(-1))
    if (!asset) return route.continue()
    await route.fulfill({path:join(contentRoot,asset.source),contentType:asset.contentType})
  })
  const observe = page => {
    const sockets = []
    page.on('websocket', socket => sockets.push(socket.url()))
    return sockets
  }
  const initial = await context.newPage()
  const initialSockets = observe(initial)
  const timeline = []
  initial.on('response', res => timeline.push(`${new URL(res.url()).pathname}: ${res.status()}`))
  initial.on('pageerror', error => timeline.push(error.message === 'React is not defined' ? 'React is not defined' : error.name))
  await initial.goto(origin + '/')
  await initial.getByText(identity.name, { exact: true }).waitFor({ timeout: 8000 }).catch(() => assert.fail('initial login did not render identity; ' + timeline.join(', ')))
  assert.equal(logins, 1, 'new profile must start OAuth without a click')
  const expectedWs = origin.replace(/^https:/, 'wss:') + '/sync'
  const phaseEditor = page => page.locator('.tiptap[contenteditable=true]').first()
  const saved = page => page.locator('output[aria-label="正文保存状态"][data-saved=true]')
  const readOnly = page => page.locator('.tiptap[contenteditable=false]').first()
  const edit = page => page.getByRole('button', { name: '编辑', exact: true }).click()
  await readOnly(initial).waitFor()
  assert.equal(await initial.getByLabel('正文保存状态').count(), 0)
  assert.equal(await initial.getByRole('button', { name: '编辑目录' }).count(), 0)
  assert.equal(await initial.getByRole('button', { name: '资源替换' }).count(), 0)
  assert.equal(await initial.getByRole('button', { name: '切换格式工具栏' }).isVisible(), false)
  await initial.getByRole('button', { name: '历史记录', exact: true }).click()
  await initial.getByRole('region', { name: '章节历史' }).waitFor()
  await initial.getByRole('button', { name: /返回文档/ }).click()
  await edit(initial)
  await phaseEditor(initial).waitFor()
  async function chooseManual(manual) {
    const option=initial.locator(`.product-bar button[data-manual="${manual.id}"]`)
    if(!await option.count()) await initial.getByRole('button',{name:manual.locale==='en'?'EN':'中文',exact:true}).click()
    await option.locator('xpath=ancestor::details/summary').click();await option.click()
  }
  for (const manual of sample) {
    const chapter=manual.chapters[0]
    await chooseManual(manual)
    assert.equal(await initial.getByLabel('当前手册').getAttribute('data-manual'), manual.id)
    await saved(initial).waitFor()
    const pictures=phaseEditor(initial).locator('img[src^="/api/resources/"]')
    await pictures.first().waitFor()
    await initial.waitForFunction(()=>[...document.querySelectorAll('.tiptap img[src^="/api/resources/"]')].every(img=>img.complete&&img.naturalWidth>0))
    const expected=chapter.references.filter(r=>r.status==='resource').map(r=>`/api/resources/${r.resourceId}`)
    assert.deepEqual(await pictures.evaluateAll(imgs=>imgs.map(img=>img.getAttribute('src'))),expected)
    if (chapter.slug==='index') assert.ok(await phaseEditor(initial).getByText('USB-CAN-X_Windows_Driver.zip',{exact:false}).count())
  }
  const chinese = sample.find(m => m.sourceId === 'ry-e1')
  const english = sample.find(m => m.sourceId === 'ry-e1-en')
  assert.ok(chinese && english)
  await chooseManual(chinese)
  await saved(initial).waitFor()
  const hold = await pool.getConnection()
  try {
    await hold.beginTransaction()
    await hold.execute('SELECT body FROM collab_chapters WHERE chapter_id=? FOR UPDATE', [chinese.chapters[0].id])
    await phaseEditor(initial).press('Control+End')
    await initial.keyboard.insertText('切换保护验收')
    await initial.getByLabel('正文保存状态').filter({ hasText: /^同步中$/ }).waitFor()
    initial.once('dialog', dialog => {
      assert.match(dialog.message(), /正文尚未确认保存/)
      return dialog.dismiss()
    })
    await initial.getByRole('button', { name: 'EN', exact: true }).click()
    assert.equal(await initial.getByLabel('当前手册').getAttribute('data-manual'), chinese.id)
    await initial.getByRole('button', { name: '退出编辑', exact: true }).click()
    assert.equal(await initial.getByRole('button', { name: '正在保存…' }).isDisabled(), true)
  } finally { await hold.rollback(); hold.release() }
  await readOnly(initial).waitFor()
  await edit(initial)
  await saved(initial).waitFor()
  await initial.getByRole('button', { name: 'EN', exact: true }).click()
  await saved(initial).waitFor()
  assert.equal(await initial.getByLabel('当前手册').getAttribute('data-manual'), english.id)
  await initial.getByRole('button', { name: '中文', exact: true }).click()
  await saved(initial).waitFor()
  assert.equal(await initial.getByLabel('当前手册').getAttribute('data-manual'), chinese.id)

  const manage = async () => {
    const toggle = initial.getByRole('button', { name: '编辑目录', exact: true })
    if (await toggle.getAttribute('aria-expanded') === 'false') await toggle.click()
  }
  const closeManager = () => initial.getByRole('region', { name: '管理目录' }).getByRole('button', { name: '关闭' }).click()
  await manage()
  await initial.getByRole('button', { name: '新增顶层章节' }).click()
  await initial.getByLabel('章节名称').fill('临时章节（删除验收）')
  await initial.getByRole('button', { name: '确定', exact: true }).click()
  await initial.getByLabel('章节名称').waitFor({ state: 'detached' })
  await closeManager()
  const temporary = initial.getByRole('button', { name: /^临时章节/ })
  await temporary.click()
  await saved(initial).waitFor()
  await manage()
  initial.once('dialog', dialog => dialog.accept())
  await initial.getByRole('button', { name: '删除章节' }).click()
  await temporary.waitFor({ state: 'detached' })
  await saved(initial).waitFor()
  await chooseManual(chinese)
  await saved(initial).waitFor()
  await manage()
  await initial.getByRole('button', { name: '新增子章节' }).click()
  await initial.getByLabel('章节名称').fill('安装与接线')
  await initial.getByRole('button', { name: '确定', exact: true }).click()
  await initial.getByLabel('章节名称').waitFor({ state: 'detached' })
  await closeManager()
  const [[demo]] = await pool.execute('SELECT chapter_id FROM collab_chapters WHERE manual_id=? AND title=?', [chinese.id, '安装与接线'])
  assert.ok(demo)
  const assetId = 'f48763f7-9f47-490f-8820-9aac22db98cc'
  await pool.execute('INSERT INTO collab_resources(resource_id,object_key,filename,bytes,qetag,sha256,owner_manual_id) VALUES (?,?,?,?,?,?,?)', [assetId, 'collab/acceptance/original.pdf', '接线端子定义.pdf', 8, 'a'.repeat(28), 'b'.repeat(64), chinese.id])
  const nextAsset = 'b77e03da-c9a7-4166-84a9-5925b2607f99'
  await pool.execute('INSERT INTO collab_resources(resource_id,object_key,filename,bytes,qetag,sha256,owner_manual_id) VALUES (?,?,?,?,?,?,?)', [nextAsset, 'collab/acceptance/replacement.pdf', '接线端子定义-v2.pdf', 8, 'a'.repeat(28), 'b'.repeat(64), chinese.id])
  const heading = text => ({ type: 'heading', attrs: { level: 2 }, content: [{ type: 'text', text }] })
  const p = text => ({ type: 'paragraph', content: [{ type: 'text', text }] })
  const doc = prosemirrorJSONToYDoc(editorSchema(), { type: 'doc', content: [
    heading('准备工作'), p('本章说明控制器的接线与初次上电流程。接线前请断开电源。'),
    heading('连接电源与通信接口'), p('确认供电电压后，按接口定义连接电源线与通信线。'),
    { type: 'resourceBlock', attrs: { resourceId: assetId, blockId: '9248977a-10f5-47ff-abb1-b4c249d07eef', filename: '接线端子定义.pdf', kind: 'attachment' } },
    heading('上电检查'), p('检查指示灯与通信状态，确认控制器已进入待机状态。'),
    { type: 'manualNote', attrs: { title: '说明' }, content: [p('断电后进行维护。')] },
    { type: 'codeBlock', attrs: { language: 'sh' }, content: [{ type: 'text', text: 'echo ready' }] },
  ] }, 'body')
  await pool.execute('UPDATE collab_chapters SET body=? WHERE chapter_id=?', [Buffer.from(Y.encodeStateAsUpdate(doc)), demo.chapter_id]); doc.destroy()
  await initial.getByRole('button', { name: '安装与接线', exact: true }).click()
  await saved(initial).waitFor()
  await initial.getByRole('button', { name: /发布/ }).first().waitFor()
  await manage()
  await initial.getByRole('button', { name: '重命名' }).click()
  await initial.getByLabel('章节名称').fill('安装与接线（改名验收）')
  await initial.getByRole('button', { name: '确定', exact: true }).click()
  await initial.getByLabel('章节名称').waitFor({ state: 'detached' })
  await initial.getByText('当前章节：安装与接线（改名验收）').waitFor()
  await initial.getByRole('combobox', { name: '移至' }).selectOption('')
  await waitFor(async () => (await pool.execute('SELECT parent_id FROM collab_chapters WHERE chapter_id=?', [demo.chapter_id]))[0][0]?.parent_id === null, 'chapter was not moved to root')
  await initial.getByRole('combobox', { name: '移至' }).selectOption(chinese.chapters[0].id)
  await waitFor(async () => (await pool.execute('SELECT parent_id FROM collab_chapters WHERE chapter_id=?', [demo.chapter_id]))[0][0]?.parent_id === chinese.chapters[0].id, 'chapter was not moved back')
  await initial.getByRole('button', { name: '重命名' }).click()
  await initial.getByLabel('章节名称').fill('安装与接线')
  await initial.getByRole('button', { name: '确定', exact: true }).click()
  await initial.getByLabel('章节名称').waitFor({ state: 'detached' })
  await initial.getByText('当前章节：安装与接线', { exact: true }).waitFor()
  await closeManager()
  await saved(initial).waitFor()
  const demoEditor = phaseEditor(initial)
  const file = demoEditor.locator('figure[data-collab-resource]')
  await file.click({ position: { x: 2, y: 4 } })
  await initial.getByRole('button', { name: '替换', exact: true }).click()
  const replacement = initial.getByRole('region', { name: '替换资源' })
  const single = replacement.getByRole('radio', { name: '仅这一处' })
  await single.waitFor()
  assert.equal(await single.isChecked(), true)
  // Mock cloud upload; the real WSS command replaces and commits the reference.
  await context.route('**/api/resources/upload-token', route => route.fulfill({ json: { endpoint: '/mock-upload', key: 'object', token: 'fixture', ticket: 'fixture' } }))
  await context.route('**/mock-upload', route => route.fulfill({ status: 200 }))
  await context.route('**/api/resources', route => route.fulfill({ json: { resourceId: nextAsset, filename: '接线端子定义-v2.pdf' } }))
  if (process.env.ACCEPTANCE_SCREENSHOTS) await replacement.screenshot({ path: join(process.env.ACCEPTANCE_SCREENSHOTS, 'resource-replace.png') })
  await replacement.getByLabel('选择新文件').setInputFiles({ name: '接线端子定义-v2.pdf', mimeType: 'application/pdf', buffer: Buffer.from('fixture') })
  await replacement.getByRole('button', { name: '确认替换' }).click()
  await demoEditor.getByText('接线端子定义-v2.pdf', { exact: true }).waitFor()
  await saved(initial).waitFor()

  await demoEditor.locator('p').first().click()
  await initial.getByRole('button', { name: '本页大纲', exact: true }).click()
  const screenshots = process.env.ACCEPTANCE_SCREENSHOTS
  if (screenshots) await mkdir(screenshots, { recursive: true })
  for (const width of [1024, 1280, 1440]) {
    await initial.setViewportSize({ width, height: 900 })
    const outline = initial.getByRole('navigation', { name: '本页目录', exact: true })
    await initial.getByRole('button', { name: '收起右栏' }).click()
    await outline.waitFor({ state: 'hidden' })
    await initial.getByRole('button', { name: '展开右栏' }).click()
    await outline.waitFor()
    assert.ok(await initial.evaluate(() => document.querySelector('.workbench-scroll').scrollWidth <= document.querySelector('.workbench-scroll').clientWidth))
    if (screenshots) await initial.screenshot({ path: join(screenshots, `workbench-${width}.png`) })
  }
  await initial.getByRole('button', { name: '切换格式工具栏' }).click()
  assert.equal(await initial.getByRole('button', { name: '插入表格' }).isVisible(), false)
  await initial.getByRole('button', { name: '切换格式工具栏' }).click()
  await demoEditor.press('Control+End')
  await initial.getByRole('button', { name: '插入表格' }).click()
  const table = demoEditor.locator('table')
  await table.first().waitFor()
  await table.locator('th').first().click()
  assert.equal(await initial.getByRole('button', { name: '高亮' }).isDisabled(), true)
  assert.equal(await initial.getByRole('button', { name: '提示框' }).isDisabled(), true)
  const tableTools = initial.getByRole('group', { name: '表格操作' })
  await tableTools.getByRole('button', { name: '下方插行' }).click()
  assert.equal(await table.locator('tr').count(), 4)
  await table.locator('th').first().click()
  await table.locator('th').nth(1).click({ modifiers: ['Shift'] })
  await tableTools.getByRole('button', { name: '合并单元格' }).click()
  await table.locator('th[colspan="2"]').waitFor()
  await table.locator('th[colspan="2"]').click()
  await tableTools.getByRole('button', { name: '拆分单元格' }).click()
  assert.equal(await table.locator('th[colspan="2"]').count(), 0)
  await table.locator('th').first().click()
  await table.locator('th').nth(1).click({ modifiers: ['Shift'] })
  await tableTools.getByRole('button', { name: '合并单元格' }).click()
  await table.locator('td').first().click()
  const ime = await context.newCDPSession(initial)
  await ime.send('Input.imeSetComposition', { text: '浏览器保存验收', selectionStart: 7, selectionEnd: 7 })
  await ime.send('Input.insertText', { text: '浏览器保存验收' })
  await ime.detach()
  await demoEditor.getByText('浏览器保存验收', { exact: true }).waitFor()
  await saved(initial).waitFor()
  const previewPath = `/api/chapters/${demo.chapter_id}/preview`
  const anonymous = await browser.newContext({ ignoreHTTPSErrors: true })
  assert.equal((await anonymous.request.get(origin + previewPath)).status(), 401)
  await anonymous.close()
  const httpPreview = await context.request.get(origin + previewPath)
  assert.equal(httpPreview.status(), 200, await httpPreview.text())
  const preview = await context.newPage()
  await preview.goto(origin + previewPath)
  await preview.getByText('草稿预览 · 尚未发布', { exact: true }).waitFor()
  await preview.getByText('浏览器保存验收', { exact: true }).waitFor()
  assert.equal(await preview.getByRole('link', { name: '返回编辑' }).getAttribute('href'), '/#' + demo.chapter_id)
  await preview.getByRole('link', { name: '接线端子定义-v2.pdf' }).waitFor()
  assert.equal(await preview.locator('.chapter-prose table tr').count(), 4)
  assert.equal(await preview.locator('.chapter-prose table th[colspan="2"]').count(), 1)
  if (screenshots) await preview.screenshot({ path: join(screenshots, 'chapter-preview.png') })
  const persisted = await context.request.get(origin + previewPath)
  assert.match(persisted.headers()['cache-control'], /no-store/)
  assert.equal((await context.request.get(origin + '/api/chapters/aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa/preview')).status(), 404)
  await preview.close()

  assert.ok(initialSockets.length && initialSockets.every(url => url === expectedWs), 'browser must use same-origin WSS /sync')
  await context.setOffline(true)
  await initial.getByText('连接已断开，重连后可继续编辑', { exact: true }).waitFor()
  const locked = readOnly(initial)
  await locked.getByText('浏览器保存验收', { exact: true }).waitFor()
  const marker = 'offline-edit-must-not-appear'
  await locked.click()
  await initial.keyboard.insertText(marker)
  assert.ok(!(await locked.innerText()).includes(marker))
  const before = attempts.length
  const cold = await context.newPage()
  await assert.rejects(cold.goto(origin + '/#' + demo.chapter_id))
  assert.equal(await cold.locator('.tiptap').count(), 0)
  assert.equal(attempts.length, before)
  await cold.close()

  await context.setOffline(false)
  await saved(initial).waitFor()
  await phaseEditor(initial).getByText('浏览器保存验收', { exact: true }).waitFor()
  assert.ok(attempts.length > before, 'the workbench must reconnect after going online')
  assert.ok(!(await phaseEditor(initial).innerText()).includes(marker))

  await context.setOffline(true)
  await readOnly(initial).waitFor()
  const restored = prosemirrorJSONToYDoc(editorSchema(), { type: 'doc', content: [
    p('已还原的服务端正文'),
    { type: 'paragraph', content: [{ type: 'text', text: '返回技术规格', marks: [{ type: 'link', attrs: { href: '#' + chinese.chapters[0].id } }] }] },
  ] }, 'body')
  try {
    await pool.execute('UPDATE collab_chapters SET body=?, generation=generation+1 WHERE chapter_id=?', [Buffer.from(Y.encodeStateAsUpdate(restored)), demo.chapter_id])
  } finally { restored.destroy() }
  await context.setOffline(false)
  await initial.getByText('章节已被还原，点击切换到最新版本', { exact: true }).waitFor()
  await initial.getByRole('button', { name: '切换到最新版本', exact: true }).click()
  await phaseEditor(initial).getByText('已还原的服务端正文', { exact: true }).waitFor()
  await saved(initial).waitFor()

  // Seed legacy document storage; an online reload must clean it and use the tree generation.
  await initial.evaluate(async id => {
    localStorage.setItem('collab.generation:' + id, '999')
    localStorage.setItem('collab.draft:' + id, 'legacy')
    localStorage.setItem('collab.deleted:' + id, '1')
    localStorage.setItem('collab.toolbar', 'open')
    await caches.open('collab-shell:legacy')
    await new Promise((resolve, reject) => {
      const request = indexedDB.open('collab.body:' + id + ':999')
      request.onerror = reject
      request.onsuccess = () => { request.result.close(); resolve() }
    })
  }, demo.chapter_id)
  await initial.reload()
  await readOnly(initial).getByText('已还原的服务端正文', { exact: true }).waitFor()
  await initial.waitForFunction(async () =>
    !Object.keys(localStorage).some(key => /^collab\.(generation|draft|deleted):/.test(key)) &&
    !(await caches.keys()).some(key => key.startsWith('collab-shell:')) &&
    !(await indexedDB.databases()).some(db => db.name.startsWith('collab.body:')) &&
    !(await navigator.serviceWorker.getRegistrations()).length,
  )
  assert.equal(await initial.evaluate(() => localStorage.getItem('collab.toolbar')), 'open')

  clock += 8 * day
  await initial.reload()
  await readOnly(initial).waitFor()
  assert.equal(logins, 2, 'an expired session must complete OAuth before opening a chapter')
  await readOnly(initial).getByRole('link', { name: '返回技术规格' }).click()
  await initial.waitForFunction(id => location.hash === '#' + id, chinese.chapters[0].id)
  await readOnly(initial).locator('img[src^="/api/resources/"]').first().waitFor()
})
