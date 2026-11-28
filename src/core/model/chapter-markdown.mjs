import { parseSections, sectionBody, formatHeading } from './markdown.mjs'

export function chapterMarkdownPart(fragment, chapterOf, read, parser) {
  if (fragment.kind === 'markdown') return { file: fragment.file, text: read(fragment.file) }
  const { source: file } = chapterOf(fragment.manualId, fragment.chapterId)
  if (!file) throw Error(`引用片段缺少来源正文：${fragment.manualId}/${fragment.chapterId}`)
  const text = read(file)
  const sections = parseSections(parser, text)
  const stop = fragment.toAnchor ? sections.findIndex(section => section.anchor === fragment.toAnchor) : sections.length
  if (stop < 0) throw Error(`引用片段缺少结束锚点：${fragment.toAnchor}`)
  const lines = text.split(/\r?\n/)
  const transformed = []
  for (const section of sections.slice(0, stop)) {
    const body = sectionBody(section, lines)
    const level = fragment.transform.headingLevels[section.level]
    if (level == null) {
      if (body.trim()) transformed.push(body)
      continue
    }
    const display = fragment.transform.rename?.[section.text] ?? section.text
    const anchor = `${fragment.transform.anchorPrefix ?? ''}${section.anchor}`
    const heading = formatHeading(level, display, anchor)
    transformed.push(body.trim() ? `${heading}\n\n${body}` : heading)
  }
  return { file, text: `## ${fragment.group.title} {#${fragment.group.id}}\n\n${transformed.join('\n\n')}` }
}
