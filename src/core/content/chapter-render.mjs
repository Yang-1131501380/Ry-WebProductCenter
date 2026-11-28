import { createMarkdownRenderer } from '../markdown/create-renderer.mjs'
import { manualMarkdown } from '../markdown/manual-config.mjs'

// Leave zero-width columns flexible, with a shared budget alongside explicit pixels.
export function resizedTableSizing(widths) {
  const total = widths.reduce((sum, width) => sum + width, 0)
  if (!total) return null
  return { minimum: `${total}px`, autoColumns: widths.filter(width => !width).length }
}

function previewSpreadsheetLink(href, filename = '') {
  try {
    const url = new URL(href, 'https://collab.invalid')
    if (!/\.xlsx$/i.test(filename || decodeURIComponent(url.pathname))) return null
    if (!(href.startsWith('/') && !href.startsWith('//') || url.protocol === 'https:')) return null
    return `/api/spreadsheet-preview?source=${encodeURIComponent(href)}`
  } catch (error) {
    if (error instanceof TypeError || error instanceof URIError) return null
    throw error
  }
}

async function createChapterRenderer() {
  const md = await createMarkdownRenderer(undefined, manualMarkdown())
  const link = md.renderer.rules.link_open ?? ((tokens, index, options, _env, self) => self.renderToken(tokens, index, options))
  md.renderer.rules.link_open = (...args) => {
    const token = args[0][args[1]]
    const href = token.attrGet('href') || ''
    const preview = args[3]?.spreadsheets && typeof href === 'string'
      ? (href.startsWith('/api/spreadsheet-preview?') ? href : previewSpreadsheetLink(href))
      : null
    if (preview) {
      token.attrSet('href', preview)
      token.attrSet('target', '_blank')
      token.attrSet('rel', 'noopener noreferrer')
    }
    return link(...args)
  }
  const table = md.renderer.rules.table_open
  if (table) {
    md.renderer.rules.table_open = (...args) => {
      const output = table(...args)
      const widths = args[0][args[1]].meta?.widths
      const sizing = Array.isArray(widths) ? resizedTableSizing(widths) : null
      return sizing?.autoColumns ? output.replace(/^<div /, `<div style="--collab-table-auto-columns:${sizing.autoColumns}" `) : output
    }
  }
  const html = md.renderer.rules.html_block
  if (html) {
    md.renderer.rules.html_block = (...args) => {
      const rendered = html(...args)
      const opening = /^<table(?:\s[^>]*)?>/i.exec(rendered)?.[0]
      if (!opening) return rendered
      const align = /\sdata-align="(left|center|right)"/i.exec(opening)?.[1] ?? 'left'
      const pair = opening.includes(' data-manual-image-pair=""') ? ' markdown-table--image-pair' : ''
      const resized = opening.includes(' data-manual-resized=""') ? ' markdown-table--resized' : ''
      return `<div class="markdown-table${pair}${resized}" data-align="${align}" tabindex="0" role="region" aria-label="${args[3]?.locale === 'en' ? 'Table' : '表格'}">${rendered}</div>\n`
    }
  }
  return md
}

let renderer
export async function renderChapterPage(source, id, locale, title = undefined, spreadsheets = false) {
  const md = await (renderer ??= createChapterRenderer())
  const env = { relativePath: `${id}.md`, locale, spreadsheets }
  const tokens = md.parse(source, env)
  const headings = tokens.flatMap((token, index) => {
    if (token.type !== 'heading_open') return []
    const text = md.renderer.renderInlineAsText(tokens[index + 1]?.children ?? [], md.options, env).trim()
    return [{ text, anchor: token.attrGet('id'), level: Number(token.tag.slice(1)) }]
  })
  const hasOwnTitle = tokens[0]?.tag === 'h1' && headings[0]?.text === title?.trim()
  return { html: md.renderer.render(tokens, md.options, env), headings, hasOwnTitle }
}

export async function renderChapterMarkdown(source, id, locale) {
  return (await renderChapterPage(source, id, locale)).html
}
