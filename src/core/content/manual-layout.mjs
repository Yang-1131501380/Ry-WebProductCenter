// Layout stays next to the Markdown it describes, so moving a table or image
// also moves its dimensions. Other Markdown readers simply hide the comments.
const tablePattern = /^<!--\s*table-widths:\s*(\[[\d,\s]*\])\s*-->$/
const imagePattern = /^<!--\s*image-size:\s*(\d+)(?:x(\d+))?\s*-->$/
export const backgroundColors = ['#f3f4f6', '#e5e7eb', '#bfc3c9', '#f9c3c3', '#f3d7ae', '#fff6a3', '#c6efce', '#cce5ff', '#e5d5ff', '#f56666', '#ffa940', '#ffe34d', '#6bce54', '#a9b8ff', '#c69bff']
export const textColors = ['#111111', '#8b8f97', '#e5484d', '#e97b16', '#d4a017', '#28a745', '#4c6fff', '#9254de']
export const highlightColors = [
  { name: '黄色', color: '#fff0a6' }, { name: '绿色', color: '#c6efce' },
  { name: '蓝色', color: '#cce5ff' }, { name: '粉色', color: '#ffd6df' },
  { name: '紫色', color: '#e5d5ff' }
]
export function noteTitle(value) {
  return typeof value === 'string' ? value.trim().match(/^\[!NOTE\][ \t]+(说明|Note)$/)?.[1] ?? null : null
}

export function highlightColor(value) {
  const match = typeof value === 'string' && value.trim().match(/^<!--\s*highlight-color:\s*(#[a-f\d]{6})\s*-->$/i)
  if (!match) return null
  const color = match[1].toLowerCase()
  if (![...highlightColors.map(option => option.color), ...backgroundColors].includes(color)) throw new Error('高亮颜色标记不正确。')
  return color
}
export const highlightColorComment = color => `<!-- highlight-color: ${color} -->`
export function tableWidths(value, columns) {
  const match = typeof value === 'string' && value.trim().match(tablePattern)
  if (!match) return null
  const widths = JSON.parse(match[1])
  if (!widths.length || (columns !== undefined && widths.length !== columns) || widths.some(width => !Number.isInteger(width) || width < 0 || width > 8192)) throw new Error('表格列宽标记不正确。')
  return widths
}
export const maxImageDimension = 8192
const validImageDimension = value => Number.isInteger(value) && value >= 1 && value <= maxImageDimension

export function imageSize(value) {
  const match = typeof value === 'string' && value.trim().match(imagePattern)
  if (!match) return null
  const [width, height] = match.slice(1).map(value => value === undefined ? null : Number(value))
  if (!validImageDimension(width) || (height !== null && !validImageDimension(height))) throw new Error('图片尺寸标记不正确。')
  return { width, ...(height === null ? {} : { height }) }
}
export const tableWidthComment = widths => `<!-- table-widths: ${JSON.stringify(widths)} -->`
export const imageSizeComment = ({ width, height }) => `<!-- image-size: ${width}${height ? `x${height}` : ''} -->`

// One sizing rule for editor, draft and public HTML, including when the
// surrounding manual theme normally caps auto-sized images.
export function imageSizeAttributes({ width, height }) {
  width = Number(width)
  height = Number(height)
  if (!validImageDimension(width)) return null
  return {
    width: String(width),
    ...(validImageDimension(height) ? { height: String(height) } : {}),
    'data-image-size': 'custom',
    style: `--manual-image-width:${width}px;width:var(--manual-image-width);max-width:100%;height:auto;max-height:none`,
  }
}

export function colorValue(value) {
  if (typeof value !== 'string' || !/^#[a-f\d]{6}$/i.test(value)) throw new Error('颜色值不正确。')
  return value.toLowerCase()
}
export function alignment(value, vertical = false) {
  if (!(vertical ? ['top', 'middle', 'bottom'] : ['left', 'center', 'right']).includes(value)) throw new Error('对齐方式不正确。')
  return value
}
// Styles follow their block; image alignment follows its inline image, like image-size.
export function layoutComment(style, image = false) {
  const comment = `<!-- ${image ? 'image-align' : 'block-style'}: ${JSON.stringify(style)} -->`
  layoutStyle(comment)
  return comment
}
export function layoutStyle(value) {
  const match = typeof value === 'string' && value.trim().match(/^<!--\s*(block-style|image-align):\s*([\s\S]*?)\s*-->$/)
  if (!match) return null
  const style = JSON.parse(match[2])
  const validate = (item, cell = false) => {
    if (!item || typeof item !== 'object' || Array.isArray(item)) throw new Error('排版标记不正确。')
    for (const [key, entry] of Object.entries(item)) {
      if (key === 'textAlign' || key === 'align') alignment(entry)
      else if (cell && key === 'verticalAlign') alignment(entry, true)
      else if (cell && key === 'backgroundColor') colorValue(entry)
      else if (cell && key === 'paragraphBreaks' && Array.isArray(entry)) entry.forEach(value => { if (!Number.isInteger(value) || value < 0) throw new Error('单元格段落标记不正确。') })
      else if (cell && key === 'paragraphs' && Array.isArray(entry)) entry.forEach(value => { if (value !== null) alignment(value) })
      else if (!cell && key === 'cells' && Array.isArray(entry)) entry.forEach(row => { if (!Array.isArray(row)) throw new Error('单元格排版标记不正确。'); row.forEach(value => validate(value, true)) })
      else throw new Error('排版标记包含未知属性。')
    }
  }
  validate(style)
  if (match[1] === 'image-align' && (Object.keys(style).length !== 1 || !style.align)) throw new Error('图片对齐标记不正确。')
  return { image: match[1] === 'image-align', style }
}

export function tablePresentation(rows) {
  const compact = /^(?:序号|数量|个数|件数|编号|单位|版本|id|no\.?|index|qty|quantity)$/i
  const long = /名称|品名|型号|备注|说明|描述|内容|功能|要求|资源|文件|模型|含义|name|remarks?|description|details?|notes?/i
  const columns = Math.max(0, ...rows.map(row => row.length))
  const kinds = Array.from({ length: columns }, (_, i) => {
    const entries = rows.map(row => row[i]).filter(Boolean), header = entries[0]?.text.trim() ?? ''
    const short = entries.every(cell => !cell.image && cell.text.split('\n').every(line => [...line].reduce((size, char) => size + (/[^\x00-\x7f]/.test(char) ? 1 : .5), 0) <= 8))
    return compact.test(header) && short ? 'compact' : long.test(header) && !short ? 'text' : 'default'
  })
  const terms = ['compact', 'text', 'default'].flatMap(kind => {
    const count = kinds.filter(value => value === kind).length
    return count ? [`${count} * var(--manual-table-column-${kind})`] : []
  })
  terms.push(`${columns * 2} * var(--manual-table-padding-x)`)
  return { kinds, imageComparison: columns === 3 && rows.some(row => row[1]?.image && row[2]?.image), minimum: `calc(${terms.join(' + ')})`, imagePair: columns === 2 && rows.some(row => row.length === 2 && row.every(cell => cell.image)) }
}
