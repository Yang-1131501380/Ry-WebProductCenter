import { remarkMark } from 'remark-mark-highlight'
import { highlightColors, highlightColor, highlightColorComment } from '../content/manual-layout.mjs'

export function remarkHighlight() {
  remarkMark.call(this)
  // Escape literal == delimiters while leaving single equals in formulas alone.
  const extensions = this.data().toMarkdownExtensions
  const original = extensions.at(-1)
  const extension = { ...original, handlers: { ...original.handlers }, unsafe: [...original.unsafe] }
  extensions[extensions.length - 1] = extension
  extension.unsafe = extension.unsafe.flatMap(rule => [{ ...rule, before: '=' }, { ...rule, after: '=' }])
  const serialize = extension.handlers.mark
  extension.handlers.mark = (node, parent, state, info) => {
    const serialized = serialize(node, parent, state, info)
    // == delimiters require non-whitespace edges; entities keep selected spaces.
    const inner = serialized.slice(2, -2).replace(/^\s+|\s+$/g, spaces => [...spaces].map(character => `&#x${character.codePointAt(0).toString(16)};`).join(''))
    const content = `==${inner}==`
    const color = node.data?.color ?? highlightColors[0].color
    const following = parent?.children?.[parent.children.indexOf(node) + 1]
    // Separate adjoining colors so their == delimiters cannot merge.
    if (color === highlightColors[0].color && following?.type !== 'mark') return content
    const comment = highlightColorComment(color)
    highlightColor(comment)
    return content + comment
  }
  extension.handlers.mark.peek = serialize.peek
}
