import MarkdownIt from 'markdown-it'
import anchor from 'markdown-it-anchor'
import attrs from 'markdown-it-attrs'
import matter from 'gray-matter'
import mathjax from 'markdown-it-mathjax3'
import { createHighlighter } from 'shiki'

import { headingSlug } from './heading-slug.mjs'
export { headingSlug }

let highlighter
export async function createMarkdownRenderer(_root, options = {}) {
  if (!options.highlight && !highlighter) highlighter = createHighlighter({
    themes: ['github-light', 'github-dark'], langs: ['bash', 'c', 'cpp', 'python', 'json', 'javascript', 'typescript', 'xml', 'yaml', 'plaintext']
  })
  const colors = options.highlight ? undefined : await highlighter
  const md = new MarkdownIt({ html: true, linkify: true, ...options,
    highlight: options.highlight ?? ((code, language) => {
      const lang = colors.getLoadedLanguages().includes(language) ? language : 'text'
      return colors.codeToHtml(code, { lang, themes: { light: 'github-light', dark: 'github-dark' } })
    })
  })
  md.linkify.set({ fuzzyLink: false })
  md.use(attrs)
  md.use(anchor, {
    level: [1, 2, 3, 4, 5, 6], slugify: headingSlug,
    getTokensText: tokens => tokens.filter(token => !['html_inline', 'emoji'].includes(token.type)).map(token => token.content).join(''),
    ...options.anchor
  })
  if (options.math) md.use(mathjax)
  const parse = md.parse.bind(md)
  md.parse = (source, env = {}) => {
    const document = matter(source)
    env.content = document.content
    env.frontmatter = { ...env.frontmatter, ...document.data }
    return parse(document.content, env)
  }
  await options.config?.(md)
  const fence = md.renderer.rules.fence
  md.renderer.rules.fence = (tokens, index, options, env, self) => {
    const language = tokens[index].info.trim().split(/\s+/)[0] || 'text'
    const copy = '<button type="button" class="code-copy" aria-label="复制代码" title="复制代码"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><rect x="8" y="8" width="12" height="13" rx="2"/><path d="M16 8V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h3"/></svg><span data-copy-label aria-live="polite">复制</span></button>'
    const source = `<template class="code-copy-source">${md.utils.escapeHtml(tokens[index].content)}</template>`
    return `<div class="manual-code-block language-${md.utils.escapeHtml(language)}">${copy}${source}${fence(tokens, index, options, env, self)}</div>\n`
  }
  md.renderAsync = async (source, env = {}) => md.render(source, env)
  return md
}

export function disposeMdItInstance() { /* Renderers are independent; only the immutable highlighter is shared. */ }
