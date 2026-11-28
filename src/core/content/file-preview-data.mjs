import { TEXT_LIMIT } from './file-support.mjs'

export const PREVIEW_DATA_VERSION = 2
export const PREVIEW_DATA_LIMIT = 8 * 1024 * 1024
export const PREVIEW_ROW_LIMIT = 20000
export const PREVIEW_COLUMN_LIMIT = 128
export const PREVIEW_CELL_LIMIT = 200000
export const ARCHIVE_DATA_LIMIT = 32 * 1024 * 1024
export const ARCHIVE_ENTRY_LIMIT = 50000
const integer = value => Number.isSafeInteger(value) && value >= 0
const fail = () => { throw new Error('预览数据无效或超过限制，请下载原文件查看。') }

// 生成端、浏览器 Worker 与只读产物校验共用协议和解析上限。
export function validatePreviewData(data, { kind = data?.kind, sha256 = data?.sourceSha256 } = {}) {
  if (!data || data.version !== PREVIEW_DATA_VERSION || !['text', 'xlsx'].includes(kind) || data.kind !== kind || !/^[a-f0-9]{64}$/.test(data.sourceSha256) || data.sourceSha256 !== sha256) fail()
  if (data.error !== undefined) {
    if (typeof data.error !== 'string' || !data.error || data.error.length > 1000 || data.bytes !== undefined || data.sheets !== undefined) fail()
    return data
  }
  if (kind === 'text') {
    if (typeof data.bytes !== 'string' || data.bytes.length > 4 * Math.ceil(TEXT_LIMIT / 3) || data.bytes.length % 4 !== 0 || !/^[A-Za-z0-9+/]*={0,2}$/.test(data.bytes)) fail()
    const padding = data.bytes.endsWith('==') ? 2 : data.bytes.endsWith('=') ? 1 : 0
    if (data.bytes.length / 4 * 3 - padding > TEXT_LIMIT) fail()
    return data
  }
  if (!Array.isArray(data.sheets) || !data.sheets.length || data.sheets.length > 100) fail()
  let cells = 0
  for (const sheet of data.sheets) {
    if (!sheet || typeof sheet.name !== 'string' || !Array.isArray(sheet.rows) || !Array.isArray(sheet.columns)) fail()
    const height = sheet.rows.length, width = sheet.columns.length
    cells += height * width
    if (height > PREVIEW_ROW_LIMIT || width > PREVIEW_COLUMN_LIMIT || cells > PREVIEW_CELL_LIMIT) fail()
    if (!sheet.columns.every(value => Number.isFinite(value) && value > 0) || !Array.isArray(sheet.rowHeights) || sheet.rowHeights.length !== height || !sheet.rowHeights.every(value => Number.isFinite(value) && value >= 0)) fail()
    for (const [key, length] of [['hiddenColumns', width], ['hiddenRows', height]]) {
      if (!Array.isArray(sheet[key]) || sheet[key].length !== length || !sheet[key].every(value => typeof value === 'boolean')) fail()
    }
    for (const row of sheet.rows) if (!Array.isArray(row) || row.length !== width || row.some(cell => !cell || typeof cell.text !== 'string' || (cell.runs !== undefined && (!Array.isArray(cell.runs) || cell.runs.some(run => !run || typeof run.text !== 'string'))))) fail()
    if (!Array.isArray(sheet.merges) || sheet.merges.length > PREVIEW_CELL_LIMIT) fail()
    for (const range of sheet.merges) if (!range || !['top', 'left', 'bottom', 'right'].every(key => integer(range[key])) || range.bottom < range.top || range.right < range.left || range.bottom >= height || range.right >= width) fail()
  }
  return data
}

export function validateArchiveIndex(index) {
  if (!index || index.version !== 1 || !Array.isArray(index.entries) || index.entries.length > ARCHIVE_ENTRY_LIMIT) fail()
  if (index.error !== undefined && (typeof index.error !== 'string' || !index.error || index.error.length > 1000 || index.entries.length)) fail()
  const seen = new Map()
  for (const entry of index.entries) {
    if (!entry || typeof entry.path !== 'string' || entry.path.length > 1024 || entry.path.includes('\\') || entry.path.split('/').some(part => !part || part === '.' || part === '..' || /[:\u0000-\u001f\u007f]/.test(part)) || Object.keys(entry).some(key => !['path', 'kind', 'size'].includes(key)) || !['file', 'directory'].includes(entry.kind) || (entry.kind === 'directory' ? entry.size !== null : !integer(entry.size)) || seen.has(entry.path)) fail()
    seen.set(entry.path, entry.kind)
  }
  for (const entry of index.entries) {
    const parts = entry.path.split('/')
    for (let depth = 1; depth < parts.length; depth++) if (seen.get(parts.slice(0, depth).join('/')) !== 'directory') fail()
  }
  return index
}
