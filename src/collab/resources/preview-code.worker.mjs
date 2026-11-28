import { escapeHtml, coloredLines } from './preview-render.mjs'
import { parentPort, workerData } from 'node:worker_threads'
import { createHighlighterCore } from 'shiki/core'
import { createJavaScriptRegexEngine } from 'shiki/engine/javascript'
import githubLight from 'shiki/themes/github-light.mjs'

try {
  const { code, language } = workerData
  const grammar = await import(`shiki/langs/${language}.mjs`)
  const highlighter = await createHighlighterCore({
    themes: [githubLight], langs: [grammar.default], engine: createJavaScriptRegexEngine({ forgiving: true }),
  })
  try {
    const { tokens } = highlighter.codeToTokens(code, { lang: language, theme: 'github-light' })
    const html = coloredLines(tokens.map(line => line.map(token =>
      `<span style="color:${token.color}">${escapeHtml(token.content)}</span>`).join('')))
    parentPort.postMessage({ html })
  } finally { highlighter.dispose() }
} catch {
  parentPort.postMessage({})
}
