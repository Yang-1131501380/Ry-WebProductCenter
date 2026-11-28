import markdownItMark from 'markdown-it-mark'

export const manualMarkdownOptions = { math: true, anchor: { level: [1, 2, 3, 4, 5, 6] }, config(md) { md.use(markdownItMark) } }

export function manualHeadings(tokens, md) {
  const headings = tokens.flatMap((token, index) => {
    if (token.type !== 'heading_open') return []
    const inline = tokens[index + 1]
    const text = md.renderer.renderInlineAsText((inline?.children ?? []).filter((child) => child.type !== 'html_inline'), md.options, {})
    if (!text.trim()) return []
    return [{ level: Number(token.tag.slice(1)), text: md.utils.unescapeAll(text).trim(), anchor: token.attrGet('id'), children: [] }]
  })
  const main = headings[0]?.level === 1 ? headings.shift() : null
  const chapters = []
  const stack = []
  for (const heading of headings) {
    if (!heading.anchor) throw new Error(`标题缺少 Markdown 锚点：${heading.text}`)
    while (stack.length && stack.at(-1).level >= heading.level) stack.pop()
    const siblings = stack.at(-1)?.children ?? chapters
    siblings.push(heading)
    stack.push(heading)
  }
  return { title: main?.text, chapters }
}
