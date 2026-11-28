import assert from 'node:assert/strict'
import test from 'node:test'
import MarkdownIt from 'markdown-it'
import { manualMarkdown } from '../src/core/markdown/manual-config.mjs'
import { createModelRenderer } from '../src/core/model/render.mjs'

const qiniu = 'https://img.ruiyanrobot.com'

void test('Qiniu manual video links use inline players and same-page anchors', () => {
  const urls = [
    `${qiniu}/productCenter/zh-CN/products/hands/common/videos/h1-16-quick-start.mov`,
    `${qiniu}/ProductsCenter/videos/demo.mp4`,
    `${qiniu}/productCenter/videos/demo.webm?token=example&expires=123#t=2`,
    `${qiniu}/ProductsCenter/videos/demo.ogv`
  ]
  const external = [
    `${qiniu}/productCenter/manual.pdf?filename=demo.mp4`,
    `${qiniu}/other/demo.mp4`,
    'https://example.com/productCenter/videos/demo.mp4'
  ]
  const source = 'manuals/intro.md'
  const chapterLinks = [
    `| Demo |\n| --- |\n| [Clip](${urls[0]}) |`,
    ...[...urls, ...external].map(url => `[Clip](${url})`)
  ].join('\n\n')
  const markdown = new MarkdownIt({ html: true })
  manualMarkdown().config(markdown)
  const renderer = createModelRenderer({
    model: {
      assets: { assets: {} },
      manuals: { intro: { id: 'intro', chapters: [{ id: 'overview', source }] } }
    },
    files: new Map([[source, chapterLinks]]),
    markdown
  })

  const { html } = renderer.renderChapter('intro', 'overview')
  const players = [...html.matchAll(/<div data-manual-video="([^"]+)"><\/div>/g)]
    .map(([, payload]) => JSON.parse(markdown.utils.unescapeAll(payload)))
  assert.deepEqual(players.map(player => player.url), urls)
  assert.equal(new Set(players.map(player => player.id)).size, urls.length)
  assert.match(html, /<\/table>\s*<\/div>\s*<div data-manual-video=/)
  const anchors = [...html.matchAll(/<a href="#video-([^"]+)"([^>]*)>/g)]
  assert.deepEqual(anchors.map(([, id]) => id), [players[0].id, ...players.map(player => player.id)])
  for (const [, , attributes] of anchors) assert.doesNotMatch(attributes, /\b(?:target|rel|aria-label)=/)
  for (const url of external) assert.ok(html.includes(`href="${url}" target="_blank"`), url)
})
