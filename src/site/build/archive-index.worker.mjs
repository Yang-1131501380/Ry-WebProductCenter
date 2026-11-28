import path from 'node:path'
import { parentPort, workerData } from 'node:worker_threads'
import SevenZip from '7z-wasm'
import { parseArchiveListing } from './archive-index.mjs'
import { ARCHIVE_DATA_LIMIT } from '../../core/content/file-preview-data.mjs'

try {
  const output = []
  const errors = []
  let outputLength = 0
  const sevenZip = await SevenZip({
    print: line => {
      outputLength += line.length
      if (outputLength > ARCHIVE_DATA_LIMIT) throw new Error('压缩包目录过大，请下载原文件查看。')
      output.push(line)
    },
    printErr: line => {
      outputLength += line.length
      if (outputLength > ARCHIVE_DATA_LIMIT) throw new Error('压缩包目录过大，请下载原文件查看。')
      errors.push(line)
    },
    stdin: () => null
  })
  sevenZip.FS.mkdir('/archives')
  sevenZip.FS.mount(sevenZip.NODEFS, { root: path.dirname(workerData.filename) }, '/archives')
  const status = sevenZip.callMain(['l', '-slt', '-ba', '-bd', '-bsp0', '-sccUTF-8', '-p-', '--', `/archives/${path.basename(workerData.filename)}`])
  if (status !== 0) {
    const encrypted = /password|encrypted/i.test([...errors, ...output].join('\n'))
    throw new Error(encrypted ? '压缩包目录已加密，请下载原文件后输入密码查看。' : '压缩包损坏或格式不受支持，请下载原文件查看。')
  }
  const index = parseArchiveListing(output.join('\n'))
  if (Buffer.byteLength(JSON.stringify(index)) > ARCHIVE_DATA_LIMIT) throw new Error('压缩包目录过大，请下载原文件查看。')
  parentPort.postMessage({ index })
} catch (error) {
  parentPort.postMessage({ error: error.message })
}
