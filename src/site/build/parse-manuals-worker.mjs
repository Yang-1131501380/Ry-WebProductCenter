import { parentPort, workerData } from 'node:worker_threads'
import { createMarkdownRenderer, disposeMdItInstance } from '../../core/markdown/create-renderer.mjs'
import { manualHeadings, manualMarkdownOptions } from '../../core/markdown/manual-navigation.mjs'

try {
  const md = await createMarkdownRenderer(workerData.siteSourceRoot, { ...manualMarkdownOptions, highlight: () => '' })
  const parsed = {}
  for (const record of workerData.records) {
    const documentHeader = record.markdown.match(/^---\r?\n[\s\S]*?\r?\n---(?:\r?\n|$)/)?.[0] ?? ''
    const headerLines = (documentHeader.match(/\n/g) ?? []).length
    const env = { path: record.sourceFile, realPath: record.sourceFile, relativePath: `products/${record.slug}/index.md` }
    const tokens = md.parse(record.markdown, env)
    const references = []
    const images = []
    const visit = (children) => {
      for (const token of children) {
        const value = token.type === 'image' ? token.attrGet('src') : token.type === 'link_open' ? token.attrGet('href') : null
        if (value) references.push(value)
        if (token.type === 'image' && value) images.push(value)
        if (token.children) visit(token.children)
      }
    }
    visit(tokens)
    parsed[record.slug] = { sha256: record.sha256, logicKey: workerData.logicKey, references, images, sections: tokens.flatMap((token, index) => token.type === 'heading_open' && token.tag === 'h1' ? [{ line: token.map[0] + headerLines, title: md.renderer.renderInlineAsText((tokens[index + 1].children ?? []).filter(child => child.type !== 'html_inline'), md.options, {}).trim() }] : []), navigation: manualHeadings(tokens, md), frontmatter: env.frontmatter ?? {} }
  }
  parentPort.postMessage(parsed)
} finally { disposeMdItInstance() }
