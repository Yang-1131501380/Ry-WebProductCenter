import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import test from 'node:test'
import { projectRoot, siteDefinitionsRelative } from '../src/core/filesystem/paths.mjs'
import { loadModel, modelDocuments, modelRoot } from '../src/core/model/model-io.mjs'
import { getResourceDelivery, proposedObjectKey, readDeliveryPolicy } from '../src/site/build/resource-delivery.mjs'

void test('file-site model reads and migration writes use the same definitions directory', () => {
  assert.equal(siteDefinitionsRelative, 'content/site-definitions')
  assert.equal(modelRoot(projectRoot), path.join(projectRoot, siteDefinitionsRelative))
  const model = loadModel(projectRoot)
  const candidates = modelDocuments(model)
  for (const locale of ['zh-CN', 'en']) assert.ok(candidates.has(`${siteDefinitionsRelative}/${locale}/pages.json`))
  for (const file of candidates.keys()) assert.ok(file.startsWith(`${siteDefinitionsRelative}/`), file)
})

void test('video references use canonical Qiniu objects and English reuses shared videos', () => {
  const { videos } = JSON.parse(readFileSync(path.join(projectRoot, 'content/publishing/videos.json'), 'utf8'))
  assert.ok(videos.some(video => video.references.some(reference => reference.page.startsWith('/en/'))))
  for (const video of videos) {
    const resource = getResourceDelivery(video.source)
    assert.equal(resource.delivery, 'qiniu')
    assert.match(resource.key, /^ProductsCenter\/zh-CN\/products\/.*\/videos\//)
    assert.ok(video.references.length)
  }
})

void test('delivery keys mirror local paths and reject old layouts', () => {
  for (const asset of readDeliveryPolicy().resources) {
    assert.equal(asset.key, asset.source.replace(/^content\//, 'ProductsCenter/'))
    assert.equal(proposedObjectKey(asset.source, asset.originalName), asset.key)
  }
  assert.equal(proposedObjectKey('content/zh-CN/products/hands/example/manual/assets/images/cover.webp', 'cover.webp'), null)
})
