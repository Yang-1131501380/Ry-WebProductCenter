import { readFile, stat } from 'node:fs/promises'
import { parentPort, workerData } from 'node:worker_threads'
import { TEXT_LIMIT, XLSX_LIMIT } from '../../core/content/file-support.mjs'
import { PREVIEW_DATA_VERSION, PREVIEW_DATA_LIMIT, validatePreviewData } from '../../core/content/file-preview-data.mjs'

try {
  const { filename, kind, sha256 } = workerData
  const limit = kind === 'text' ? TEXT_LIMIT : XLSX_LIMIT
  if ((await stat(filename)).size > limit) throw new Error('文件超过预览大小限制，请下载原文件查看。')
  const bytes = await readFile(filename)
  if (bytes.length > limit) throw new Error('文件超过预览大小限制，请下载原文件查看。')
  const data = { version: PREVIEW_DATA_VERSION, kind, sourceSha256: sha256 }
  if (kind === 'text') data.bytes = bytes.toString('base64')
  else {
    const { parseExcelPreview } = await import('../../core/content/excel-preview-data.mjs')
    data.sheets = await parseExcelPreview(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength))
  }
  validatePreviewData(data)
  if (Buffer.byteLength(JSON.stringify(data)) > PREVIEW_DATA_LIMIT) throw new Error('预览数据较大，请下载原文件查看。')
  parentPort.postMessage({ data })
} catch (error) {
  parentPort.postMessage({ error: /下载原文件/.test(error.message) ? error.message : '无法生成内容预览，请下载原文件查看。' })
}
