// 正式模型共用的章节 Markdown 解析：标题切片、标题级别与锚点。
// 渲染器、迁移工具与校验都使用这里的同一套规则。
import MarkdownIt from 'markdown-it'
import anchor from 'markdown-it-anchor'
import attrs from 'markdown-it-attrs'
import { headingSlug } from '../markdown/create-renderer.mjs'

export function createHeadingParser() {
  const md = new MarkdownIt({ html: true, linkify: false })
  md.use(attrs)
  md.use(anchor, {
    level: [1, 2, 3, 4, 5, 6],
    slugify: headingSlug,
    getTokensText: tokens => tokens.filter(token => !['html_inline', 'emoji'].includes(token.type)).map(token => token.content).join('')
  })
  return md
}

export function headingInlineText(md, inline) {
  return md.renderer.renderInlineAsText((inline?.children ?? []).filter(child => child.type !== 'html_inline'), md.options, {}).trim()
}

export function parseSections(md, content) {
  const lines = content.split(/\r?\n/)
  const tokens = md.parse(content, {})
  const starts = tokens.flatMap((token, index) => token.type === 'heading_open' ? [index] : [])
  return starts.map((start, index) => {
    const token = tokens[start]
    const startLine = token.map?.[0] ?? 0
    const endLine = starts[index + 1] !== undefined ? tokens[starts[index + 1]].map?.[0] ?? lines.length : lines.length
    if (startLine >= lines.length) throw new Error(`标题行号越界：${headingInlineText(md, tokens[start + 1])}`)
    return {
      level: Number(token.tag.slice(1)),
      text: headingInlineText(md, tokens[start + 1]),
      anchor: token.attrGet('id'),
      startLine,
      endLine,
      headingLine: lines[startLine]
    }
  })
}

// 只保留正文行，去掉标题行本身；同时去掉首尾空行。
export function sectionBody(section, lines) {
  return lines.slice(section.startLine + 1, section.endLine).join('\n').replace(/^(?:[ \t]*\n)+/, '').replace(/(?:\n[ \t]*)+$/, '')
}

export function setHeadingLevel(line, level) {
  const match = line.match(/^(\s{0,3})(#{1,6})(\s+)([\s\S]*)$/)
  if (!match) throw new Error(`标题行格式不正确：${line.slice(0, 80)}`)
  return `${'#'.repeat(level)} ${match[4].trimStart()}`
}

export function formatHeading(level, text, anchorId) {
  const suffix = anchorId ? ` {#${anchorId}}` : ''
  return `${'#'.repeat(level)} ${String(text).trim()}${suffix}`
}

// 从渲染后的 HTML 中读取标题（id、级别、纯文本），用于右侧目录与章节导航。
export function headingsFromHtml(html) {
  const headings = []
  for (const match of html.matchAll(/<h([1-6])\b([^>]*)>([\s\S]*?)<\/h\1>/g)) {
    const id = /\bid="([^"]*)"/.exec(match[2])?.[1]
    if (!id) continue
    const navigationText = /\bdata-navigation-label="([^"]*)"/.exec(match[2])?.[1]
    headings.push({ depth: Number(match[1]), slug: decodeEntities(id), text: decodeEntities(match[3].replace(/<[^>]*>/g, '')).trim(), ...(navigationText ? { navigationText: decodeEntities(navigationText) } : {}) })
  }
  return headings
}

export function decodeEntities(value) {
  return value.replace(/&(?:amp|lt|gt|quot|#39|#(\d+)|#x([0-9a-f]+));/gi, (entity, decimal, hex) => {
    if (decimal || hex) {
      const point = parseInt(decimal ?? hex, decimal ? 10 : 16)
      return point <= 0x10ffff ? String.fromCodePoint(point) : entity
    }
    return { '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&#39;': "'" }[entity.toLowerCase()] ?? entity
  })
}

// 把标题列表整理成嵌套目录，可过滤隐藏标题。
export function headingTree(headings, hidden = new Set()) {
  const roots = []
  const stack = []
  for (const heading of headings) {
    if (hidden.has(heading.slug)) continue
    const node = { level: heading.depth, text: heading.navigationText || heading.text, ...(heading.navigationText ? { navigationText: heading.navigationText } : {}), anchor: heading.slug, children: [] }
    while (stack.length && stack.at(-1).level >= node.level) stack.pop()
    if (stack.length) stack.at(-1).children.push(node)
    else roots.push(node)
    stack.push(node)
  }
  return roots
}
