import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import test from 'node:test'
import { chromium } from 'playwright-core'
import { readStyleFiles } from '../src/core/styles.mjs'
import { pageStyleFiles, SITE_STYLE_ENTRY } from '../src/site/theme/styles.mjs'

void test('the localized search buttons show only the icon below 1536px', async t => {
  const browser = await chromium.launch(process.env.ACCEPTANCE_CHROME
    ? { executablePath: process.env.ACCEPTANCE_CHROME }
    : existsSync(chromium.executablePath()) ? {} : { channel: 'chrome' })
  t.after(() => browser.close())
  const page = await browser.newPage()
  for (const locale of ['zh-CN', 'en']) {
    const label = locale === 'en' ? 'Search' : '搜索'
    const css = readStyleFiles([SITE_STYLE_ENTRY, ...pageStyleFiles({ locale })])
    await page.setContent(`<html lang="${locale}"><style>${css}</style><body class="page">
      <div data-site-header style="--site-reference-search:url(data:,search)"><div class="site-header-tools"><div class="site-search">
        <site-search><button data-open-modal aria-label="${label}"><svg aria-hidden="true"></svg><span>${label}</span><kbd>Ctrl K</kbd></button></site-search>
      </div></div></div></body></html>`)
    const button = page.getByRole('button', { name: label })
    for (const width of [459, 996, 997, 1279, 1535, 1536]) {
      await page.setViewportSize({ width, height: 300 })
      const { icon, text, shortcut, background } = await button.evaluate(element => ({
        icon: getComputedStyle(element.children[0]).display,
        text: getComputedStyle(element.children[1]).display,
        shortcut: getComputedStyle(element.children[2]).display,
        background: getComputedStyle(element).backgroundImage
      }))
      const context = `${locale} at ${width}px`
      assert.equal(text, 'none', context)
      assert.equal(shortcut, 'none', context)
      assert.equal(icon, width < 1536 ? 'block' : 'none', context)
      if (width < 1536) assert.equal(background, 'none', context)
      else assert.match(background, /^url\(/, context)
    }
  }
})
