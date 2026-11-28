// 读取 ZIP 目录而不解压，避免常见压缩炸弹及不可支持的大包进入 Office 解析器。
export function checkOfficeArchive(bytes) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  let end = -1
  for (let i = bytes.length - 22; i >= Math.max(0, bytes.length - 65557); i--) {
    if (view.getUint32(i, true) === 0x06054b50 && i + 22 + view.getUint16(i + 20, true) === bytes.length) { end = i; break }
  }
  if (end < 0) throw new Error('不是有效的 Office 文件，或文件已损坏。请下载后用 Office/WPS 打开。')
  const count = view.getUint16(end + 10, true)
  const directorySize = view.getUint32(end + 12, true)
  let offset = view.getUint32(end + 16, true)
  if (view.getUint16(end + 4, true) || view.getUint16(end + 6, true) || count > 5000 || offset + directorySize > end) throw new Error('文档压缩结构过大或不受支持，请下载原文件。')
  let total = 0
  for (let i = 0; i < count; i++) {
    if (offset + 46 > end || view.getUint32(offset, true) !== 0x02014b50) throw new Error('Office 压缩目录损坏，请下载原文件。')
    if (view.getUint16(offset + 8, true) & 1) throw new Error('不支持加密文档预览，请下载后使用 Office/WPS 打开。')
    total += view.getUint32(offset + 24, true)
    if (total > 100 * 1024 * 1024) throw new Error('文档解压后超过 100 MB，已停止预览。原文件仍可下载。')
    offset += 46 + view.getUint16(offset + 28, true) + view.getUint16(offset + 30, true) + view.getUint16(offset + 32, true)
    if (offset > end) throw new Error('Office 压缩目录损坏，请下载原文件。')
  }
}
