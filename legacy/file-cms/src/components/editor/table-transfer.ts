// 外部表格单元格里的列表、多段文字无法进入 Markdown 表格，先压平成用 <br> 分隔的若干行，
// 否则解析会把表格拆开，首行不再是表头。
const BLOCK_TAGS = new Set(['DIV', 'P', 'H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'BLOCKQUOTE', 'PRE', 'SECTION', 'ARTICLE', 'FIGURE'])

function flattenCellContent(cell: HTMLTableCellElement): string {
  const lines: string[] = []
  let inline = ''
  const flush = () => { if (inline.trim()) lines.push(inline.trim()); inline = '' }
  const visit = (node: Node) => {
    if (node.nodeType === Node.TEXT_NODE) { inline += node.textContent ?? ''; return }
    if (node.nodeType !== Node.ELEMENT_NODE) return
    const element = node as HTMLElement
    const tag = element.tagName
    if (tag === 'BR') { flush(); return }
    if (tag === 'UL' || tag === 'OL') {
      flush()
      for (const item of Array.from(element.children)) if (item.tagName === 'LI') visit(item)
      flush()
      return
    }
    if (tag === 'LI') { flush(); for (const child of Array.from(element.childNodes)) visit(child); flush(); return }
    if (BLOCK_TAGS.has(tag)) { flush(); for (const child of Array.from(element.childNodes)) visit(child); flush(); return }
    inline += element.outerHTML
  }
  for (const child of Array.from(cell.childNodes)) visit(child)
  flush()
  return lines.join('<br>')
}

// Adapt external tables to Markdown's header and rectangular-cell contract.
export function normalizeTableHTML(html: string, firstRowHeader = true): string {
  if (!/<table[\s>]/i.test(html)) return html
  const document = new DOMParser().parseFromString(html, 'text/html')
  for (const table of Array.from(document.querySelectorAll('table')).reverse()) {
    const rows = Array.from(table.rows)
    if (!rows.length || rows.length > 1000) continue
    const grid: (HTMLTableCellElement | null | undefined)[][] = rows.map(() => [])
    let oversized = false
    rows.forEach((row, rowIndex) => {
      let column = 0
      for (const cell of Array.from(row.cells)) {
        while (grid[rowIndex][column] !== undefined) column++
        const width = cell.colSpan || 1
        const height = cell.getAttribute('rowspan') === '0' ? rows.length - rowIndex : Math.min(cell.rowSpan || 1, rows.length - rowIndex)
        if (column + width > 1000 || rows.length * (column + width) > 10000) { oversized = true; return }
        for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) grid[rowIndex + y][column + x] = x === 0 && y === 0 ? cell : null
        column += width
      }
    })
    if (oversized) continue
    const columns = Math.max(...grid.map(row => row.length))
    const body = document.createElement('tbody')
    grid.forEach((row, rowIndex) => {
      const targetRow = document.createElement('tr')
      for (let index = 0; index < columns; index++) {
        const source = row[index]
        const cell = document.createElement(rowIndex === 0 && firstRowHeader ? 'th' : 'td')
        if (source) {
          const widths = (source.getAttribute('data-colwidth') || '').split(',').map(Number)
          if (source.colSpan === 1 && widths.length === 1 && Number.isInteger(widths[0]) && widths[0] > 0 && widths[0] <= 8192) cell.setAttribute('data-colwidth', String(widths[0]))
          cell.innerHTML = flattenCellContent(source)
        }
        targetRow.append(cell)
      }
      body.append(targetRow)
    })
    table.replaceChildren(body)
    // 外部应用的固定列宽、边框与内边距会与 Markdown 表格样式叠加，粘贴后按本站表格样式重排。
    for (const attribute of Array.from(table.attributes)) {
      if (['style', 'width', 'height', 'bgcolor', 'align', 'border', 'cellpadding', 'cellspacing'].includes(attribute.name) || attribute.name.startsWith('data-ace')) table.removeAttribute(attribute.name)
    }
  }
  return document.body.innerHTML
}

// Spreadsheet TSV can contain quoted tabs and line breaks within a cell.
export function tableTextHTML(text: string): string | null {
  if (!text.includes('\t')) return null
  const rows: string[][] = [], row: string[] = []
  let cell = '', quoted = false
  for (let index = 0; index < text.length; index++) {
    const character = text[index]
    if (character === '"' && (!cell || quoted)) {
      if (quoted && text[index + 1] === '"') { cell += '"'; index++ } else quoted = !quoted
    } else if (!quoted && character === '\t') { row.push(cell); cell = '' }
    else if (!quoted && (character === '\n' || character === '\r')) {
      row.push(cell); rows.push([...row]); row.length = 0; cell = ''
      if (character === '\r' && text[index + 1] === '\n') index++
    } else cell += character
  }
  if (quoted) return null
  if (cell || row.length) { row.push(cell); rows.push([...row]) }
  if (!rows.length) return null
  const columns = Math.max(...rows.map(row => row.length))
  if (columns < 2 || columns * rows.length > 10000) return null
  const table = document.createElement('table'), body = document.createElement('tbody')
  rows.forEach(values => {
    const row = document.createElement('tr')
    for (let column = 0; column < columns; column++) {
      const cell = document.createElement('td')
      ;(values[column] ?? '').split(/\r\n?|\n/).forEach((line, index) => {
        if (index) cell.append(document.createElement('br'))
        cell.append(document.createTextNode(line))
      })
      row.append(cell)
    }
    body.append(row)
  })
  table.append(body)
  return table.outerHTML
}
