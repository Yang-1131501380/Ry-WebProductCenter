import { manualHeadings } from '../../core/markdown/manual-navigation.mjs'

export const headingText = (md, token) => md.renderer.renderInlineAsText(token?.children ?? [], md.options, {}).trim()

// Work on parsed headings so shell comments and fenced examples stay untouched.
export function headingSections(md, tokens) {
  const starts = tokens.flatMap((token, index) => token.type === 'heading_open' ? [index] : [])
  return starts.map((start, index) => ({
    level: Number(tokens[start].tag.slice(1)), text: headingText(md, tokens[start + 1]),
    anchor: tokens[start].attrGet('id'), tokens: tokens.slice(start, starts[index + 1])
  }))
}

export function setHeadingLevel(section, level) {
  section.tokens[0].tag = section.tokens[2].tag = `h${level}`
}

export function rewriteAnchorLinks(tokens, resolve) {
  for (const token of tokens) {
    const href = token.type === 'link_open' ? token.attrGet('href') : null
    if (href?.startsWith('#')) {
      let anchor
      try { anchor = decodeURIComponent(href.slice(1)) } catch { anchor = href.slice(1) }
      const destination = resolve(anchor)
      if (destination) token.attrSet('href', destination)
    }
    if (token.children) rewriteAnchorLinks(token.children, resolve)
  }
}

export function renderChapter(md, slug, id, title, tokens) {
  const headings = tokens.flatMap((token, index) => token.type === 'heading_open' && headingText(md, tokens[index + 1]) ? [{
    depth: Number(token.tag.slice(1)), slug: token.attrGet('id'), text: headingText(md, tokens[index + 1])
  }] : [])
  const root = headings[0]
  return {
    title, id, link: `/products/${slug}/${id}.html`,
    body: md.renderer.render(tokens, md.options, {}), headings,
    navigation: { level: 1, text: title, anchor: root.slug, children: manualHeadings(tokens, md).chapters }
  }
}
