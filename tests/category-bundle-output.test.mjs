import assert from 'node:assert/strict'
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { createServer } from 'node:http'
import { tmpdir } from 'node:os'
import path from 'node:path'
import test from 'node:test'
import { staticFiles } from '../src/site/build/static-files.mjs'
import { verifySiteOutput } from '../src/site/build/verify-site-output.mjs'

void test('public dist rejects even an empty bundles directory and malformed category download URLs', async t => {
  const root = await mkdtemp(path.join(tmpdir(), 'product-dist-'))
  t.after(() => rm(root, { recursive: true, force: true }))
  const out = path.join(root, 'dist')
  await mkdir(path.join(out, 'assets/bundles'), { recursive: true })
  await writeFile(path.join(out, 'index.html'), '<html><a data-category-bundle="true" href="https://img.ruiyanrobot.com/ProductsCenter/bundles/hands/ry-h1-16/sdk-linux.zip">Bundle</a></html>')
  await assert.rejects(verifySiteOutput({ root, outDir: out }), error => {
    assert.ok(error.issues.some(issue => issue.startsWith('assets/bundles：')))
    assert.ok(error.issues.some(issue => issue.includes('分类包下载地址不符合七牛规范')))
    return true
  })
})

void test('local dist preview refuses retired category bundle URLs even if stale files exist', async t => {
  const root = await mkdtemp(path.join(tmpdir(), 'product-prev-'))
  t.after(() => rm(root, { recursive: true, force: true }))
  await mkdir(path.join(root, 'assets/bundles'), { recursive: true })
  await writeFile(path.join(root, 'assets/bundles/bundle.zip'), 'old')
  const mountPath = '/products/docs'
  const serve = staticFiles(root, { mountPath, allowLegacyBundles: false })
  const server = createServer((req, res) => {
    void serve(req, res).catch(error => res.destroy(error))
  })
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve))
  t.after(() => server.close())
  const response = await fetch(`http://127.0.0.1:${server.address().port}${mountPath}/assets/bundles/bundle.zip`, { method: 'HEAD' })
  assert.equal(response.status, 404)
})
