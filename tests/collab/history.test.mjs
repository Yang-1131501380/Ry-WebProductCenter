import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { load } from 'cheerio'
import { createServer } from 'vite'
import { prosemirrorJSONToYDoc } from '@tiptap/y-tiptap'
import * as Y from 'yjs'
import { editorSchema } from '../../src/collab/editor-schema.ts'

void test('history list, reconstruction and pruning share the 30-day MariaDB cutoff', async () => {
  const source = await readFile(new URL('../../src/collab/server/history.ts', import.meta.url), 'utf8')
  // SQL contract check without connecting to a database.
  assert.match(source, /created_at >= UTC_TIMESTAMP\(3\) - INTERVAL 30 DAY/)
  assert.match(source, /chapter_id=\? AND \$\{recent\} AND revision<\?/)
  assert.match(source, /chapter_id=\? AND \$\{recent\} AND revision<=\?/)
  assert.match(source, /AND target\.\$\{recent\}/)
  assert.match(source, /WHERE NOT \(\$\{recent\}\)/)
})

void test('timeline uses local calendar buckets and folds a consecutive author within a ten-minute span', async t => {
  const vite = await createServer({ configFile: false, server: { middlewareMode: true, hmr: false } })
  t.after(() => vite.close())
  const { groupHistory, historyBucket } = await vite.ssrLoadModule('/src/collab/ui/History.tsx')
  const now = new Date(2026, 0, 14, 10, 30) // Wednesday
  const item = (revision, minute, author = '林', badge = '') => ({
    revision, author, badge, created_at: new Date(2026, 0, 14, 10, minute).toISOString(),
  })
  const items = [item(8, 30), item(7, 24), item(6, 20), item(5, 19), item(4, 18, '陈'), item(3, 17, '林', '资源编辑'), item(2, 16)]
  assert.deepEqual(groupHistory(items, now).map(bucket => [bucket.name, bucket.groups.map(group => group.entries.map(row => row.revision))]), [
    ['今天', [[8, 7, 6], [5], [4], [3, 2]]],
  ])
  assert.deepEqual([
    new Date(2026, 0, 13), new Date(2026, 0, 12), new Date(2026, 0, 5), new Date(2026, 0, 4), new Date(2025, 11, 31),
  ].map(date => historyBucket(date, now)), ['昨天', '本周', '上周', '1月', '2025年12月'])
  assert.equal(historyBucket(new Date(2026, 0, 11), new Date(2026, 0, 12)), '昨天')
})

const text = (value, marks) => ({ type: 'text', text: value, marks })
const paragraph = (...content) => ({ type: 'paragraph', content })
function saved(...content) {
  const doc = prosemirrorJSONToYDoc(editorSchema(), { type: 'doc', content }, 'body')
  try { return Buffer.from(Y.encodeStateAsUpdate(doc)) } finally { doc.destroy() }
}

void test('preview renders Yjs rich blocks, highlights revision changes and escapes untrusted content', async () => {
  // Store initializes a lazy pool on import; rendering never opens a DB connection.
  process.env.COLLAB_MARIADB_URL ??= 'mysql://root@127.0.0.1/history_unit'
  const { buildHistoryPreview } = await import('../../src/collab/server/history-command.ts')
  const { revisionLabel } = await import('../../src/collab/server/history.ts')
  assert.deepEqual(revisionLabel('协同编辑 · 林 · 陈'), { author: '林、陈', badge: '' })
  assert.deepEqual(revisionLabel('恢复 #192 · 林'), { author: '林', badge: '恢复版本' })
  assert.deepEqual(revisionLabel('文件重置基线'), { author: '系统', badge: '重置基线' })
  const table = { type: 'table', content: [{ type: 'tableRow', content: [
    { type: 'tableHeader', attrs: { colspan: 2 }, content: [paragraph(text('参数'))] },
  ] }] }
  const image = { type: 'inlineResource', attrs: { resourceId: 'image-id', alt: '" onerror="bad()', width: 220 } }
  const heading = { type: 'heading', attrs: { level: 2 }, content: [text('说明')] }
  const list = { type: 'bulletList', content: [{ type: 'listItem', content: [paragraph(text('条目'))] }] }
  const before = saved(heading, paragraph(text('旧正文')), table, paragraph(text('移除这一段')), list)
  const after = saved(heading, paragraph(text('<script>bad()</script>'), text(' 链接', [{ type: 'link', attrs: { href: 'javascript:bad()' } }])), table, list, paragraph(image))
  const meta = { revision: 42, author: '<林>', created_at: '2026-01-14T10:30:00.000000Z' }
  const payload = buildHistoryPreview({ ...meta, target: after, previous: before }, 'live-stamp')
  assert.deepEqual(payload.diffHighlights, ['modified', 'deleted', 'added'])
  assert.deepEqual([payload.revision, payload.author, payload.created_at, payload.stamp, payload.changeCount], [42, '<林>', meta.created_at, 'live-stamp', 3])
  const $ = load(payload.html)
  assert.equal($('h2').text(), '说明')
  assert.equal($('table th[colspan="2"]').text(), '参数')
  assert.equal($('ul li').text(), '条目')
  assert.equal($('img').attr('src'), '/api/resources/image-id')
  assert.equal($('img').attr('width'), '220')
  assert.equal($('img').attr('onerror'), undefined)
  assert.equal($('script').length, 0)
  assert.doesNotMatch($('a').attr('href') ?? '', /javascript:/)
  assert.equal($('[data-history-change="0"] .history-author-tag').text(), '<林> 修改')
  assert.equal($('[data-history-change="1"] details p').text(), '移除这一段')
  assert.doesNotMatch(payload.html, /\[paragraph\]/)
  assert.equal(buildHistoryPreview({ ...meta, target: after, previous: null }, 'live-stamp').changeCount, 0)
})
