import { qetag } from './qetag.ts'
import { createHash, randomBytes } from 'node:crypto'
import { mkdtemp, rm, rmdir, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { extname, join } from 'node:path'
import { Worker } from 'node:worker_threads'
import type { ServerResponse } from 'node:http'
import { publicObjectUrl } from '../../core/content/collab-paths.mjs'
import { TEXT_LIMIT, TEXT_LINE_LIMIT, DOCX_LIMIT, formatBytes } from '../../core/content/file-support.mjs'
import { readArchiveIndex } from '../../site/build/archive-index.mjs'
import { coloredLines, decodePreview, encodingControls, escapeHtml, previewPage, PreviewLimit, selectedEncoding } from './preview-render.mjs'
import { attachmentFormat } from './attachment-links.ts'

export interface Registration {
  filename: string
  bytes: number
  object_key: string
  sha256: string
  qetag?: string
}

const mib = 1024 * 1024
const sizeLimits: Record<string, number> = { text: TEXT_LIMIT, docx: DOCX_LIMIT, xlsx: 10 * mib, pdf: 20 * mib, archive: 20 * mib }
let active = 0

async function readObject(url: string, limit: number, signal: AbortSignal) {
  const reply = await fetch(url, { redirect: 'error', signal: AbortSignal.any([signal, AbortSignal.timeout(12_000)]) })
  if (!reply.ok || !reply.body) {
    await reply.body?.cancel()
    throw Error('Object unavailable')
  }
  const reader = reply.body.getReader(), data = Buffer.alloc(limit)
  let length = 0
  try {
    for (;;) {
      const { done, value } = await reader.read()
      if (done) break
      if (value.length > limit - length) throw new PreviewLimit()
      data.set(value, length)
      length += value.length
    }
  } finally { await reader.cancel().catch(() => {}) }
  return data.subarray(0, length)
}

async function readRegistered(row: Registration, limit: number, signal: AbortSignal) {
  const size = row.bytes
  if (size > limit) throw new PreviewLimit()
  if (!Number.isSafeInteger(size) || size < 0) throw Error('Invalid size')
  const url = publicObjectUrl(process.env.COLLAB_QINIU_PUBLIC_BASE || 'https://img.ruiyanrobot.com', row.object_key)
  const data = await readObject(url, size, signal)
  if (data.length !== size || (row.sha256 ? createHash('sha256').update(data).digest('hex') !== row.sha256 : qetag(data) !== row.qetag)) {
    throw Error('Object mismatch')
  }
  return data
}

function renderInWorker(filename: string, workerData: unknown, signal: AbortSignal): Promise<string> {
  return new Promise((resolve, reject) => {
    signal.throwIfAborted()
    const worker = new Worker(new URL(filename, import.meta.url), {
      workerData, resourceLimits: { maxOldGenerationSizeMb: 128 },
    })
    let settled = false
    async function finish(error: Error | null, html?: string) {
      if (settled) return
      settled = true
      clearTimeout(timer)
      signal.removeEventListener('abort', abort)
      await worker.terminate().catch(() => {})
      if (error) reject(error)
      else if (html !== undefined) resolve(html)
      else reject(Error('Preview renderer failed'))
    }
    const abort = () => { void finish(new PreviewLimit()) }
    const timer = setTimeout(abort, 8000)
    signal.addEventListener('abort', abort, { once: true })
    worker.once('message', (result: { html?: string; limit?: boolean }) => {
      void finish(result.html !== undefined ? null : result.limit ? new PreviewLimit() : Error('Preview renderer failed'), result.html)
    })
    worker.once('error', error => { void finish(error) })
    worker.once('exit', () => { void finish(Error('Preview renderer stopped')) })
  })
}

async function archiveListing(bytes: Buffer, filename: string, signal: AbortSignal) {
  const directory = await mkdtemp(join(tmpdir(), 'collab-preview-'))
  const file = join(directory, `archive${extname(filename).toLowerCase()}`)
  try {
    await writeFile(file, bytes, { signal })
    const index = await readArchiveIndex(file, { timeout: 8000, signal })
    if (index.error) {
      if (/目录过大|目录项较多|读取超时/.test(index.error)) throw new PreviewLimit()
      throw Error('Invalid archive')
    }
    const items = index.entries.slice(0, 500).map(entry => `<tr><td>${escapeHtml(entry.path)}</td><td>${entry.kind === 'directory' ? '目录' : '文件'}</td><td>${entry.kind === 'directory' ? '—' : formatBytes(entry.size)}</td></tr>`).join('')
    return `<h2>压缩包目录</h2><p>总大小 ${formatBytes(bytes.length)} · 共 ${index.entries.length} 项${index.entries.length > 500 ? '，显示前 500 项' : ''}；仅列出目录，不解包。</p><section><table><thead><tr><th>路径</th><th>类型</th><th>大小</th></tr></thead><tbody>${items}</tbody></table></section>`
  } finally {
    await rm(file, { force: true })
    await rmdir(directory)
  }
}

async function textPreview(bytes: Buffer, language: string | undefined, encoding: string, source: Record<string, string> | undefined, signal: AbortSignal) {
  const decoded = decodePreview(bytes, encoding)
  const controls = encodingControls(encoding, source, decoded?.encoding)
  if (!decoded) return { status: 422, html: `${controls}<p>暂时无法读取或解析此文件；请切换字符编码或下载原件。</p>` }
  const text = decoded.text.replace(/\r\n?/g, '\n')
  const lines = text.split('\n', TEXT_LINE_LIMIT + 1)
  const truncated = lines.length > TEXT_LINE_LIMIT
  if (truncated) lines.pop()
  let colored: string | undefined
  if (language && language !== 'text' && text.length <= 128 * 1024) {
    colored = await renderInWorker('./preview-code.worker.mjs', { code: lines.join('\n'), language }, signal).catch(() => undefined)
  }
  const tail = truncated ? `<p>只显示前 ${TEXT_LINE_LIMIT} 行；复制全部仍可获取完整文本。</p><textarea id="full-text" hidden>\n${escapeHtml(text)}</textarea>` : ''
  return { status: 200, html: `${controls}<pre><code id="preview-text">${colored ?? coloredLines(lines.map(escapeHtml))}</code></pre>${tail}` }
}

const headers = {
  'Cache-Control': 'no-store',
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
  'Cross-Origin-Resource-Policy': 'same-origin',
}

type Source = { name: string; load: (limit: number, signal: AbortSignal) => Promise<Buffer> }
type PageWriter = (status: number, contents: string) => void

function isValidPdf(bytes: Buffer): boolean {
  const head = bytes.subarray(0, 16).toString('latin1')
  const tail = bytes.subarray(-1024).toString('latin1')
  return /^%PDF-(?:1\.[0-7]|2\.0)[\r\n]/.test(head) && /%%EOF[ \t\r\n]*$/.test(tail)
}

async function renderLoadedPreview(
  res: ServerResponse,
  page: PageWriter,
  format: ReturnType<typeof attachmentFormat>,
  name: string,
  bytes: Buffer,
  pdfUrl: string,
  pdfFile: boolean,
  params: URLSearchParams,
  formSource: Record<string, string> | undefined,
  signal: AbortSignal,
) {
  const { kind } = format
  if (kind === 'pdf') {
    if (!isValidPdf(bytes)) throw Error('Invalid PDF')
    if (!pdfFile) {
      page(200, `<iframe src="${escapeHtml(pdfUrl)}" title="PDF 在线预览"></iframe><p><a href="${escapeHtml(pdfUrl)}" target="_blank" rel="noopener noreferrer">在浏览器中查看 PDF</a></p>`)
      return
    }
    res.writeHead(200, {
      ...headers,
      'Content-Security-Policy': "default-src 'none'; frame-ancestors 'self'",
      'Content-Type': 'application/pdf',
      'Content-Disposition': 'inline',
      'Content-Length': bytes.length,
    }).end(bytes)
    return
  }
  if (kind === 'docx' || kind === 'xlsx') {
    page(200, await renderInWorker('./preview-office.worker.mjs', { bytes, kind }, signal))
    return
  }
  if (kind === 'archive') {
    page(200, await archiveListing(bytes, name, signal))
    return
  }
  const text = await textPreview(bytes, format.language, selectedEncoding(params.get('encoding')), formSource, signal)
  page(text.status, text.html)
}

async function servePreview(res: ServerResponse, download: string, pdfUrl: string, params: URLSearchParams, resolve: () => Promise<Source | null>, formSource?: Record<string, string>) {
  const pdfFile = params.get('view') === 'pdf'
  let name = '附件预览'
  const nonce = randomBytes(16).toString('base64')
  const page: PageWriter = (status, contents) => {
    res.writeHead(status, {
      ...headers,
      'Content-Type': 'text/html; charset=utf-8',
      'Content-Security-Policy': `default-src 'none'; style-src 'unsafe-inline'; script-src 'nonce-${nonce}'; media-src 'self' https:; frame-src 'self'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'`,
    }).end(previewPage(name, download, contents, nonce))
  }
  if (active >= 2) {
    page(503, '<p>预览服务正忙，请稍后重试。</p>')
    return
  }
  active++
  const cancel = new AbortController()
  const abort = () => cancel.abort()
  res.once('close', abort)
  const sent = new Promise<void>(resolveSent => {
    const done = () => { res.off('finish', done); res.off('close', done); resolveSent() }
    res.once('finish', done)
    res.once('close', done)
  })
  try {
    const source = await resolve()
    if (!source) { page(404, '<p>未找到该附件。</p>'); return }
    name = source.name
    const format = attachmentFormat(name), { kind } = format
    if (pdfFile && kind !== 'pdf') { page(415, '<p>此文件格式不支持在线预览。</p>'); return }
    if (kind === 'video') {
      page(200, `<video controls preload="metadata" playsinline src="${escapeHtml(download)}">浏览器不支持此视频，请下载原件。</video>`)
      return
    }
    if (!Object.hasOwn(sizeLimits, kind)) { page(415, '<p>此文件格式不支持在线预览。</p>'); return }
    const bytes = await source.load(sizeLimits[kind], cancel.signal)
    await renderLoadedPreview(res, page, format, name, bytes, pdfUrl, pdfFile, params, formSource, cancel.signal)
  } catch (error) {
    if (res.destroyed) return
    if (error instanceof PreviewLimit) page(413, '<p>文件大小或内容复杂度超过预览限制。</p>')
    else page(422, '<p>暂时无法读取或解析此文件，请下载原件查看。</p>')
  } finally {
    await sent
    res.off('close', abort)
    active--
  }
}

export function attachmentPreview(res: ServerResponse, id: string, pdfFile: boolean, lookup: (id: string) => Promise<Registration | null>, params: URLSearchParams) {
  const download = `/api/resources/${id}`
  const options = new URLSearchParams(params)
  if (pdfFile) options.set('view', 'pdf')
  return servePreview(res, download, `${download}/preview/pdf`, options, async () => {
    const row = await lookup(id)
    return row && { name: row.filename, load: (limit, signal) => readRegistered(row, limit, signal) }
  })
}

export function externalAttachmentPreview(res: ServerResponse, source: { href: string; filename: string }, params: URLSearchParams, local?: (limit: number) => Promise<Buffer | null>) {
  const hint = params.get('name')?.trim() || ''
  const name = attachmentFormat(source.filename).kind !== 'binary' || !hint || hint.length > 255 ? source.filename || '附件预览' : hint
  const fields = { url: params.get('url') || '', ...(hint && hint.length <= 255 ? { name: hint } : {}) }
  const pdfUrl = `/api/preview?${new URLSearchParams({ ...fields, view: 'pdf' })}`
  return servePreview(res, source.href, pdfUrl, params, () => Promise.resolve({ name, load: async (limit, signal) => await local?.(limit) ?? readObject(source.href, limit, signal) }), fields)
}
