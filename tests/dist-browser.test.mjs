import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import test from 'node:test'
import { chromium } from 'playwright-core'

const origin = process.env.DOCS_ACCEPTANCE_ORIGIN
const base = '/products/docs'
const hand = '/products/hands/ry-h2-a1'
const common = '/products/hands/common'
const local = path => new URL(base + path, origin).href

void test('the served dist loads layered pages, Pagefind and all downloadable preview types', { skip: !origin }, async t => {
  const browser = await chromium.launch(process.env.ACCEPTANCE_CHROME
    ? { executablePath: process.env.ACCEPTANCE_CHROME }
    : existsSync(chromium.executablePath()) ? {} : { channel: 'chrome' })
  t.after(() => browser.close())
  const page = await browser.newPage()
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  page.on('response', response => {
    if (response.url().startsWith(origin) && response.status() >= 400) errors.push(`${response.status()} ${response.url()}`)
  })
  const open = async path => {
    const response = await page.goto(local(path), { waitUntil: 'domcontentloaded' })
    assert.equal(response?.status(), 200, path)
  }
  await open(hand + '/index.html')
  await page.locator('[data-language-switch]').first().click()
  await page.waitForURL(local('/en' + hand + '/index.html'))
  await page.locator('[data-language-switch]').first().click()
  await page.waitForURL(local(hand + '/index.html'))
  await open(hand + '/host-software/')
  await page.waitForURL(local(hand + '/software.html'))
  await open('/protocols/')
  await page.locator(`a[href='${base}${common}/modbus-rtu/index.html']`).first().click()
  await page.waitForURL(local(common + '/modbus-rtu/index.html'))
  await open('/en' + common + '/ros-1621/index.html')
  await open('/categories/hands.html')
  await open('/downloads.html')
  await open('/en' + hand + '/downloads.html')
  const bundle = new URL(await page.locator('a[data-category-bundle]').first().getAttribute('href'))
  assert.equal(bundle.origin, 'https://img.ruiyanrobot.com')
  assert.match(bundle.pathname, /^\/ProductsCenter\/bundles\/hands\/ry-h2-a1\/[a-z0-9-]+\.zip$/)
  assert.match(bundle.searchParams.get('attname'), /Host Software and Drivers\.zip$/)
  const zip = await page.request.head(bundle.href, { headers: { 'accept-encoding': 'identity' } })
  assert.equal(zip.status(), 200)
  assert.match(zip.headers()['content-disposition'], /^attachment;/)

  await open('/')
  const search = page.waitForResponse(response => response.url() === local('/assets/search/pagefind.js') && response.ok())
  await page.locator('site-search button[data-open-modal]:visible').first().click()
  await page.locator('.pagefind-ui__search-input').fill('EtherCAT')
  await search
  const result = page.locator('.pagefind-ui__result-link[href*="/products/ecosystem/"]').first()
  await result.waitFor({ timeout: 15000 })
  const href = await result.getAttribute('href')
  assert.equal((await page.request.get(new URL(href, page.url()).href)).status(), 200)

  const previews = [
    ['/products/ecosystem/ethercat/previews/RY_1621_ECAT_CANFD_A1_dimensioned_A3.pdf.html', 'iframe.file-preview__pdf', url => url.includes('/ProductsCenter/') && url.includes('.pdf?preview=1')],
    [`${common}/previews/${encodeURIComponent('睿研灵巧的SDK入门指南.docx')}.html`, 'iframe.file-preview__word[srcdoc]', url => url.includes('/ProductsCenter/') && url.endsWith('.docx')],
    [`${common}/previews/${encodeURIComponent('嵌入式功能模块通信协议.xlsx')}.html`, '.excel-preview__table', url => url.includes('/assets/previews/') && url.endsWith('.xlsx.json')],
    [`${common}/previews/ryhandlib.h.html`, '.file-preview__code', url => url.includes('/assets/previews/') && url.endsWith('.text.json')],
    ['/products/hands/ry-h1-16/previews/mojo_rh1621hand_y.zip.html', '.archive-preview__table', url => url.includes('/assets/archives/') && url.endsWith('.json')]
  ]
  for (const [path, selector, matches] of previews) {
    const fetched = page.waitForResponse(response => matches(response.url()) && response.ok(), { timeout: 25000 })
    await open(path)
    assert.ok((await fetched).ok(), path)
    await page.locator(selector).first().waitFor({ timeout: 25000 })
    assert.equal(await page.locator('.preview-error:visible').count(), 0, path)
    const download = new URL(await page.locator('a[data-static-asset][href*="attname="]').first().getAttribute('href'))
    assert.equal(download.hostname, 'img.ruiyanrobot.com')
    assert.ok(download.searchParams.get('attname'))
  }
  assert.deepEqual(errors, [])
  for (const old of ['/pagefind/pagefind.js', '/products/ry-h2-a1/index.html', '/products/shared/', '/attachments/']) {
    assert.equal((await page.request.get(local(old))).status(), 404, old)
  }
})
