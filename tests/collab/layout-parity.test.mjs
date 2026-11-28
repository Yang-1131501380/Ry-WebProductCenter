import assert from 'node:assert/strict'
import test from 'node:test'
import { existsSync } from 'node:fs'
import { chromium } from 'playwright-core'
import { build } from 'vite'
import { exportResource, renderChapterPage } from '../../src/collab/chapter-render.ts'
import { exportChapterMarkdown } from '../../src/collab/export-markdown.ts'
import { readStyleFiles } from '../../src/core/styles.mjs'
import { toEditorDocument } from '../../src/core/editor/markdown.mjs'

const source = `# Centered heading

Right-aligned paragraph

| ID | Description |
| :---: | ---: |
| 1 | A long description makes this a prose column. |
| 2 | Another description |
| 3 | One more description |

| Left | Right |
| --- | --- |
| ![pair-left](left.svg) | ![pair-right](right.svg) |

| View | Old | New |
| --- | --- | --- |
| Front | ![old](old.svg) | ![new](new.svg) |

| Width | Other |
| --- | --- |
| A long unbroken token: aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa | Flexible |
`
const document = toEditorDocument(source)
const [heading, paragraph, natural, , , resized] = document.content
heading.attrs.textAlign = 'center'
paragraph.attrs = { textAlign: 'right' }
natural.attrs = { align: 'right' }
Object.assign(natural.content[1].content[1].attrs, { textAlign: 'left', verticalAlign: 'middle', backgroundColor: '#e5d5ff' })
for (const row of resized.content) row.content[0].attrs.colwidth = [128]
const block = (filename, attrs = {}) => ({ type: 'resourceBlock', attrs: { resourceId: filename, filename, kind: 'media', ...attrs } })
document.content.push(block('auto.svg'), block('custom.svg', { width: 630, align: 'right' }))

function mapImages(node, editing) {
  if (node.type === 'image') return editing ? { ...node, type: 'inlineResource', attrs: { ...node.attrs, resourceId: node.attrs.src } } : node
  if (node.type === 'resourceBlock' && !editing) return exportResource(node, node.attrs.filename, node.attrs.filename)
  return node.content ? { ...node, content: node.content.map(child => mapImages(child, editing)) } : node
}

const browserOptions = process.env.ACCEPTANCE_CHROME ? { executablePath: process.env.ACCEPTANCE_CHROME }
  : existsSync(chromium.executablePath()) ? {} : { channel: 'chrome' }

await test('editor and draft use matching table, image and alignment layout', { timeout: 25_000 }, async t => {
  const { html } = await renderChapterPage(exportChapterMarkdown(mapImages(document, false)), 'parity', 'en')
  const entry = 'parity-editor'
  const { output } = await build({ configFile: false, logLevel: 'silent', build: {
    write: false, minify: false, rolldownOptions: { input: entry, output: { format: 'iife' } },
  }, plugins: [{
    name: 'parity-fixture',
    resolveId(id) { if (id === entry) return `\0${id}` },
    load(id) {
      if (id !== `\0${entry}`) return
      return `import { Editor } from '@tiptap/core';
        import { editorExtensions } from '/src/collab/editor-schema.ts';
        window.editor = new Editor({ element: document.querySelector('#editor'), extensions: editorExtensions(), content: ${JSON.stringify(mapImages(document, true))} });`
    },
  }] })
  const origin = 'http://parity.test/'
  const browser = await chromium.launch(browserOptions)
  t.after(() => browser.close())
  const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } })
  const styles = readStyleFiles(['src/collab/ui/workbench.css', 'src/collab/ui/desktop.css', 'src/collab/ui/table-controls.css'])
  await page.route(origin, route => route.fulfill({ contentType: 'text/html', body: `<meta charset="utf-8"><style>${styles}
    body { margin: 0; } #workbench { display: block; height: auto; overflow: visible; }
    </style><div class="workbench" id="workbench"><div class="workbench-chapter"><div class="chapter-prose" id="editor"></div></div></div>
    <div class="chapter-page"><div class="published-chapter draft-chapter"><nav></nav><main class="chapter-sheet">
    <article class="chapter-prose manual-page" id="draft" data-site-content>${html}</article></main><aside></aside></div></div>` }))
  await page.route('**/*', route => route.request().resourceType() === 'image'
    ? route.fulfill({ contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" width="1000" height="100" />' })
    : route.fallback())
  await page.goto(origin)
  await page.addScriptTag({ content: output[0].code })
  await page.locator('img[src]').evaluateAll(images => Promise.all(images.map(image => image.decode())))
  const editor = page.locator('#editor .tiptap'), draft = page.locator('#draft')
  const style = (locator, name) => locator.evaluate((element, key) => getComputedStyle(element).getPropertyValue(key), name)
  const width = locator => locator.evaluate(element => element.getBoundingClientRect().width)
  assert.equal(await width(draft), 960)
  for (const surface of [editor, draft]) {
    assert.equal(await style(surface.getByRole('heading'), 'text-align'), 'center')
    assert.equal(await style(surface.getByText('Right-aligned paragraph'), 'text-align'), 'right')
    const [auto, imagePair, comparison, custom] = await surface.getByRole('table').all()
    assert.equal(await style(auto, 'table-layout'), 'auto')
    assert.equal(await style(auto, 'font-size'), '16px')
    assert.equal(await style(auto.locator('..'), 'border-radius'), '8px')
    assert.equal(await style(auto.locator('..'), 'overflow-x'), 'auto')
    const [compactCell, proseCell] = await auto.getByRole('columnheader').all()
    assert.equal(await style(compactCell, 'text-align'), 'center')
    assert.equal(await style(compactCell, 'white-space'), 'nowrap')
    assert.equal(await style(proseCell, 'min-width'), '144px')
    assert.equal(await style(proseCell, 'text-align'), 'right')
    assert.equal(await style(proseCell, 'padding'), '8px 10px')
    const styledCell = auto.getByRole('cell', { name: /long description/ })
    assert.equal(await style(styledCell, 'text-align'), 'left')
    assert.equal(await style(styledCell, 'vertical-align'), 'middle')
    assert.equal(await style(styledCell, 'background-color'), 'rgb(229, 213, 255)')
    assert.equal(await style(auto.getByRole('cell', { name: '1', exact: true }), 'font-weight'), '650')
    assert.equal(await style(auto.getByRole('row').nth(2), 'background-color'), 'rgb(250, 250, 250)')
    assert.equal(await auto.locator('..').getAttribute('data-align'), 'right')
    assert.equal(await style(imagePair, 'table-layout'), 'fixed')
    assert.equal(await width(imagePair), 680)
    assert.equal(await width(imagePair.getByRole('img', { name: 'pair-left' })), 320)
    assert.equal(await width(comparison.getByRole('img', { name: 'old' })), 300)
    const photo = surface.getByRole('img', { name: 'auto.svg' })
    assert.equal(await width(photo), 560)
    assert.equal(await style(photo, 'border-radius'), '10px')
    assert.equal(await style(photo, 'margin-top'), '20px')
    const customPhoto = surface.getByRole('img', { name: 'custom.svg' })
    assert.equal(await width(customPhoto), 630)
    assert.equal(await style(customPhoto, 'margin-right'), '0px')
    assert.equal(await style(custom, 'table-layout'), 'fixed')
    assert.match(await custom.locator('..').getAttribute('class'), /markdown-table--resized/)
    assert.equal(await width(custom.getByRole('columnheader', { name: 'Width' })), 128)
  }
  assert.equal(await editor.locator('figure:has(img) figcaption').count(), 0)
  await editor.getByRole('img', { name: 'auto.svg' }).click()
  assert.equal(await page.evaluate(() => window.editor.state.selection.node?.type.name), 'resourceBlock')
  const first = editor.getByRole('columnheader', { name: 'Width' })
  await first.scrollIntoViewIfNeeded()
  const { x, y, width: w, height: h } = await first.boundingBox()
  await page.mouse.move(x + w - 1, y + h / 2)
  await page.mouse.down()
  await page.mouse.move(x + w + 31, y + h / 2)
  await page.mouse.up()
  assert.equal(await width(first), 160)

  await page.evaluate(() => {
    const { state, view } = window.editor
    const cells = []
    state.doc.descendants((node, pos) => {
      if (node.attrs.colwidth?.[0]) cells.push(pos)
    })
    const tr = state.tr
    for (const pos of cells) tr.setNodeAttribute(pos, 'colwidth', null)
    view.dispatch(tr)
  })
  const table = editor.getByRole('table').last()
  assert.equal(await style(table, 'table-layout'), 'auto')
  assert.doesNotMatch(await table.locator('..').getAttribute('class'), /markdown-table--resized/)

  await page.setViewportSize({ width: 390, height: 900 })
  for (const surface of [editor, draft]) {
    const pair = surface.getByRole('table').nth(1)
    assert.ok(await width(pair) <= await width(surface))
    assert.ok(await width(pair.getByRole('img', { name: 'pair-left' })) < await width(pair) / 2)
  }
})
