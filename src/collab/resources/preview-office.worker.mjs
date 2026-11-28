import { Readable } from 'node:stream'
import { parentPort, workerData } from 'node:worker_threads'
import JSZip from 'jszip'
import { load } from 'cheerio'
import { checkOfficeArchive } from '../../core/content/office-archive.mjs'
import { parseExcelPreview } from '../../core/content/excel-preview-data.mjs'
import { escapeHtml, PreviewLimit } from './preview-render.mjs'

const mib = 1024 * 1024
const outputLimit = 4 * mib

async function docxHtml(zip) {
  const file = zip.file('word/document.xml')
  if (!file || !zip.file('[Content_Types].xml')) throw Error('Invalid document')
  const chunks = []
  let length = 0
  for await (const chunk of new Readable().wrap(file.nodeStream())) {
    length += chunk.length
    if (length > 2 * mib) throw new PreviewLimit()
    chunks.push(chunk)
  }
  const xml = new TextDecoder('utf-8', { fatal: true }).decode(Buffer.concat(chunks))
  const $ = load(xml, { xml: true })
  const body = $('w\\:document > w\\:body')
  if (body.length !== 1) throw Error('Missing document body')
  const text = body.find('w\\:p').toArray().map(p => $(p).find('w\\:t').toArray().map(t => $(t).text()).join('')).join('\n')
  if (text.length > outputLimit / 6) throw new PreviewLimit()
  return `<h2>Word 正文</h2><p>只显示正文文字；排版、图片及批注请下载原件查看。</p><pre>${escapeHtml(text)}</pre>`
}

async function checkInflatedWorkbookSize(zip) {
  // Check actual inflated bytes before ExcelJS and its compatibility pass read the workbook.
  // OOXML's declared ZIP sizes alone do not bound real output.
  let total = 0
  for (const file of Object.values(zip.files)) {
    if (file.dir) continue
    let length = 0
    for await (const chunk of new Readable().wrap(file.nodeStream())) {
      length += chunk.length
      total += chunk.length
      if (length > 8 * mib || total > 32 * mib) throw new PreviewLimit()
    }
  }
}

async function xlsxHtml(zip, bytes) {
  await checkInflatedWorkbookSize(zip)
  if (!zip.file('[Content_Types].xml') || !zip.file('xl/workbook.xml')) throw Error('Invalid workbook')
  const sheets = await parseExcelPreview(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength))
  const tags = ['<p>显示工作表中的单元格内容，不执行公式或宏。</p>']
  let remaining = outputLimit
  const add = string => {
    remaining -= Buffer.byteLength(string)
    if (remaining < 0) throw new PreviewLimit()
    tags.push(string)
  }
  for (const sheet of sheets) {
    add(`<section><h2>${escapeHtml(sheet.name)}</h2><table><tbody>`)
    for (let r = 0; r < sheet.rows.length; r++) {
      if (sheet.hiddenRows[r]) continue
      add('<tr>')
      for (let c = 0; c < sheet.rows[r].length; c++) {
        if (!sheet.hiddenColumns[c]) add(`<td>${escapeHtml(sheet.rows[r][c].text)}</td>`)
      }
      add('</tr>')
    }
    add('</tbody></table></section>')
  }
  return tags.join('')
}

async function officeHtml(bytes, kind) {
  checkOfficeArchive(bytes)
  const zip = await JSZip.loadAsync(bytes)
  return kind === 'docx' ? docxHtml(zip) : xlsxHtml(zip, bytes)
}

try {
  const html = await officeHtml(workerData.bytes, workerData.kind)
  parentPort.postMessage({ html })
} catch (error) {
  parentPort.postMessage({ limit: error instanceof PreviewLimit })
}
