import { qetag } from '../resources/qetag.ts'
import { createHash } from 'node:crypto'
import type { RowDataPacket } from 'mysql2/promise'
import { localDownloadPath, publicObjectUrl } from '../../core/content/collab-paths.mjs'
import { pool } from './store.ts'
import { parseExcelPreview } from '../../core/content/excel-preview-data.mjs'
import { resource } from '../resources/storage.ts'

const limit = 10 * 1024 * 1024
const escape = (value: string) => String(value).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]!)
const utf8 = (bytes: Buffer) => bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer
const digest = (bytes: Buffer) => createHash('sha256').update(bytes).digest('hex')
type Spreadsheet = { name: string; download: string; load: () => Promise<ArrayBuffer> }
async function registeredLegacy(href: string): Promise<Spreadsheet | null> {
  const [[row]] = await pool.execute<RowDataPacket[]>(
    'SELECT filename,bytes,sha256 FROM collab_legacy_spreadsheets WHERE href=?', [href])
  if (!row) return null
  const size = Number(row.bytes), sha = String(row.sha256)
  if (href.startsWith('https://')) return { name: row.filename, download: href, load: () => objectBytes(href, size, sha) }
  const local = localDownloadPath(href)
  if (!local || local.digest !== sha) return null
  return { name: row.filename, download: new URL(href, process.env.COLLAB_PUBLIC_ORIGIN || 'https://www.ruirobot.cn').href, load: async () => {
    if (!Number.isSafeInteger(size) || size <= 0 || size > limit) throw Error('文件超过预览大小限制。')
    const [chunks] = await pool.execute<RowDataPacket[]>(
      'SELECT body FROM collab_publish_local_chunks WHERE digest=? ORDER BY part LIMIT 3', [sha])
    const bytes = Buffer.concat(chunks.map(chunk => chunk.body))
    if (bytes.length !== size || digest(bytes) !== sha) throw Error('文件与登记不符。')
    return utf8(bytes)
  } }
}
async function lookupSpreadsheet(href: string) {
  return /^\/api\/resources\/[a-f0-9-]{36}$/.test(href)
    ? registeredObject(href).catch(() => null)
    : registeredLegacy(href)
}
async function registeredObject(href: string) {
  const row = await resource(href.slice('/api/resources/'.length))
  if (!/\.xlsx$/i.test(row.filename)) return null
  const size = Number(row.bytes)
  const url = publicObjectUrl(process.env.COLLAB_QINIU_PUBLIC_BASE!, String(row.object_key))
  return { name: String(row.filename), download: href, load: () => objectBytes(url, size, String(row.sha256), String(row.qetag)) }
}
async function objectBytes(url: string, size: number, sha: string, etag?: string) {
  if (!Number.isSafeInteger(size) || size <= 0 || size > limit) throw Error('文件超过预览大小限制。')
  const response = await fetch(url, { signal: AbortSignal.timeout(12000), redirect: 'error' })
  if (!response.ok || !response.body) throw Error('原件暂不可读。')
  const reader = response.body.getReader(), chunks: Uint8Array[] = []
  let length = 0
  try {
    for (;;) {
      const { done, value } = await reader.read()
      if (done) break
      length += value.length
      if (length > size) throw Error('文件与登记不符。')
      chunks.push(value)
    }
  } finally { await reader.cancel().catch(() => {}) }
  const data = Buffer.concat(chunks)
  if (length !== size || (sha ? digest(data) !== sha : qetag(data) !== etag)) throw Error('文件与登记不符。')
  return utf8(data)
}

export async function spreadsheetPreview(href: string, lookup = lookupSpreadsheet) {
  const key = href.replace(/\?attname=[^&#]*$/, '')
  const object = await lookup(key)
  if (!object) return null
  const title = escape(object.name), original = escape(object.download)
  let contents: string
  try {
    const bytes = await object.load()
    const sheets = await parseExcelPreview(bytes)
    contents = `<nav aria-label="工作表">${sheets.map((sheet, i) => `<a href="#sheet-${i}">${escape(sheet.name)}</a>`).join(' ')}</nav>` + sheets.map((sheet, i) => {
      const spans = new Map<string, [number, number, typeof sheet.rows[number][number]]>(), covered = new Set<string>()
      for (const m of sheet.merges) {
        const rows = Array.from({ length: m.bottom - m.top + 1 }, (_, k) => m.top + k).filter(r => !sheet.hiddenRows[r])
        const cols = Array.from({ length: m.right - m.left + 1 }, (_, k) => m.left + k).filter(c => !sheet.hiddenColumns[c])
        if (!rows.length || !cols.length) continue
        for (const r of rows) for (const c of cols) covered.add(`${r}:${c}`)
        const start = `${rows[0]}:${cols[0]}`
        covered.delete(start)
        spans.set(start, [rows.length, cols.length, sheet.rows[m.top][m.left]])
      }
      return `<section id="sheet-${i}"><h2>${escape(sheet.name)}</h2>${sheet.formulaNotice ? '<p>包含公式；显示原文件保存的计算结果。</p>' : ''}<div class="sheet"><table><colgroup>${sheet.columns.map((col, c) => sheet.hiddenColumns[c] ? '' : `<col style="width:${Math.round(col)}px">`).join('')}</colgroup><tbody>${sheet.rows.map((row, r) => sheet.hiddenRows[r] ? '' : `<tr>${row.map((cell, c) => {
        if (sheet.hiddenColumns[c] || covered.has(`${r}:${c}`)) return ''
        const [rs, cs, value] = spans.get(`${r}:${c}`) ?? [1, 1, cell]
        return `<td rowspan="${rs}" colspan="${cs}" style="text-align:${value.alignment};${value.bold ? 'font-weight:bold;' : ''}${value.background ? `background:${value.background};` : ''}">${escape(value.text)}</td>`
      }).join('')}</tr>`).join('')}</tbody></table></div></section>`
    }).join('')
  } catch { contents = '<p role="status">暂时无法预览此工作表，请下载原件查看。</p>' }
  return `<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title} · 工作表预览</title><style>body{font:15px/1.5 system-ui,sans-serif;margin:24px;background:#fcfcfa;color:#202323}nav a{margin-right:1em}.sheet{overflow:auto;max-height:75vh}table{border-collapse:collapse}td{border:1px solid #ddd;padding:4px 8px;white-space:pre-wrap;min-width:35px}</style><h1>${title}</h1><p><a href="${original}" download>下载原件</a></p>${contents}</html>`
}
