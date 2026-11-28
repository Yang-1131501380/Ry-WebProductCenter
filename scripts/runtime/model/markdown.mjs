// 迁移预演使用的 Markdown 文本工具：按标题切片与相对资源链接改写。
// 标题解析与锚点规则已下沉到 src/core/model/markdown.mjs，与渲染器共用。
import { parseSections, sectionBody } from '../../../src/core/model/markdown.mjs'

export { createHeadingParser, headingInlineText, parseSections, sectionBody, setHeadingLevel, formatHeading } from '../../../src/core/model/markdown.mjs'

const FRONTMATTER = /^---\r?\n[\s\S]*?\r?\n---(?:\r?\n|$)/
export function splitDocument(text) {
  const match = text.match(FRONTMATTER)
  const prefix = match?.[0] ?? ''
  const content = text.slice(prefix.length)
  return { prefix, content, lines: content.split(/\r?\n/) }
}

// 按锚点切出章节正文片段（用于上位机通用安装段落的引用）。
export function sliceByAnchors(md, content, { fromAnchor = null, toAnchor = null } = {}) {
  const lines = content.split(/\r?\n/)
  const sections = parseSections(md, content)
  const fromIndex = fromAnchor ? sections.findIndex(section => section.anchor === fromAnchor) : 0
  const toIndex = toAnchor ? sections.findIndex(section => section.anchor === toAnchor) : sections.length
  if (fromAnchor && fromIndex < 0) throw new Error(`找不到引用起始锚点：${fromAnchor}`)
  if (toAnchor && toIndex < 0) throw new Error(`找不到引用结束锚点：${toAnchor}`)
  if (fromIndex < 0 || toIndex < 0 || toIndex < fromIndex) throw new Error('引用片段范围不正确。')
  const list = sections.slice(fromIndex, toIndex)
  if (!list.length) throw new Error('引用片段为空。')
  return { sections: list, lines, startLine: list[0].startLine, endLine: list[list.length - 1].endLine }
}
