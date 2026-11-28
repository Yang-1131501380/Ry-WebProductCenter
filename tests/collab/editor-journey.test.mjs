import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
import { join } from 'node:path'
import test from 'node:test'
import * as Y from 'yjs'
import { yDocToProsemirrorJSON } from '@tiptap/y-tiptap'
import { workbenchScenario } from './workbench-scenario.mjs'

test('W0611：真实章节编辑、MariaDB 回执、冷读与小节整组移动', { timeout: 120_000 }, async t => {
  const { origin, chapter, manual, newReader, pool } = await workbenchScenario(t)
  const errors = []
  let page = await newReader()
  function observe() { page.setDefaultTimeout(8500); page.on('pageerror', e => errors.push(e.message)) }
  observe()
  const button = name => page.getByRole('button', { name, exact: true })
  const body = () => page.locator('.tiptap[contenteditable=true]')
  const saved = () => page.locator('output[data-saved=true]').waitFor()
  const shot = async name => {
    const dir = process.env.ACCEPTANCE_SCREENSHOTS
    if (dir) { await mkdir(dir, { recursive: true }); await page.screenshot({ path: join(dir, name), animations: 'disabled' }) }
  }
  async function readDB() {
    const [[row]] = await pool.execute('SELECT body FROM collab_chapters WHERE chapter_id=?', [chapter.id])
    const y = new Y.Doc(); try { Y.applyUpdate(y, row.body); return yDocToProsemirrorJSON(y, 'body').content } finally { y.destroy() }
  }
  function section(nodes, title) {
    const start = nodes.findIndex(n => n.type === 'heading' && n.content?.[0]?.text === title)
    assert.ok(start >= 0, title)
    let end = start + 1
    while (end < nodes.length && !(nodes[end].type === 'heading' && nodes[end].attrs.level <= nodes[start].attrs.level)) end++
    return nodes.slice(start, end)
  }
  const dbBefore = await readDB()
  await page.goto(origin); await saved()
  await page.getByRole('navigation', { name:'产品类型' }).getByText('灵巧手', { exact:true }).click()
  await button(manual.title).click(); await body().waitFor(); await saved()
  await page.getByRole('navigation', { name:'章节目录' }).getByRole('button', { name:chapter.title, exact:true }).click()
  await body().getByRole('heading', { name:chapter.title, exact:true }).waitFor(); await saved()
  assert.equal(await body().locator('h1').count(), 1)
  await page.mouse.move(5,0); await shot('02-after.png')
  // Reading and decoration of legacy implicit anchors must not rewrite the body.
  const headingAttrs = nodes => nodes.filter(n => n.type === 'heading').map(n => n.attrs)
  assert.deepEqual(headingAttrs(await readDB()), headingAttrs(dbBefore))
  const outline = () => page.getByRole('navigation', { name: '本页目录', exact:true })
  await outline().getByRole('button', { name:'灵巧手机械图纸相关', exact:true }).click()
  const oldLink = body().getByRole('link', { name:'0611B-V3右手总装.STEP', exact:true })
  await oldLink.click()
  const label = '右手总装图（校订）', url = '/docs/acceptance/right-hand.step'
  await page.getByLabel('链接文字').fill(label); await page.getByLabel('链接地址').fill(url); await button('保存链接').click()
  assert.equal(await body().getByRole('link', { name:label }).getAttribute('href'), url)
  await outline().getByRole('button', { name:'性能参数', exact:true }).click()
  const first = () => body().locator('th').first()
  await first().click(); const spin = page.getByRole('spinbutton', { name:'列宽' }); await spin.fill('184');
  await button('应用列宽').click()
  await page.waitForFunction(() => document.querySelector('.tiptap th')?.getAttribute('colwidth') === '184')
  // Editing a real data value exercises both the tools and the active cell.
  const value = body().locator('tr').nth(1).locator('td').nth(3)
  await value.dblclick(); await page.keyboard.press('Home'); await page.keyboard.press('Shift+End'); await page.keyboard.insertText('12mA')
  await first().click(); await saved(); await page.mouse.move(5,0)
  const controls = await page.getByRole('group', { name:'表格操作' }).boundingBox(), cell = await first().boundingBox()
  assert.ok(controls.y + controls.height <= cell.y, 'toolbar must not cover the selected cell')
  assert.ok(Math.abs(cell.width-184) <= 2, `rendered column width ${cell.width}`)
  await shot('03-edit-table.png')
  await page.reload(); await saved()
  assert.equal(await body().getByRole('link', { name:label }).getAttribute('href'), url)
  assert.equal(await first().getAttribute('colwidth'), '184'); assert.equal(await value.innerText(), '12mA')

  const oldTitle = '电气相关参数', newTitle = '电气接口与线序', target = body().getByRole('heading', { name:oldTitle, exact:true })
  const anchor = await target.getAttribute('id'), childAnchor = await body().getByRole('heading', { name:'接口线材线序', exact:true }).getAttribute('id')
  const before = section(await readDB(), oldTitle)
  assert.ok(before.some(n=>n.type === 'table') && before.some(n=>n.type === 'paragraph' && n.content?.some(n=>n.type==='inlineResource')))
  assert.ok(before.some(n=>n.type==='heading' && n.attrs.level===4))
  await button('编辑导览').click(); await outline().getByRole('button', { name:oldTitle, exact:true }).click(); await button('改名 '+oldTitle).click()
  await page.getByLabel('小节标题').fill(newTitle); await button('确定').click(); await button('上移 '+newTitle).click()
  await saved(); assert.equal(await body().getByRole('heading', { name:newTitle }).getAttribute('id'), anchor)
  await button('删除 '+newTitle).click()
  const deletion = page.getByRole('dialog', { name:'删除整个小节？' }); assert.match(await deletion.innerText(), /1 个子标题、1 段正文、1 张表格、1 张图片/)
  await deletion.getByRole('button',{name:'取消'}).click()
  await page.reload(); await saved(); await page.context().close()
  // Fresh profile has neither IndexedDB nor service-worker state.
  page = await newReader(); observe(); await page.goto(origin + '/#' + chapter.id); await saved()
  const heads = body().locator('h3'), titles = await heads.allTextContents()
  assert.ok(titles.indexOf(newTitle) === titles.indexOf('机械相关参数')-1)
  assert.equal(await body().getByRole('heading', { name:newTitle }).getAttribute('id'), anchor)
  assert.equal(await body().getByRole('heading', { name:'接口线材线序' }).getAttribute('id'), childAnchor)
  const after = section(await readDB(), newTitle)
  assert.equal(after[0].attrs.anchor, anchor)
  const contents = nodes => nodes.slice(1).map(n => n.type === 'heading' ? { ...n, attrs: { ...n.attrs, anchor: null } } : n)
  assert.deepEqual(contents(after), contents(before))
  assert.equal(await body().getByRole('link', { name:label }).getAttribute('href'), url)
  assert.equal(await first().getAttribute('colwidth'),'184')
  await outline().getByRole('button', { name:newTitle, exact:true }).click()
  const h = body().getByRole('heading', { name:newTitle, exact:true }); await h.click(); await page.keyboard.press('End'); await page.keyboard.insertText('（复核）')
  await outline().getByRole('button', { name:newTitle+'（复核）', exact:true }).waitFor(); await saved()
  assert.equal(await body().getByRole('heading', { name:newTitle+'（复核）' }).getAttribute('id'), anchor)
  // Direct editing of an untouched, implicit heading must also pin the original public anchor.
  const soft = body().getByRole('heading', { name:'软件相关参数', exact:true }), softAnchor = await soft.getAttribute('id')
  await outline().getByRole('button', { name:'软件相关参数', exact:true }).click()
  await soft.click(); await page.keyboard.press('End'); await page.keyboard.insertText('说明')
  await outline().getByRole('button', { name:'软件相关参数说明', exact:true }).waitFor(); await saved()
  assert.equal(section(await readDB(), '软件相关参数说明')[0].attrs.anchor, softAnchor)
  // Notebook and phone: the document scrolls vertically; wide tables scroll in their own wrapper.
  for (const width of [1024, 390]) {
    await page.setViewportSize({ width, height:844 })
    if (width === 390 && await button('切换目录').getAttribute('aria-expanded') === 'true') await button('切换目录').click()
    await button('本页目录').click(); await outline().waitFor(); await button('关闭导览').click()
    await first().click(); assert.ok(await page.getByRole('spinbutton',{name:'列宽'}).isVisible())
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth && document.querySelector('.workbench-scroll').scrollWidth <= document.querySelector('.workbench-scroll').clientWidth))
  }
  assert.deepEqual(errors, [])
})
