export const escapeHtml = value => String(value).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch])
export class PreviewLimit extends Error {}

const encodings = ['auto', 'utf-8', 'gb18030', 'utf-16le', 'utf-16be']
export const selectedEncoding = value => encodings.includes(value) ? value : 'auto'
export function decodePreview(bytes, encoding) {
  const candidates = encoding !== 'auto' ? [encoding] : bytes[0] === 0xff && bytes[1] === 0xfe ? ['utf-16le']
    : bytes[0] === 0xfe && bytes[1] === 0xff ? ['utf-16be'] : ['utf-8', 'gb18030']
  for (const candidate of candidates) {
    try {
      const text = new TextDecoder(candidate, { fatal: true }).decode(bytes)
      // Reject binary control bytes while allowing the whitespace found in text files.
      // oxlint-disable-next-line no-control-regex
      if (!/[\u0000-\u0008\u000e-\u001f]/u.test(text)) return { text, encoding: candidate }
    } catch { /* Try the next candidate in auto mode. */ }
  }
  return null
}

export const coloredLines = lines => lines.map(line => `<span class="code-line">${line}</span>`).join('\n')
export function encodingControls(encoding, source, result) {
  return `<form class="controls" method="get">${source ? Object.entries(source).map(([key, value]) =>
    `<input type="hidden" name="${escapeHtml(key)}" value="${escapeHtml(value)}">`).join('') : ''}<label>字符编码 <select name="encoding">${encodings.map(value =>
    `<option value="${value}"${value === encoding ? ' selected' : ''}>${value === 'auto' ? '自动' : value.toUpperCase()}</option>`).join('')}</select></label> <button type="submit">应用</button>${result ? ` <span>当前：${result.toUpperCase()}</span> <button type="button" id="copy">复制全部</button> <output id="copy-status" aria-live="polite"></output>` : ''}</form>`
}

const style = `body{font:16px system-ui,sans-serif;margin:1.5rem;color:#182534}h1{overflow-wrap:anywhere}a{color:#1753a2}table{border-collapse:collapse}th,td{border:1px solid #c7cdd1;padding:.35rem;white-space:pre-wrap;text-align:left}section{overflow:auto}td,li{overflow-wrap:anywhere}.controls{margin-block:1rem}button,select{font:inherit}video{display:block;width:min(100%,960px);max-height:75vh;background:#171c24}iframe{width:100%;height:75vh;border:1px solid #c7cdd1}pre{overflow:auto;background:#f5f7fa;padding:.75rem;tab-size:4;counter-reset:line}.code-line::before{counter-increment:line;content:counter(line);display:inline-block;min-width:4ch;text-align:right;padding-right:1ch;margin-right:1ch;border-right:1px solid #c7cdd1;color:#556275;user-select:none}`
const copy = `document.getElementById('copy')?.addEventListener('click', async () => {
  const code = document.getElementById('preview-text');
  const full = document.getElementById('full-text');
  const status = document.getElementById('copy-status');
  try {
    await navigator.clipboard.writeText(full ? full.value : code.textContent);
    status.textContent = '已复制';
  } catch {
    const input = document.createElement('textarea');
    input.value = full ? full.value : code.textContent;
    document.body.append(input);
    input.select();
    if (document.execCommand('copy')) { input.remove(); status.textContent = '已复制'; }
    else status.textContent = '请手动复制已选文字';
  }
});`

export function previewPage(name, download, contents, nonce) {
  return `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escapeHtml(name)}</title><style>${style}</style></head><body><main><h1>${escapeHtml(name)}</h1><p><a href="${escapeHtml(download)}">下载原件</a></p>${contents}</main><script nonce="${nonce}">${copy}</script></body></html>`
}
