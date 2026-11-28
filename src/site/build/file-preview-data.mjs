import { Worker } from 'node:worker_threads'
import { PREVIEW_DATA_VERSION } from '../../core/content/file-preview-data.mjs'

export const hasContentPreview = file => file.resourceDelivery?.delivery === 'qiniu' && ['text', 'xlsx'].includes(file.kind)
export const hasArchivePreview = file => file.kind === 'archive' && (!file.resourceDelivery || ['local', 'qiniu'].includes(file.resourceDelivery.delivery))
export const previewDataUrl = file => '/assets/previews/' + file.sha256 + '.' + file.kind + '.json'

// 只读取正式原件，重型解析在可终止 Worker 中执行，不把原始 Office 或压缩包复制到公开目录。
export async function readFilePreviewData(filename, file, { timeout = 30000, signal } = {}) {
  const failure = error => ({ version: PREVIEW_DATA_VERSION, kind: file.kind, sourceSha256: file.sha256, error })
  if (signal?.aborted) return failure('预览生成已取消，请下载原文件查看。')
  return new Promise(resolve => {
    const worker = new Worker(new URL('./file-preview-data.worker.mjs', import.meta.url), { workerData: { filename, kind: file.kind, sha256: file.sha256 } })
    let settled = false
    const finish = data => {
      if (settled) return
      settled = true
      clearTimeout(timer)
      signal?.removeEventListener('abort', cancel)
      void worker.terminate()
      resolve(data)
    }
    const cancel = () => finish(failure('预览生成已取消，请下载原文件查看。'))
    const timer = setTimeout(() => finish(failure('预览生成超时，请下载原文件查看。')), timeout)
    signal?.addEventListener('abort', cancel, { once: true })
    worker.once('message', message => finish(message.data ?? failure(message.error)))
    worker.once('error', () => finish(failure('无法生成内容预览，请下载原文件查看。')))
    worker.once('exit', () => finish(failure('预览解析进程退出，请下载原文件查看。')))
  })
}
