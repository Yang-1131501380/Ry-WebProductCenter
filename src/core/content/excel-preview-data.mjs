import ExcelJS from 'exceljs'
import JSZip from 'jszip'
import SSF from 'ssf'
import { checkOfficeArchive } from './office-archive.mjs'
import { PREVIEW_ROW_LIMIT as ROW_LIMIT, PREVIEW_COLUMN_LIMIT as COLUMN_LIMIT, PREVIEW_CELL_LIMIT as CELL_LIMIT } from './file-preview-data.mjs'
const { format } = SSF

// OOXML 的颜色序号先浅色、再深色，与 clrScheme 中的元素顺序不同。
function themeColors(xml) {
  return ['lt1', 'dk1', 'lt2', 'dk2', 'accent1', 'accent2', 'accent3', 'accent4', 'accent5', 'accent6', 'hlink', 'folHlink'].map((name) => {
    const section = xml.match(new RegExp(`<(?:\\w+:)?${name}\\b[^>]*>([\\s\\S]*?)</(?:\\w+:)?${name}>`))?.[1] ?? ''
    return section.match(/\blastClr="([\dA-F]{6})"/i)?.[1] ?? section.match(/\bval="([\dA-F]{6})"/i)?.[1]
  })
}

function color(value, theme, fallback) {
  const hex = value?.argb ?? (value?.theme !== undefined ? theme[value.theme] : undefined)
  if (!hex || !/^(?:[\dA-F]{6}|[\dA-F]{8})$/i.test(hex)) return fallback
  const rgb = [0, 2, 4].map((offset) => parseInt(hex.slice(-6).slice(offset, offset + 2), 16) / 255)
  const tint = value?.tint ?? 0
  if (!tint) return '#' + hex.slice(-6)
  // Excel tint 调整 HSL 亮度，保留原色的色相和饱和度。
  const max = Math.max(...rgb), min = Math.min(...rgb), delta = max - min
  const light = (max + min) / 2
  const saturation = delta === 0 ? 0 : delta / (1 - Math.abs(2 * light - 1))
  const hue = delta === 0 ? 0 : max === rgb[0] ? ((rgb[1] - rgb[2]) / delta + 6) % 6 : max === rgb[1] ? (rgb[2] - rgb[0]) / delta + 2 : (rgb[0] - rgb[1]) / delta + 4
  const adjusted = tint < 0 ? light * (1 + tint) : light * (1 - tint) + tint
  const chroma = (1 - Math.abs(2 * adjusted - 1)) * saturation
  const x = chroma * (1 - Math.abs(hue % 2 - 1)), m = adjusted - chroma / 2
  const tinted = [[chroma, x, 0], [x, chroma, 0], [0, chroma, x], [0, x, chroma], [x, 0, chroma], [chroma, 0, x]][Math.floor(hue)]
  return '#' + tinted.map((channel) => Math.round(Math.max(0, Math.min(1, channel + m)) * 255).toString(16).padStart(2, '0')).join('')
}
function fontStyle(font, theme) {
  return { bold: font?.bold, italic: font?.italic, color: color(font?.color, theme), fontName: font?.name, fontSize: font?.size, underline: !!font?.underline, strike: font?.strike }
}
function borderStyle(border, theme) {
  if (!border?.style) return undefined
  const width = /thick/.test(border.style) ? 3 : /medium|double/.test(border.style) ? 2 : 1
  const style = border.style === 'double' ? 'double' : /dot|hair/i.test(border.style) ? 'dotted' : /dash/i.test(border.style) ? 'dashed' : 'solid'
  return `${width}px ${style} ${color(border.color, theme, '#000')}`
}
function address(value) {
  const match = /^\$?([A-Z]+)\$?(\d+)$/i.exec(value)
  if (!match) throw new Error('表格区域无法识别，请下载原文件查看。')
  let column = 0
  for (const char of match[1].toUpperCase()) column = column * 26 + char.charCodeAt(0) - 64
  return { row: Number(match[2]), column }
}
function mergeRange(range) {
  const [first, last = first] = range.split(':')
  const start = address(first)
  const end = address(last)
  if (start.row < 1 || start.column < 1 || end.row < start.row || end.column < start.column) throw new Error('合并单元格区域无效，请下载原文件查看。')
  return { top: start.row - 1, left: start.column - 1, bottom: end.row - 1, right: end.column - 1 }
}
function cellText(cell, date1904) {
  let value = cell.value
  if (value == null) return ''
  if (typeof value === 'object' && ('formula' in value || 'sharedFormula' in value)) {
    if (value.result === undefined || value.result === null) return '=' + (cell.formula ?? '未保存计算结果')
    value = value.result
  }
  if (value instanceof Date) {
    try { if (cell.numFmt) return format(cell.numFmt, value.getTime() / 86400000 + 25569 - (date1904 ? 1462 : 0), { date1904 }) } catch { /* 回退到日期文本 */ }
    return value.toISOString().replace('T', ' ').replace(/\.000Z$/, '').replace(/ 00:00:00$/, '')
  }
  if (typeof value === 'number') {
    try { return format(cell.numFmt || 'General', value, { date1904 }) } catch { return String(value) }
  }
  if (typeof value === 'boolean') return value ? 'TRUE' : 'FALSE'
  if (typeof value === 'object') {
    if ('richText' in value) return value.richText.map((part) => part.text).join('')
    if ('text' in value) return value.text?.richText ? value.text.richText.map(part => part.text).join('') : String(value.text ?? '')
    if ('error' in value) return value.error
  }
  return String(value)
}

async function normalizeEmptyRichTextPrefix(data) {
  const zip = await JSZip.loadAsync(data, { checkCRC32: true })
  const entry = zip.file('xl/sharedStrings.xml')
  if (!entry) return data
  const xml = await entry.async('string')
  // 只移除紧邻富文本 run 的空白前缀节点，不改写其他 shared string。
  const normalized = xml.replace(/(<(?:\w+:)?si\b[^>]*>\s*)<(?:\w+:)?t\b[^>]*>\s*<\/(?:\w+:)?t\s*>(?=\s*<(?:\w+:)?r\b)/g, '$1')
  if (normalized === xml) return data
  zip.file('xl/sharedStrings.xml', normalized)
  const output = await zip.generateAsync({ type: 'uint8array', compression: 'DEFLATE', compressionOptions: { level: 6 } })
  if (output.byteLength > data.byteLength + 1024 * 1024) throw new Error('表格修复后体积超出预览限制，请下载原文件查看。')
  checkOfficeArchive(output)
  return output.buffer.slice(output.byteOffset, output.byteOffset + output.byteLength)
}

export async function parseExcelPreview(data) {
  const bytes = new Uint8Array(data)
  checkOfficeArchive(bytes)
  const normalized = await normalizeEmptyRichTextPrefix(data)
  const workbook = new ExcelJS.Workbook()
  // 不读取图形对象；只读单元格，绝不求值公式、运行宏或打开外部链接。
  await workbook.xlsx.load(normalized, { ignoreNodes: ['drawing', 'picture', 'extLst'] })
  const theme = themeColors(workbook._themes?.theme1 ?? '')
  if (workbook.worksheets.length > 100) throw new Error('工作表较多，请下载原文件查看。')
  let cellCount = 0
  const sheets = workbook.worksheets.filter((sheet) => sheet.state === 'visible').map((sheet) => {
    let rowCount = 0
    let columnCount = 0
    sheet.eachRow((row) => row.eachCell((cell, column) => {
      if (cell.value !== null && cell.value !== undefined) {
        rowCount = Math.max(rowCount, row.number)
        columnCount = Math.max(columnCount, column)
      }
    }))
    const merges = (sheet.model.merges ?? []).map(mergeRange)
    for (const merge of merges) { rowCount = Math.max(rowCount, merge.bottom + 1); columnCount = Math.max(columnCount, merge.right + 1) }
    cellCount += rowCount * columnCount
    if (rowCount > ROW_LIMIT || columnCount > COLUMN_LIMIT || cellCount > CELL_LIMIT) throw new Error('表格较大，无法完整在线预览，请下载原文件查看。')
    let formulaNotice = false
    const rows = Array.from({ length: rowCount }, (_, rowIndex) => Array.from({ length: columnCount }, (_, columnIndex) => {
      const cell = sheet.getCell(rowIndex + 1, columnIndex + 1)
      if (cell.formula) formulaNotice = true
      const alignment = cell.alignment?.horizontal
      const fill = cell.fill
      return {
        text: cellText(cell, !!workbook.properties.date1904),
        ...fontStyle(cell.font, theme),
        runs: cell.value && typeof cell.value === 'object' && 'richText' in cell.value ? cell.value.richText.map((part) => ({ text: part.text, ...fontStyle(part.font, theme) })) : undefined,
        background: fill?.type === 'pattern' && fill.pattern === 'solid' ? color(fill.fgColor, theme) : undefined,
        alignment: ['left', 'center', 'right'].includes(alignment ?? '') ? alignment : typeof cell.value === 'number' ? 'right' : 'left',
        verticalAlignment: ['top', 'middle', 'bottom'].includes(cell.alignment?.vertical ?? '') ? cell.alignment.vertical : 'bottom', wrap: !!cell.alignment?.wrapText,
        borders: Object.fromEntries(['top', 'right', 'bottom', 'left'].map((side) => [side, borderStyle(cell.border?.[side], theme)]))
      }
    }))
    // 合并区域使用四条外边界，避免只采用左上角单元格而丢失右/下边框。
    for (const merge of merges) {
      const borders = rows[merge.top][merge.left].borders
      for (const side of ['top', 'bottom']) for (let column = merge.left; column <= merge.right; column++) {
        borders[side] ??= rows[side === 'top' ? merge.top : merge.bottom][column].borders?.[side]
      }
      for (const side of ['left', 'right']) for (let row = merge.top; row <= merge.bottom; row++) {
        borders[side] ??= rows[row][side === 'left' ? merge.left : merge.right].borders?.[side]
      }
    }
    return {
      name: sheet.name,
      columns: Array.from({ length: columnCount }, (_, index) => Math.max(1, (sheet.getColumn(index + 1).width ?? sheet.properties.defaultColWidth ?? 8.43) * 7 + 5)),
      hiddenColumns: Array.from({ length: columnCount }, (_, index) => !!sheet.getColumn(index + 1).hidden),
      rowHeights: Array.from({ length: rowCount }, (_, index) => (sheet.getRow(index + 1).height ?? sheet.properties.defaultRowHeight ?? 15) * 4 / 3),
      hiddenRows: Array.from({ length: rowCount }, (_, index) => !!sheet.getRow(index + 1).hidden),
      rows, merges, formulaNotice
    }
  })
  return sheets
}
