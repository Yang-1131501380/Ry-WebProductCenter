import { tableWidths, imageSize, imageSizeAttributes, highlightColor, layoutStyle } from '../content/manual-layout.mjs'

export function markdownLayout(md) {
  md.core.ruler.push('manual-layout', state => {
    for (let index = 0; index < state.tokens.length; index++) {
      const token = state.tokens[index]
      if (token.type === 'html_block') {
        const layout = layoutStyle(token.content)
        if (layout) {
          if (layout.image) throw new Error('图片对齐标记需要紧接图片。')
          let end = index - 1
          while (end >= 0 && state.tokens[end].type === 'html_block' && !state.tokens[end].content.trim()) end--
          const closing = state.tokens[end]
          if (!closing || !['paragraph_close', 'heading_close', 'table_close'].includes(closing.type)) throw new Error('排版标记前需要紧接对应内容。')
          let start = end - 1
          while (start >= 0 && !(state.tokens[start].nesting === 1 && state.tokens[start].level === closing.level && state.tokens[start].tag === closing.tag)) start--
          const opening = state.tokens[start]
          const { cells, textAlign, align } = layout.style
          if (textAlign) opening.attrJoin('style', `text-align:${textAlign};`)
          if (align) { if (opening.type !== 'table_open') throw new Error('表格位置标记不正确。'); opening.meta = { ...opening.meta, align } }
          if (cells) {
            if (opening.type !== 'table_open') throw new Error('单元格标记需要对应表格。')
            let row = -1, column = 0
            for (let cursor = start + 1; cursor < end; cursor++) {
              const entry = state.tokens[cursor]
              if (entry.type === 'tr_open') { row++; column = 0 }
              if (!['th_open', 'td_open'].includes(entry.type)) continue
              const style = cells[row]?.[column++]
              if (!style) throw new Error('单元格排版与表格大小不匹配。')
              const attributes = { 'text-align': style.textAlign, 'vertical-align': style.verticalAlign, 'background-color': style.backgroundColor }
              for (const [key, value] of Object.entries(attributes)) if (value) entry.attrJoin('style', `${key}:${value};`)
              if (style.paragraphs) {
                const inline = state.tokens[cursor + 1]
                if (inline?.type !== 'inline' || (style.paragraphBreaks && style.paragraphBreaks.length !== style.paragraphs.length)) throw new Error('单元格段落排版不匹配。')
                const source = inline.children ?? [], result = []
                let start = 0, position = 0
                style.paragraphs.forEach((align, i) => {
                  const count = style.paragraphBreaks?.[i] ?? Infinity
                  let breaks = 0
                  while (position < source.length) {
                    const child = source[position]
                    if ((child.type === 'html_inline' && /^<br\s*\/?\s*>$/i.test(child.content) || child.type === 'hardbreak') && breaks++ === count && i < style.paragraphs.length - 1) break
                    position++
                  }
                  const open = new state.Token('html_inline', '', 0), close = new state.Token('html_inline', '', 0)
                  open.content = `<p${align ? ` style="text-align:${align}"` : ''}>`; close.content = '</p>'
                  const contents = source.slice(start, position)
                  if (!contents.length) {
                    const empty = new state.Token('html_inline', '', 0)
                    empty.content = '<br>'
                    contents.push(empty)
                  }
                  result.push(open, ...contents, close)
                  start = ++position
                })
                inline.children = result
                inline.meta = { ...inline.meta, cellParagraphs: true }
              }
            }
            if (row + 1 !== cells.length) throw new Error('单元格排版与表格大小不匹配。')
          }
          token.content = ''; continue
        }
        const widths = tableWidths(token.content)
        if (!widths) continue
        const table = state.tokens[index + 1]
        if (table?.type !== 'table_open') throw new Error('列宽标记后需要紧接 Markdown 表格。')
        let columns = 0
        for (let cursor = index + 2; cursor < state.tokens.length && state.tokens[cursor].type !== 'tr_close'; cursor++) if (state.tokens[cursor].type === 'th_open') columns++
        tableWidths(token.content, columns)
        table.meta = { ...table.meta, widths }
        token.content = ''
      }
      if (token.type !== 'inline') continue
      let image
      const highlights = []
      let lastHighlight
      for (const child of token.children ?? []) {
        if (child.type === 'mark_open') highlights.push(child)
        if (child.type === 'mark_close') { lastHighlight = highlights.pop(); continue }
        if (child.type === 'image') { image = child; continue }
        if (child.type === 'html_inline') {
          const layout = layoutStyle(child.content)
          if (layout) {
            if (!layout.image || !image) throw new Error('图片对齐标记需要紧接图片。')
            image.attrSet('data-align', layout.style.align); child.content = ''; continue
          }
          const color = highlightColor(child.content)
          if (color) {
            if (!lastHighlight) throw new Error('颜色标记前需要紧接高亮文字。')
            lastHighlight.attrSet('style', `background-color:${color}`)
            child.content = ''; lastHighlight = undefined
            continue
          }
          const size = imageSize(child.content)
          if (size) {
            if (!image) throw new Error('尺寸标记前需要紧接 Markdown 图片。')
            for (const [name, value] of Object.entries(imageSizeAttributes(size))) {
              if (name === 'style') image.attrJoin(name, value)
              else image.attrSet(name, value)
            }
            child.content = ''
            continue
          }
        }
        if (child.nesting !== -1) image = undefined
        if (child.nesting !== -1) lastHighlight = undefined
      }
    }
  })
}
