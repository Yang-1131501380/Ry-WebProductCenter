import assert from 'node:assert/strict'
import { once } from 'node:events'
import { createHash } from 'node:crypto'
import test from 'node:test'
import ExcelJS from 'exceljs'
import JSZip from 'jszip'
import { attachmentPreviewUrl, isAttachmentLink, replacementLinkText } from '../../src/collab/resources/attachment-links.ts'
import { InlineVideoPreview, videoPreviewKey } from '../../src/collab/resources/video-preview.ts'
import { Schema } from '@tiptap/pm/model'
import { EditorState } from '@tiptap/pm/state'
import { editorSchema } from '../../src/collab/editor-schema.ts'

const base = 'https://objects.invalid'
const sha256 = bytes => createHash('sha256').update(bytes).digest('hex')
const session = 'a'.repeat(43)
const localBytes = Buffer.from('#define LOCAL 1')
const localDigest = sha256(localBytes)
const marker = '<script>alert(1)</script>'
const escaped = '&lt;script&gt;alert(1)&lt;/script&gt;'
const cases = new Map(), objects = new Map()
function register(filename, body, overrides = {}) {
  const id = `381aa7af-e4ac-4396-b9e4-${String(cases.size).padStart(12, '0')}`
  const key = `collab/${id}`
  const bytes = Buffer.from(body)
  objects.set(`${base}/${key}`, bytes)
  cases.set(id, { filename, object_key: key, bytes: bytes.length, sha256: sha256(bytes), ...overrides })
  return `/api/resources/${id}`
}

async function word(text) {
  const zip = new JSZip()
  zip.file('[Content_Types].xml', '<Types/>')
  zip.file('word/document.xml', `<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body><w:p><w:r><w:t>${text}</w:t></w:r></w:p></w:body></w:document>`)
  return zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' })
}

function pdfFixture() {
  let pdf = '%PDF-1.4\n'
  const offsets = [0]
  for (const [i, body] of ['<< /Type /Catalog /Pages 2 0 R >>', '<< /Type /Pages /Kids [3 0 R] /Count 1 >>', '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 300 300] >>'].entries()) {
    offsets.push(pdf.length)
    pdf += `${i + 1} 0 obj\n${body}\nendobj\n`
  }
  return `${pdf}xref\n0 4\n0000000000 65535 f \n${offsets.slice(1).map(offset => `${String(offset).padStart(10, '0')} 00000 n \n`).join('')}trailer\n<< /Size 4 /Root 1 0 R >>\nstartxref\n${pdf.length}\n%%EOF\n`
}

await test('attachment preview through real workbench routes (stubbed DB and object fetch)', async t => {
  process.env.COLLAB_ORIGIN = 'http://127.0.0.1'
  process.env.COLLAB_BIND = '127.0.0.1'
  process.env.COLLAB_MARIADB_URL = 'mysql://stub:stub@127.0.0.1:1/stub'
  process.env.COLLAB_QINIU_PUBLIC_BASE = base
  const { pool } = await import('../../src/collab/server/store.ts')
  const { createCollabServer } = await import('../../src/collab/server/api.ts')
  const db = t.mock.method(pool, 'execute', async (sql, [parameter, , expectedSession]) => {
    if (sql.includes('UPDATE collab_sessions')) return [{ affectedRows: Number(expectedSession === sha256(session)) }]
    if (sql.includes('FROM collab_sessions')) return [[{ open_id: 'stub', session_hash: sha256(session), name: '测试' }]]
    if (sql.includes('FROM collab_publish_local_chunks')) {
      assert.equal(parameter, localDigest)
      return sql.includes('COUNT(*)') ? [[{ bytes: localBytes.length, parts: 1 }]] : [[{ body: localBytes }]]
    }
    if (sql.includes('FROM collab_resources')) return [cases.has(parameter) ? [cases.get(parameter)] : []]
    throw Error(`Unexpected query: ${sql}`)
  })
  const localFetch = globalThis.fetch
  const storage = t.mock.method(globalThis, 'fetch', async (url, options) => {
    assert.equal(options.redirect, 'error')
    assert.ok([base, 'https://img.ruiyanrobot.com', 'https://www.ruirobot.cn'].includes(new URL(url).origin))
    if (url === `${base}/redirect.txt`) return Response.redirect('https://127.0.0.1/private.txt')
    if (!objects.has(url)) throw Error('C:\\private\\object-store SECRET=preview-test')
    return new Response(objects.get(url))
  })
  const server = createCollabServer({ port: 0 })
  t.after(async () => { await new Promise(resolve => server.close(resolve)); await pool.end() })
  await once(server, 'listening')
  const request = (path, cookie = session) => localFetch(`http://127.0.0.1:${server.address().port}${path}`, { redirect: 'manual', headers: cookie ? { Cookie: `collab_session=${cookie}` } : {} })
  const text = register('demo.ts', marker)
  const pdfBytes = pdfFixture()
  const pdf = register('guide.pdf', pdfBytes)

  const external = (url, options = {}) => `/api/preview?${new URLSearchParams({ url, ...options })}`
  for (const path of [text, `${text}/preview`, `${pdf}/preview/pdf`, external(`${base}/demo.h`)]) {
    const response = await request(path, '')
    assert.equal(response.status, 401)
    assert.deepEqual(await response.json(), { error: 'UNAUTHORIZED' })
  }
  assert.equal(db.mock.callCount(), 0)
  const expired = await request(`${text}/preview`, 'b'.repeat(43))
  assert.equal(expired.status, 401)
  await expired.text()
  assert.equal(storage.mock.callCount(), 0)

  async function page(route, status, pattern) {
    const response = await request(`${route}/preview`)
    assert.equal(response.status, status)
    assert.equal(response.headers.get('cache-control'), 'no-store')
    assert.equal(response.headers.get('x-content-type-options'), 'nosniff')
    assert.match(response.headers.get('content-security-policy'), /default-src 'none'/)
    const body = await response.text()
    assert.ok(body.includes(`href="${route}">下载原件`))
    assert.match(body, pattern)
    assert.ok(!body.includes(marker))
    assert.doesNotMatch(body, /object-store|preview-test|objects\.invalid|stack trace/i)
    return body
  }

  assert.ok((await page(text, 200, /&lt;script&gt;/)).includes(escaped))
  await page(register('<script>.txt', Buffer.concat([Buffer.from([0xff, 0xfe]), Buffer.from('中文', 'utf16le')])), 200, /&lt;script&gt;\.txt[\s\S]*中文/)
  await page(register('guide.docx', await word('Word &lt;script&gt;正文')), 200, /Word &lt;script&gt;正文/)
  const book = new ExcelJS.Workbook()
  book.addWorksheet('工作表').getCell('A1').value = marker
  assert.ok((await page(register('guide.xlsx', await book.xlsx.writeBuffer()), 200, /工作表/)).includes(escaped))
  const zip = new JSZip()
  zip.file('目录/<script>.txt', 'archive contents should not appear')
  const archive = await page(register('bundle.zip', await zip.generateAsync({ type: 'nodebuffer' })), 200, /目录\/&lt;script&gt;\.txt/)
  assert.doesNotMatch(archive, /archive contents should not appear/)
  await page(pdf, 200, /<iframe[^>]+title="PDF 在线预览"/)
  const native = await request(`${pdf}/preview/pdf`)
  assert.equal(native.headers.get('content-type'), 'application/pdf')
  assert.equal(native.headers.get('content-disposition'), 'inline')
  assert.equal(await native.text(), pdfBytes)
  const wrongPdf = await request(`${text}/preview/pdf`)
  assert.equal(wrongPdf.status, 415)
  assert.doesNotMatch(await wrongPdf.text(), /alert\(1\)/)

  const header = register('demo.h', '#define MAGIC 42\nint count;')
  const syntax = await page(header, 200, /class="code-line"><span style="color:#/i)
  assert.equal([...syntax.matchAll(/class="code-line"/g)].length, 2)
  for (const encoding of ['auto', 'utf-8', 'gb18030', 'utf-16le', 'utf-16be']) assert.ok(syntax.includes(`value="${encoding}"`))
  assert.match(syntax, /复制全部/)
  const chinese = register('gb.h', Buffer.from([0xd6, 0xd0, 0xce, 0xc4]))
  const decoded = await request(`${chinese}/preview?encoding=gb18030`)
  assert.equal(decoded.status, 200)
  assert.match(await decoded.text(), /当前：GB18030[\s\S]*中文/)
  const wrongEncoding = await request(`${chinese}/preview?encoding=utf-8`)
  assert.equal(wrongEncoding.status, 422)
  assert.match(await wrongEncoding.text(), /name="encoding"/)
  const video = register('clip.mov', 'mock video — no bytes fetched to render the player')
  const beforeVideo = storage.mock.callCount()
  assert.ok((await page(video, 200, /<video controls preload="metadata" playsinline/)).includes(`src="${video}"`))
  const oldVideo = await request(external('https://img.ruiyanrobot.com/legacy/demo.mp4'))
  assert.equal(oldVideo.status, 200)
  assert.match(await oldVideo.text(), /<video[^>]+src="https:\/\/img\.ruiyanrobot\.com\/legacy\/demo\.mp4"/)
  assert.equal(storage.mock.callCount(), beforeVideo)

  for (const [url, upstream] of [[`${base}/legacy/demo.h`, `${base}/legacy/demo.h`], ['https://img.ruiyanrobot.com/legacy/demo.h', 'https://img.ruiyanrobot.com/legacy/demo.h'], ['/downloads/old/demo.h', 'https://www.ruirobot.cn/downloads/old/demo.h']]) {
    objects.set(upstream, '#define OK 1')
    const response = await request(external(url, { encoding: 'utf-8' }))
    assert.equal(response.status, 200)
    assert.match(await response.text(), /class="code-line"><span style="color:#/i)
  }
  const beforeLocal = storage.mock.callCount()
  const local = await request(external(`/docs/downloads/${localDigest}/cached.h`))
  assert.equal(local.status, 200)
  assert.match(await local.text(), /<span[^>]+>LOCAL<\/span>/)
  assert.equal(storage.mock.callCount(), beforeLocal)
  const externalPdf = `${base}/legacy.pdf`
  objects.set(externalPdf, pdfBytes)
  const pdfFrame = await request(external(externalPdf, { view: 'pdf' }))
  assert.equal(pdfFrame.headers.get('content-type'), 'application/pdf')
  assert.equal(await pdfFrame.text(), pdfBytes)
  const alias = await request(external(header, { encoding: 'utf-16be' }))
  assert.equal(alias.status, 302)
  assert.equal(alias.headers.get('location'), `${header}/preview?encoding=utf-16be`)
  const beforeRejected = storage.mock.callCount()
  for (const url of ['https://img.ruiyanrobot.com.other.test/demo.h', 'https://img.ruiyanrobot.com@other.test/demo.h', 'https://fake@img.ruiyanrobot.com/demo.h', 'http://img.ruiyanrobot.com/demo.h', 'https://img.ruiyanrobot.com:8443/demo.h', 'https://127.0.0.1/demo.h', '//img.ruiyanrobot.com/demo.h', '/api/me', '/downloads/../private.h', '/downloads/%252e%252e/demo.h']) {
    const response = await request(external(url))
    assert.equal(response.status, 400, url)
    assert.deepEqual(await response.json(), { error: 'ATTACHMENT_SOURCE_NOT_ALLOWED' })
  }
  assert.equal(storage.mock.callCount(), beforeRejected)
  const redirect = await request(external(`${base}/redirect.txt`))
  assert.equal(redirect.status, 422)
  await redirect.text()
  assert.equal(storage.mock.callCount(), beforeRejected + 1)

  const before = storage.mock.callCount()
  for (const ext of ['step', 'stp', 'dwg', 'dxf', 'stl', 'iges', 'unknown']) {
    await page(register(`model.${ext}`, marker), 415, /不支持在线预览/)
  }
  await page(register('large.txt', 'fixture', { bytes: 1024 * 1024 + 1 }), 413, /超过预览限制/)
  await page('/api/resources/deadbeef-eeee-eeee-eeee-eeeeeeeeeeee', 404, /未找到/)
  assert.equal(storage.mock.callCount(), before)

  await page(register('bad.docx', marker), 422, /无法读取或解析/)
  await page(register('bad.zip', marker), 422, /无法读取或解析/)
  await page(register('bad.pdf', marker), 422, /无法读取或解析/)
  await page(register('not-text.txt', '\0binary'), 422, /无法读取或解析/)
  await page(register('large.docx', await word('w'.repeat(2 * 1024 * 1024))), 413, /超过预览限制/)
  await page(register('oversent.txt', marker, { bytes: 1 }), 413, /超过预览限制/)
  await page(register('mismatch.txt', marker, { sha256: '0'.repeat(64) }), 422, /无法读取或解析/)
  const lost = register('lost.txt', marker)
  objects.delete(`${base}/collab/${lost.split('/').pop()}`)
  await page(lost, 422, /无法读取或解析/)
  const download = await request(text)
  assert.equal(download.status, 302)
  assert.equal(download.headers.get('location'), `${base}/collab/${text.split('/').pop()}`)
})


await test('attachment links are recognized from their source or filename and only filename labels are renamed', () => {
  for (const href of ['/downloads/cache/file', '/docs/downloads/cache/file', '/api/resources/381aa7af-e4ac-4396-b9e4-000000000001', 'https://img.ruiyanrobot.com/no-extension', `${base}/opaque`, 'https://example.test/demo.H?token=1#code', 'https://example.test/model.STEP', '/old/1621Bhand_right.rar']) {
    assert.equal(isAttachmentLink(href, 'objects.invalid'), true, href)
  }
  for (const href of ['#section.txt', 'mailto:manual@example.txt', 'https://example.test/file?name=demo.h', 'https://img.ruiyanrobot.com.other.test/opaque', '/docs/chapter/']) assert.equal(isAttachmentLink(href, 'objects.invalid'), false, href)
  assert.equal(replacementLinkText('1621Bhand_right.rar', '新图纸.7z'), '新图纸.7z')
  assert.equal(replacementLinkText('点击下载右手图纸', '新图纸.7z'), '点击下载右手图纸')
  assert.equal(replacementLinkText('用户指南 v1.2', '新图纸.7z'), '用户指南 v1.2')
  const href = 'https://img.ruiyanrobot.com/legacy/source?value=a&b=c'
  const preview = new URL(attachmentPreviewUrl(href, 'demo.h'), 'https://workbench.invalid')
  assert.equal(preview.searchParams.get('url'), href)
  assert.equal(preview.searchParams.get('name'), 'demo.h')
})

await test('inline videos add one non-document widget after each containing paragraph or table', () => {
  const schema = new Schema({
    nodes: { doc: { content: 'block+' }, paragraph: { content: 'text*', group: 'block' }, text: {}, table: { content: 'row+', group: 'block' }, row: { content: 'cell+' }, cell: { content: 'paragraph' } },
    marks: { link: { attrs: { href: {} } } },
  })
  const href = 'https://img.ruiyanrobot.com/demo.mp4'
  const paragraph = () => schema.node('paragraph', null, schema.text('演示', [schema.mark('link', { href })]))
  const first = paragraph()
  const table = schema.node('table', null, schema.node('row', null, [schema.node('cell', null, paragraph()), schema.node('cell', null, paragraph())]))
  const doc = schema.node('doc', null, [first, table])
  const plugins = InlineVideoPreview.config.addProseMirrorPlugins()
  const state = EditorState.create({ doc, plugins })
  assert.deepEqual(videoPreviewKey.getState(state).decorations.find().map(widget => widget.from), [first.nodeSize, first.nodeSize + table.nodeSize])
  assert.deepEqual(state.doc.toJSON(), doc.toJSON())
})

await test('uploaded video blocks render native controls without changing their attachment identity', () => {
  const schema = editorSchema()
  const resourceId = '381aa7af-e4ac-4396-b9e4-000000000001'
  const type = schema.nodes.resourceBlock
  const block = type.create({ resourceId, kind: 'attachment', filename: 'demo.webm' })
  const [tag, , player] = type.spec.toDOM(block)
  assert.equal(tag, 'figure')
  assert.equal(player[0], 'video')
  assert.equal(player[1].src, `/api/resources/${resourceId}`)
  assert.equal(player[1].controls, 'controls')
  assert.equal(player[1].preload, 'metadata')
  assert.equal(player[1].playsinline, 'playsinline')
  const [, , caption] = type.spec.toDOM(type.create({ resourceId, kind: 'attachment', filename: 'demo.pdf' }))
  assert.equal(caption[0], 'figcaption')
})
