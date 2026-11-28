import { parseExcelPreview } from '../../core/content/excel-preview-data.mjs'
import { validatePreviewData } from '../../core/content/file-preview-data.mjs'

self.onmessage = async (event: MessageEvent<{ bytes: ArrayBuffer; prepared: boolean; sha256?: string }>) => {
  try {
    const { bytes, prepared, sha256 } = event.data
    const data = prepared ? validatePreviewData(JSON.parse(new TextDecoder().decode(bytes)), { kind: 'xlsx', sha256 }) : null
    if (data?.error) throw new Error(data.error)
    const sheets = data ? data.sheets : await parseExcelPreview(bytes)
    self.postMessage({ sheets })
  } catch (reason) {
    const message = reason instanceof Error ? reason.message : ''
    self.postMessage({ error: /下载原文件/.test(message) ? message : '表格暂时无法预览，请下载原文件查看。' })
  }
}
