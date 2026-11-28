import { manualMarkdownOptions } from './manual-navigation.mjs'
import { markdownLinks } from './links.mjs'
import { productMarkdown } from './resources.mjs'
import { markdownTables } from './tables.mjs'
import { markdownLayout } from './layout.mjs'
import { markdownNotes } from './notes.mjs'

// 构建与验证通过同一个入口启用正文规则，插件顺序只在这里维护。
export function manualMarkdown(filesByProduct = {}) {
  return {
    ...manualMarkdownOptions,
    config(md) {
      manualMarkdownOptions.config(md)
      markdownLinks(md)
      productMarkdown(md, filesByProduct)
      markdownNotes(md)
      markdownLayout(md)
      markdownTables(md)
    }
  }
}
