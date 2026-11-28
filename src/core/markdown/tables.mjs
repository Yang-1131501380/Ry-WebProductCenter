// Markdown 正文使用原生表格布局；宽表格由外层容器独立滚动。
// 附件预览组件不经过 Markdown 渲染，不受这些样式影响。
import { tablePresentation } from '../content/manual-layout.mjs'
const plainText = (tokens) => tokens.map(token => token.children ? plainText(token.children) : token.type === 'html_inline' ? (/^(?:<br\s*\/?\s*>|<\/p>)$/i.test(token.content) ? '\n' : '') : token.nesting === 0 ? token.content : '').join('')
const configured = Symbol.for('ruiyan.markdown-tables.configured')

export function markdownTables(md) {
  // 同一 Markdown 实例重复配置时，避免再次包装表格。
  if (md[configured]) return
  md[configured] = true
  const hasImage = (tokens) => tokens.some((token) => token.type === 'image' || (token.children && hasImage(token.children)))
  md.core.ruler.push('table-layout', (state) => {
    let table, row, cell, rows, columns, imagePair
    for (const token of state.tokens) {
      if (token.type === 'table_open') {
        table = token
        rows = []
        columns = 0
        imagePair = false
      } else if (table && token.type === 'tr_open') row = []
      else if (table && /^(?:th|td)_open$/.test(token.type)) {
        cell = { token, image: false, text: '' }
        row.push(cell)
      } else if (cell && token.type === 'inline') {
        cell.image ||= hasImage(token.children ?? [])
        cell.text += plainText(token.children ?? [])
        // 与编辑画布共用单元格段落结构，图片、空段落和换行才能继承同一套排版。
        if (!token.meta?.cellParagraphs) {
          const open = new state.Token('html_inline', '', 0), close = new state.Token('html_inline', '', 0)
          open.content = '<p>'; close.content = '</p>'
          const contents = token.children ?? []
          if (!contents.length) {
            const empty = new state.Token('html_inline', '', 0)
            empty.content = '<br>'
            contents.push(empty)
          }
          token.children = [open, ...contents, close]
        }
      } else if (cell && /^(?:th|td)_close$/.test(token.type)) {
        if (cell.image) cell.token.attrJoin('class', 'markdown-table__image-cell')
        cell = undefined
      } else if (table && token.type === 'tr_close') {
        columns = Math.max(columns, row.length)
        imagePair ||= row.length === 2 && row.every((entry) => entry.image)
        rows.push(row)
      } else if (table && token.type === 'table_close') {
        table.meta = { ...table.meta, imagePair: columns === 2 && imagePair }
        // 根据表头与整列内容识别短列；不会把含长说明/图片的列强行设为不换行。
        const presentation = tablePresentation(rows)
        if (presentation.imageComparison) table.attrJoin('class', 'manual-image-comparison')
        presentation.kinds.forEach((kind, column) => {
          if (kind !== 'default') for (const row of rows) if (row[column]) row[column].token.attrJoin('class', `markdown-table__cell--${kind}`)
        })
        let minimum = presentation.minimum
        // 有效列宽由作者控制；全零历史标记与编辑器一样使用自动布局。
        if (table.meta.widths) {
          const width = table.meta.widths.reduce((sum, value) => sum + value, 0)
          minimum = width ? `${width}px` : minimum
          if (table.meta.widths.every(Boolean)) table.attrJoin('style', `width:${width}px;`)
        }
        table.attrJoin('style', `--manual-table-min-width:${minimum};`)
        table = undefined
      }
    }
  })
  const open = md.renderer.rules.table_open ?? ((tokens, index, options, env, self) => self.renderToken(tokens, index, options))
  const close = md.renderer.rules.table_close ?? ((tokens, index, options, env, self) => self.renderToken(tokens, index, options))
  md.renderer.rules.table_open = (...args) => {
    const meta = args[0][args[1]].meta
    const widths = meta?.widths?.some(Boolean) ? meta.widths : null
    const imagePair = meta?.imagePair ? ' markdown-table--image-pair' : ''
    const resized = widths ? ' markdown-table--resized' : ''
    const colgroup = widths ? `<colgroup>${widths.map(width => `<col${width ? ` style="width:${width}px"` : ''}>`).join('')}</colgroup>\n` : ''
    return `<div class="markdown-table${imagePair}${resized}" data-align="${meta?.align ?? 'left'}" tabindex="0" role="region" aria-label="${args[3]?.locale === 'en' ? 'Table' : '表格'}">\n${open(...args)}${colgroup}`
  }
  md.renderer.rules.table_close = (...args) => `${close(...args)}</div>\n`
}
