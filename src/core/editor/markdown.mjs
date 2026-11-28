import { unified } from 'unified'
import remarkParse from 'remark-parse'
import remarkGfm from 'remark-gfm'
import remarkStringify from 'remark-stringify'
import { remarkHighlight } from './highlight.mjs'
import { tableWidths, imageSize, tableWidthComment, imageSizeComment, highlightColor, highlightColors, colorValue, layoutStyle, layoutComment, noteTitle } from '../content/manual-layout.mjs'

const parser = unified().use(remarkParse).use(remarkGfm).use(remarkHighlight)
function remarkManualFormatting() {
  const data = this.data()
  data.toMarkdownExtensions ??= []
  data.toMarkdownExtensions.push({ handlers: {
    underline(node, parent, state, info) { return `<u>${state.containerPhrasing(node, info)}</u>` },
    textColor(node, parent, state, info) { return `<span style="color:${colorValue(node.color)}">${state.containerPhrasing(node, info)}</span>` },
    noteMarker(node) { return node.value }
  } })
}
const writer = unified().use(remarkManualFormatting).use(remarkGfm).use(remarkHighlight).use(remarkStringify, { fences: true, bullet: '-', listItemIndent: 'one' })
const node = (type, content = [], attrs) => ({ type, ...(content.length ? { content } : {}), ...(attrs ? { attrs } : {}) })
function noteMarker(item, source) {
  const marker = item.type === 'blockquote' ? item.children[0] : null
  return marker?.type === 'paragraph' && marker.position
    ? noteTitle(source.slice(marker.position.start.offset, marker.position.end.offset))
    : null
}

const noteMarkerNode = title => ({ type: 'noteMarker', value: `[!NOTE] ${title}` })
const uniqueMarks = marks => [...new Map(marks.map(mark => [mark.type,mark])).values()]
const text = (value, marks = []) => ({ type: 'text', text: value, ...(marks.length ? { marks:uniqueMarks(marks) } : {}) })

export function toEditorDocument(source) {
  const tree = parser.parse(source)
  const definitions = new Map()
  for (const child of tree.children) if (child.type === 'definition') definitions.set(child.identifier.toUpperCase(), child)
  function convertChildren(items = [], marks = []) {
    const result = []
    let previousNodes
    const colors = []
    for (let index = 0; index < items.length; index++) {
      const item = items[index]
      if (item.type === 'html') {
        const span = item.value.match(/^<span style="color:(#[a-f\d]{6})">$/i)
        if (span) { colors.push({ type: 'textColor', attrs: { color: colorValue(span[1]) } }); continue }
        if (item.value === '</span>') { if (!colors.length) throw new Error('文字颜色标签不匹配。'); colors.pop(); continue }
        const layout = layoutStyle(item.value)
        if (layout) {
          const previous = result.at(-1)
          if (!previous || (layout.image ? previous.type !== 'image' : !['paragraph', 'heading', 'table'].includes(previous.type))) throw new Error('排版标记前需要紧接对应内容。')
          const { cells, ...attrs } = layout.style
          if (cells) {
            if (previous.type !== 'table' || cells.length !== previous.content.length || cells.some((row, i) => row.length !== previous.content[i].content.length)) throw new Error('单元格排版与表格大小不匹配。')
            cells.forEach((row, i) => row.forEach(({ paragraphs, paragraphBreaks, ...style }, j) => {
              const cell = previous.content[i].content[j]
              Object.assign(cell.attrs, style)
              if (paragraphBreaks) {
                const flat = cell.content[0].content ?? [], parts = []
                let start = 0, cursor = 0
                paragraphBreaks.forEach((count, index) => {
                  let breaks = 0
                  while (cursor < flat.length) {
                    if (flat[cursor].type === 'hardBreak' && breaks++ === count && index < paragraphBreaks.length - 1) break
                    cursor++
                  }
                  parts.push(node('paragraph', flat.slice(start, cursor)))
                  start = ++cursor
                })
                cell.content = parts
              }
              if (paragraphs) {
                if (paragraphs.length !== cell.content.length) throw new Error('单元格段落排版不匹配。')
                paragraphs.forEach((align, k) => { if (align) cell.content[k].attrs = { ...cell.content[k].attrs, textAlign: align } })
              }
            }))
          }
          if (Object.keys(attrs).length) previous.attrs = { ...previous.attrs, ...attrs }
          continue
        }
        const color = highlightColor(item.value)
        if (color) {
          if (items[index - 1]?.type !== 'mark') throw new Error('颜色标记前需要紧接高亮文字。')
          for (const child of previousNodes) {
            const mark = child.marks?.find(mark => mark.type === 'highlight')
            if (mark) mark.attrs = { color }
          }
          continue
        }
        const widths = tableWidths(item.value)
        if (widths) {
          const next = items[++index]
          if (next?.type !== 'table') throw new Error('列宽标记后需要紧接 Markdown 表格。')
          tableWidths(item.value, next.children[0].children.length)
          const table = convert(next, marks)[0]
          for (const row of table.content) row.content.forEach((cell, column) => { if (widths[column]) cell.attrs.colwidth = [widths[column]] })
          result.push(table)
          continue
        }
        const size = imageSize(item.value)
        if (size) {
          const image = result.at(-1)
          if (image?.type !== 'image') throw new Error('尺寸标记前需要紧接 Markdown 图片。')
          Object.assign(image.attrs, size)
          continue
        }
      }
      previousNodes = convert(item, [...marks, ...colors])
      result.push(...previousNodes)
    }
    if (colors.length) throw new Error('文字颜色标签未闭合。')
    return result
  }
  function convert(item, marks = []) {
    const children = () => convertChildren(item.children, marks)
    switch (item.type) {
      case 'root': return [node('doc', children())]
      case 'paragraph': return [node('paragraph', children())]
      case 'heading': {
        const content = children()
        const last = content.at(-1)
        const match = last?.type === 'text' && /\s+\{#([^{}\s]+)\}$/.exec(last.text)
        if (match) {
          last.text = last.text.slice(0, match.index)
          if (!last.text) content.pop()
        }
        return [node('heading', content, { level: item.depth, ...(match ? { anchor: match[1] } : {}) })]
      }
      case 'text': return item.value ? [text(item.value, marks)] : []
      case 'strong': return convertChildren(item.children, [...marks, { type: 'bold' }])
      case 'emphasis': return convertChildren(item.children, [...marks, { type: 'italic' }])
      case 'delete': return convertChildren(item.children, [...marks, { type: 'strike' }])
      case 'mark': return convertChildren(item.children, [...marks, { type: 'highlight', attrs: { color: highlightColors[0].color } }])
      case 'inlineCode': return [text(item.value, [...marks, { type: 'code' }])]
      case 'link': return convertChildren(item.children, [...marks, { type: 'link', attrs: { href: item.url, title: item.title ?? null } }])
      case 'linkReference': {
        const target = definitions.get(item.identifier.toUpperCase())
        if (!target) throw new Error(`缺少链接定义：${item.identifier}`)
        return convert({ ...item, type: 'link', url: target.url, title: target.title }, marks)
      }
      case 'image': return [{ ...node('image', [], { src: item.url, alt: item.alt ?? '', title: item.title ?? null }), ...(marks.length ? { marks } : {}) }]
      case 'imageReference': {
        const target = definitions.get(item.identifier.toUpperCase())
        if (!target) throw new Error(`缺少图片定义：${item.identifier}`)
        return convert({ ...item, type: 'image', url: target.url, title: target.title }, marks)
      }
      case 'break': return [{ ...node('hardBreak', [], { markdownStyle: 'break' }), ...(marks.length ? { marks } : {}) }]
      case 'html':
        if (/^<br\s*\/?\s*>$/i.test(item.value)) return [{ ...node('hardBreak', [], { markdownStyle: 'html' }), ...(marks.length ? { marks } : {}) }]
        if (/^<table[\s>]/i.test(item.value) && /<\/table>\s*$/i.test(item.value)) return [node('rawHtml', [], { html: item.value })]
        throw new Error(`可视化编辑暂不支持此 HTML，原文件未修改：${item.value.slice(0,80)}`)
      case 'blockquote': {
        const title = noteMarker(item, source)
        if (!title) return [node('blockquote', children())]
        const content = convertChildren(item.children.slice(1), marks)
        return [node('manualNote', content.length ? content : [node('paragraph')], { title })]
      }
      case 'list':
        if (item.children.some(child => child.checked != null)) throw new Error('可视化编辑暂不支持任务列表，原文件未修改。')
        return [node(item.ordered ? 'orderedList' : 'bulletList', children(), item.ordered ? { start: item.start ?? 1 } : undefined)]
      case 'listItem': {
        const blocks = children()
        if (blocks[0]?.type !== 'paragraph') blocks.unshift(node('paragraph'))
        return [node('listItem', blocks)]
      }
      case 'code': return [node('codeBlock', item.value ? [text(item.value)] : [], { language: item.lang ?? null, markdownMeta: item.meta ?? null })]
      case 'thematicBreak': return [node('horizontalRule')]
      case 'table': return [node('table', item.children.map((row, index) => node('tableRow', row.children.map((cell, column) => node(index === 0 ? 'tableHeader' : 'tableCell', [node('paragraph', convertChildren(cell.children, marks))], { markdownAlign: item.align?.[column] ?? null })))))]
      case 'definition': return []
      default: throw new Error(`可视化编辑暂不支持此语法：${item.type}，原文件未修改。`)
    }
  }
  const result = convert(tree)[0]
  if (!result.content?.length) result.content = [node('paragraph')]
  return result
}

export function fromEditorDocument(document) {
  function inline(items = [], inTable = false) {
    const result = []
    for (const item of items) {
      let converted
      if (item.type === 'text') converted = { type: 'text', value: item.text }
      else if (item.type === 'attachment') converted = { type: 'link', url: item.attrs.href, title: item.attrs.title ?? null, children: inline(item.attrs.label ?? [{ type: 'text', text: item.attrs.name }], inTable) }
      else if (item.type === 'image') converted = { type: 'image', url: item.attrs.src, alt: item.attrs.alt ?? '', title: item.attrs.title ?? null }
      else if (item.type === 'hardBreak') converted = item.attrs?.markdownStyle === 'break' && !inTable ? { type: 'break' } : { type: 'html', value: '<br>' }
      else throw new Error(`此内容不能放入段落或表格单元格：${item.type}`)
      for (const mark of [...(item.marks ?? [])].reverse()) {
        if (mark.type === 'code') {
          if (converted.type !== 'text') throw new Error('行内代码内容不正确。')
          converted = { type: 'inlineCode', value: converted.value }
        } else if (['bold', 'italic', 'strike', 'highlight'].includes(mark.type)) converted = { type: { bold: 'strong', italic: 'emphasis', strike: 'delete', highlight: 'mark' }[mark.type], children: [converted], ...(mark.type === 'highlight' && mark.attrs?.color ? { data: { color: mark.attrs.color } } : {}) }
        else if (mark.type === 'underline') converted = { type: 'underline', children: [converted] }
        else if (mark.type === 'textColor') converted = { type: 'textColor', color: colorValue(mark.attrs.color), children: [converted] }
        else if (mark.type === 'link') converted = { type: 'link', url: mark.attrs.href, title: mark.attrs.title ?? null, children: [converted] }
        else throw new Error(`暂不支持此格式：${mark.type}`)
      }
      merge(result, converted)
      if (item.type === 'image' && item.attrs.width) {
        const comment = imageSizeComment(item.attrs)
        imageSize(comment)
        result.push({ type: 'html', value: comment })
      }
      if (item.type === 'image' && item.attrs.align) result.push({ type: 'html', value: layoutComment({ align: item.attrs.align }, true) })
    }
    return result
  }
  function merge(items, item) {
    const last = items.at(-1)
    if (last?.type === item.type && item.type === 'text') { last.value += item.value; return }
    if (last?.type === item.type && ['strong', 'emphasis', 'delete', 'link', 'mark'].includes(item.type) && last.url === item.url && last.title === item.title && last.data?.color === item.data?.color) {
      for (const child of item.children) merge(last.children, child)
      return
    }
    items.push(item)
  }
  function convert(item) {
    const children = () => (item.content ?? []).flatMap(child => {
      const converted = convert(child), result = []
      if (child.type === 'table') {
        const widths = child.content[0].content.map(cell => cell.attrs?.colwidth?.[0] ?? 0)
        if (widths.some(Boolean)) {
          const comment = tableWidthComment(widths); tableWidths(comment, widths.length)
          result.push({ type: 'html', value: comment })
        }
      }
      result.push(converted)
      const style = {}
      if (['paragraph', 'heading'].includes(child.type) && child.attrs?.textAlign) style.textAlign = child.attrs.textAlign
      if (child.type === 'table') {
        if (child.attrs?.align) style.align = child.attrs.align
        const cells = child.content.map(row => row.content.map(cell => {
          const attrs = Object.fromEntries(['textAlign', 'verticalAlign', 'backgroundColor'].filter(key => cell.attrs?.[key]).map(key => [key, cell.attrs[key]]))
          const paragraphs = cell.content.map(p => p.attrs?.textAlign ?? null)
          if (paragraphs.some(Boolean) || cell.content.length > 1) attrs.paragraphs = paragraphs
          if (cell.content.length > 1) attrs.paragraphBreaks = cell.content.map(p => (p.content ?? []).filter(child => child.type === 'hardBreak').length)
          return attrs
        }))
        if (cells.some(row => row.some(cell => Object.keys(cell).length))) style.cells = cells
      }
      if (Object.keys(style).length) result.push({ type: 'html', value: layoutComment(style) })
      return result
    })
    switch (item.type) {
      case 'doc': return { type: 'root', children: children() }
      case 'paragraph': return { type: 'paragraph', children: inline(item.content) }
      case 'heading': return { type: 'heading', depth: item.attrs.level, children: [...inline(item.content), ...(item.attrs.anchor ? [{ type: 'html', value: ` {#${item.attrs.anchor}}` }] : [])] }
      case 'blockquote': return { type: 'blockquote', children: children() }
      case 'manualNote': {
        const title = noteTitle(`[!NOTE] ${item.attrs?.title}`)
        if (!title) throw new Error('说明框标题不正确。')
        return { type: 'blockquote', children: [noteMarkerNode(title), ...children()] }
      }
      case 'bulletList': return { type: 'list', ordered: false, start: null, spread: false, children: children() }
      case 'orderedList': return { type: 'list', ordered: true, start: item.attrs?.start ?? 1, spread: false, children: children() }
      case 'listItem': return { type: 'listItem', spread: false, checked: null, children: children() }
      case 'codeBlock': return { type: 'code', lang: item.attrs?.language ?? null, meta: item.attrs?.markdownMeta ?? null, value: (item.content ?? []).map(child => child.text ?? '').join('') }
      case 'horizontalRule': return { type: 'thematicBreak' }
      case 'rawHtml': {
        const value = item.attrs.html
        if (typeof value !== 'string' || !/^<table[\s>]/i.test(value) || !/<\/table>\s*$/i.test(value)) throw new Error('原始 HTML 块需要是一份完整的 table。')
        return { type: 'html', value }
      }
      case 'table': return {
        type: 'table', align: (item.content?.[0]?.content ?? []).map(cell => cell.attrs?.markdownAlign ?? null),
        children: (item.content ?? []).map(row => ({ type: 'tableRow', children: (row.content ?? []).map(cell => {
          if ((cell.attrs?.colspan ?? 1) !== 1 || (cell.attrs?.rowspan ?? 1) !== 1) throw new Error('Markdown 表格不支持合并单元格，请先拆分单元格。')
          const contents = []
          for (const paragraph of cell.content ?? []) {
            if (paragraph.type !== 'paragraph') throw new Error('Markdown 表格单元格只支持文字、链接、图片和换行。')
            if (contents.length) contents.push({ type: 'html', value: '<br>' })
            contents.push(...inline(paragraph.content, true))
          }
          return { type: 'tableCell', children: contents }
        }) }))
      }
      default: throw new Error(`暂不支持保存此内容：${item.type}`)
    }
  }
  if (!document || document.type !== 'doc') throw new Error('编辑文档格式不正确。')
  return writer.stringify(convert(document))
}

function replaceMarkdownSources(source, replacements, type) {
  if (!replacements?.size) return source
  const tree = parser.parse(source)
  function visit(item) {
    const title = noteMarker(item, source)
    if (title) item.children[0] = noteMarkerNode(title)
    if (item.type === type && replacements.has(item.url)) item.url = replacements.get(item.url)
    for (const child of item.children ?? []) visit(child)
  }
  visit(tree)
  return writer.stringify(tree)
}

export function replaceMarkdownImageSources(source, replacements) {
  return replaceMarkdownSources(source, replacements, 'image')
}

export function replaceMarkdownLinkSources(source, replacements) {
  return replaceMarkdownSources(source, replacements, 'link')
}

export function splitFrontmatter(source) {
  const match = source.match(/^(?:\uFEFF)?---\r?\n[\s\S]*?\r?\n---(?:\r?\n|$)/)
  return match ? { prefix: match[0], body: source.slice(match[0].length) } : { prefix: source.startsWith('\uFEFF') ? '\uFEFF' : '', body: source.replace(/^\uFEFF/, '') }
}
