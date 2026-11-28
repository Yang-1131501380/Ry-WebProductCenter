import { checkOfficeArchive } from './office-archive'

export async function readLimited(url: string, limit: number, signal: AbortSignal): Promise<Uint8Array> {
  const response = await fetch(url, { signal, credentials: 'same-origin' })
  if (!response.ok) throw new Error(`读取失败（HTTP ${response.status}），请确认文件存在并重新构建站点。`)
  const length = Number(response.headers.get('content-length'))
  if (Number.isFinite(length) && length > limit) {
    await response.body?.cancel()
    throw new Error('文件超过预览大小限制，请下载原文件。')
  }
  if (!response.body) throw new Error('当前浏览器不支持流式读取，请下载原文件或使用新版浏览器。')
  const reader = response.body.getReader()
  const chunks: Uint8Array[] = []
  let size = 0
  try {
    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      size += value.byteLength
      if (size > limit) {
        await reader.cancel()
        throw new Error('文件超过预览大小限制，请下载原文件。')
      }
      chunks.push(value)
    }
  } finally { reader.releaseLock() }
  const bytes = new Uint8Array(size)
  let offset = 0
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength }
  return bytes
}

export function decodeText(bytes: Uint8Array, selection: string) {
  let encoding = selection
  if (encoding === 'auto') {
    if (bytes[0] === 0xff && bytes[1] === 0xfe) encoding = 'utf-16le'
    else if (bytes[0] === 0xfe && bytes[1] === 0xff) encoding = 'utf-16be'
    else encoding = 'utf-8'
  }
  let text: string
  try { text = new TextDecoder(encoding, { fatal: true }).decode(bytes) } catch {
    throw new Error(`无法按 ${encoding.toUpperCase()} 解码。请尝试 GB18030 或 UTF-16，或下载原文件。`)
  }
  if (/\u0000|[\u0001-\u0008\u000e-\u001f]/.test(text)) throw new Error('内容含异常控制字符，可能是二进制文件或编码不匹配。请更换编码或下载原文件。')
  return { text, encoding }
}

export async function renderWord(bytes: Uint8Array): Promise<{ html: string; pageWidth: number }> {
  checkOfficeArchive(bytes)
  const { renderAsync } = await import('docx-preview')
  // 文档渲染到无浏览上下文的离屏文档；样式从不插入主站点。
  const detached = document.implementation.createHTMLDocument('Word preview')
  const content = detached.createElement('div')
  const styles = detached.createElement('div')
  await renderAsync(bytes, content, styles, {
    className: 'ry-docx', inWrapper: true,
    useBase64URL: true, renderAltChunks: false,
    renderComments: false, renderChanges: false,
    ignoreLastRenderedPageBreak: false,
    renderHeaders: true, renderFooters: true
  })
  const widths = Array.from(content.querySelectorAll<HTMLElement>('section.ry-docx')).map((page) => {
    const width = page.style.width
    const value = parseFloat(width)
    return width.endsWith('pt') ? value * 4 / 3 : width.endsWith('in') ? value * 96 : width.endsWith('cm') ? value * 96 / 2.54 : value
  }).filter(Number.isFinite)
  for (const root of [content, styles]) {
    root.querySelectorAll('script,iframe,object,embed,link,meta,base,form,input,button,textarea,foreignObject,animate,set').forEach((element) => element.remove())
    for (const element of root.querySelectorAll('*')) {
      for (const attribute of Array.from(element.attributes)) {
        const name = attribute.name.toLowerCase()
        if (name.startsWith('on') || ['srcdoc', 'srcset', 'action', 'formaction', 'target', 'download'].includes(name)) element.removeAttribute(attribute.name)
        if (['src', 'href', 'xlink:href'].includes(name) && !/^(?:data:|#)/i.test(attribute.value)) element.removeAttribute(attribute.name)
      }
      // 不执行、打开文档中的链接；保留链接文字与样式。
      if (element.tagName.toLowerCase() === 'a') element.removeAttribute('href')
    }
  }
  const html = '<!doctype html><html><head><meta charset="utf-8">' +
    '<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; script-src \'none\'; connect-src \'none\'; img-src data:; font-src data:; style-src \'unsafe-inline\'; base-uri \'none\'; form-action \'none\'">' +
    '<meta name="viewport" content="width=device-width, initial-scale=1">' +
    styles.innerHTML + '<style>html,body{margin:0;background:#f3f4f6;color:#111}body{overflow:auto}.ry-word-view{--word-scale:1;zoom:var(--word-scale);min-width:max-content}.ry-docx-wrapper{padding:16px!important}section.ry-docx{margin-bottom:16px!important}a{pointer-events:none}</style>' +
    '</head><body><div class="ry-word-view">' + content.innerHTML + '</div></body></html>'
  return { html, pageWidth: Math.max(1, ...widths, widths.length ? 0 : 816) + 32 }
}

// 只翻译预览运行提示，不改原始文件名、目录名和单元格内容。
export function previewMessage(message: string, english: boolean) {
  if (!english || !/[\u3400-\u9fff]/.test(message)) return message
  if (/代码高亮/.test(message)) return /超时/.test(message)
    ? 'Syntax highlighting timed out. Plain text is shown; copying and downloading remain available.'
    : 'Syntax highlighting is unavailable. Plain text is shown; copying and downloading remain available.'
  if (/解码|编码|控制字符/.test(message)) return 'The selected encoding cannot display this file. Try another encoding or download the original.'
  if (/加密|密码/.test(message)) return 'Encrypted content cannot be previewed. Download the original and open it with the required password.'
  if (/超时|时间较长|耗时/.test(message)) return 'Preview timed out. Retry or download the original file.'
  if (/取消/.test(message)) return 'Preview cancelled. Reopen the preview or download the original file.'
  if (/超过|上限|限制|较大|过大|较多|过长/.test(message)) return 'This file exceeds the online preview limits. Download the original to view it.'
  if (/损坏|无效|不匹配|无法识别|不完整/.test(message)) return 'The preview data is invalid or the file format is unsupported. Download the original to view it.'
  return 'Preview unavailable. Retry or download the original file.'
}
