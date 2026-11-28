import assert from 'node:assert/strict'
import test from 'node:test'
import { once } from 'node:events'
import { createServer } from 'node:http'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { servePublishedSite } from '../../src/site/build/published-site.mjs'

const id = '12d67661-3c56-4d5f-bad8-1ed620bed874'
void test('formal and compatibility prefixes read only a synced tree with a release record', async t => {
  const root = await mkdtemp(join(tmpdir(), 'docs-published-test-'))
  t.after(() => rm(root, { recursive: true, force: true }))
  const output = root
  await mkdir(join(output, 'zh-CN', 'stable'), { recursive: true })
  await writeFile(join(output, 'index.html'), '<h1>Active catalog</h1>')
  await writeFile(join(output, 'zh-CN', 'stable', 'index.html'), '<h1>Stable chapter</h1>')
  await writeFile(join(output, 'downloads.html'), '<h1>Manual download notes</h1>')
  const handler = servePublishedSite(root)
  const server = createServer((req, res) => { void handler(req, res) }).listen(0, '127.0.0.1')
  t.after(() => { server.closeAllConnections(); server.close() })
  await once(server, 'listening')
  const request = (path, options) => fetch(`http://127.0.0.1:${server.address().port}${path}`, options)
  assert.equal((await request('/products/docs/')).status, 503)
  const slash = await request('/products/docs?q=1', { redirect: 'manual' })
  assert.equal(slash.headers.get('location'), '/products/docs/?q=1')
  await writeFile(join(root, '.collab-release.json'), JSON.stringify({ id, fingerprint: 'a'.repeat(64) }))
  for (const [pathname, expected] of [
    ['/products/docs/', 'Active catalog'], ['/products/docs/downloads.html', 'Manual download notes'],
    ['/products/docs/zh-CN/stable/', 'Stable chapter'], ['/docs/zh-CN/stable/', 'Stable chapter'],
  ]) {
    const res = await request(pathname)
    assert.equal(res.status, 200)
    assert.match(await res.text(), new RegExp(expected))
  }
  assert.equal((await request('/products/docs/absent.html')).status, 404)
})
