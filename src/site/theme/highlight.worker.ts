import { createHighlighterCore } from 'shiki/core'
import { createJavaScriptRegexEngine } from 'shiki/engine/javascript'
import githubLight from 'shiki/themes/github-light.mjs'
import githubDark from 'shiki/themes/github-dark.mjs'
import c from 'shiki/langs/c.mjs'
import cpp from 'shiki/langs/cpp.mjs'
import python from 'shiki/langs/python.mjs'
import bash from 'shiki/langs/bash.mjs'
import xml from 'shiki/langs/xml.mjs'
import json from 'shiki/langs/json.mjs'
import markdown from 'shiki/langs/markdown.mjs'

// 在工作线程中着色；耗时或异常时主页面仍可取消和下载。
self.onmessage = async (event: MessageEvent<{ code: string; language: string }>) => {
  let highlighter
  try {
    highlighter = await createHighlighterCore({
      themes: [githubLight, githubDark],
      langs: [c, cpp, python, bash, xml, json, markdown],
      engine: createJavaScriptRegexEngine({ target: 'ES2018', forgiving: true })
    })
    const lines = highlighter.codeToTokensWithThemes(event.data.code, {
      lang: event.data.language,
      themes: { light: 'github-light', dark: 'github-dark' }
    }).map((line) => line.map((token) => ({
      text: token.content,
      light: token.variants.light.color,
      dark: token.variants.dark.color,
      fontStyle: token.variants.light.fontStyle ?? 0
    })))
    self.postMessage({ lines })
  } catch {
    self.postMessage({ error: '代码高亮不可用，已切换为安全的纯文本显示。' })
  } finally {
    highlighter?.dispose()
  }
}