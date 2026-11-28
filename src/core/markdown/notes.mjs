import { noteTitle } from '../content/manual-layout.mjs'

export function markdownNotes(md) {
  md.core.ruler.push('manual-notes', ({ tokens }) => {
    for (let index = 0; index < tokens.length; index++) {
      const quote = tokens[index]
      if (quote.type !== 'blockquote_open' || tokens[index + 1]?.type !== 'paragraph_open') continue
      const title = noteTitle(tokens[index + 2]?.content)
      if (!title) continue
      const close = tokens.findIndex((token, i) => i > index && token.type === 'blockquote_close' && token.level === quote.level)
      quote.type = 'manual_note_open'
      quote.meta = { ...quote.meta, title }
      tokens[close].type = 'manual_note_close'
      tokens.splice(index + 1, 3)
    }
  })
  md.renderer.rules.manual_note_open = (tokens, index) => {
    const title = md.utils.escapeHtml(tokens[index].meta.title)
    return `<div class="manual-note" role="note" data-note-title="${title}"><div class="manual-note__title">${title}</div><div class="manual-note__body">\n`
  }
  md.renderer.rules.manual_note_close = () => '</div></div>\n'
}
