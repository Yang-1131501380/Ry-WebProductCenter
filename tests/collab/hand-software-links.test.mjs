import assert from 'node:assert/strict'
import test from 'node:test'
import { prosemirrorJSONToYDoc, yDocToProsemirrorJSON } from '@tiptap/y-tiptap'
import { editorSchema } from '../../src/collab/editor-schema.ts'
import { planImport } from '../../src/collab/import/plan.ts'
import { repairSoftwareLinks, softwareTargets } from '../../src/collab/import/hand-software-links.ts'

const expectedUrl = manual => `/docs/zh-CN/products/hands/${manual}/manual/software/`

test('六处官网上位机重定向导入为已选章节的稳定内部链接', async () => {
  const { manuals, blockers } = await planImport(['zh-CN:hand-software', ...softwareTargets.map(([m]) => `zh-CN:${m}`)])
  assert.deepEqual(blockers, [])
  const [guide] = manuals[0].chapters
  for (const [manual] of softwareTargets) {
    const ref = guide.references.find(r => r.href === `/products/${manual}-software/index.html`)
    const chapter = manuals.find(m => m.sourceId === manual).chapters.find(c => c.sourceId === 'software')
    assert.equal(ref.status, 'chapter')
    assert.equal(ref.targetId, chapter.id)
    assert.equal(ref.url, expectedUrl(manual))
  }
})

test('已导入正文原位修复六处占位，重复执行无改动', async () => {
  const { manuals, blockers } = await planImport(['zh-CN:hand-software'])
  assert.deepEqual(blockers, [])
  const before = manuals[0].chapters[0].body
  const doc = prosemirrorJSONToYDoc(editorSchema(), before, 'body')
  const destinations = new Map(softwareTargets.map(([manual], index) => [manual, { id: `550e8400-e29b-41d4-a716-44665544000${index}`, route: expectedUrl(manual) }]))
  try {
    const original = yDocToProsemirrorJSON(doc, 'body')
    assert.equal(repairSoftwareLinks(doc, destinations, false).filter(r => r.status === 'ready').length, 6)
    assert.deepEqual(yDocToProsemirrorJSON(doc, 'body'), original)
    assert.equal(repairSoftwareLinks(doc, destinations, true).filter(r => r.status === 'linked').length, 6)
    const repaired = yDocToProsemirrorJSON(doc, 'body')
    const expected = structuredClone(original)
    const walk = node => {
      const item = softwareTargets.find(([, label]) => node.text === label + '（尚未迁移）')
      if (item) {
        const [manual, label] = item, { id, route } = destinations.get(manual)
        node.text = label
        node.marks = [...(node.marks ?? []), { type: 'link', attrs: { href: route, chapterTarget: id, target: '_blank', rel: 'noopener noreferrer' } }]
      }
      node.content?.forEach(walk)
    }
    walk(expected)
    assert.deepEqual(JSON.parse(JSON.stringify(repaired)), expected)
    assert.equal(repairSoftwareLinks(doc, destinations, true).filter(r => r.status === 'already-linked').length, 6)
    assert.deepEqual(yDocToProsemirrorJSON(doc, 'body'), repaired)
  } finally { doc.destroy() }
})
