import { publicPage } from './public-routes.mjs'
import { localizedConfig } from '../../core/site/localization.mjs'
import { readFileSync } from 'node:fs'
import { collectFiles, safePath } from '../../core/filesystem/resource-files.mjs'
import { siteRoot } from '../../core/filesystem/paths.mjs'
import { readPublicRoutes, readSiteData } from './site-data.mjs'
import { createMarkdownRenderer } from '../../core/markdown/create-renderer.mjs'
import { manualMarkdown } from '../../core/markdown/manual-config.mjs'
import { headingsFromHtml } from '../../core/model/markdown.mjs'

export const readUsedResourceSources = () => readSiteData().usedResourceSources ?? []

export const generatedPages = () => collectFiles(siteRoot).filter(file => file.path.endsWith('.md')).map(file => file.path)

export const publicPages = () => generatedPages().map(relative => ({ relative, output: publicPage(relative, readPublicRoutes()) }))

export async function readPage(relative) {
  let filename
  try { filename = safePath(siteRoot, relative, { optional: true }) }
  catch (error) { error.status = 404; throw error }
  const data = readSiteData()
  const env = { relativePath: relative }
  const md = await createMarkdownRenderer(siteRoot, manualMarkdown(data.filesByProduct))
  let source
  try { source = readFileSync(filename, 'utf8') }
  catch (error) { if (error.code === 'ENOENT') error.status = 404; throw error }
  const tokens = md.parse(source, env)
  const html = md.renderer.render(tokens, md.options, env)
  // 模型输出的正文可能已是 HTML，不能只扫描 Markdown 的 heading_open token。
  const headings = headingsFromHtml(html)
  const route = relative === 'en/index.md' ? '/en/index.html' : '/' + relative.replace(/\.md$/, '.html')
  const sidebarKey = Object.keys(data.sidebar).filter(key => route.startsWith(key.replace(/\.md$/, '.html'))).sort((a, b) => b.length - a.length)[0] ?? '/'
  const convert = items => items.map(item => item.items
    ? { label: item.text, items: convert(item.items) }
    : { label: item.text.replaceAll('&amp;', '&'), link: item.link })
  const routeLanguage = localizedConfig(data.siteConfig, { path: route })
  const hidden = new Set(routeLanguage?.manuals?.[env.frontmatter.manualSlug]?.hiddenAnchors ?? [])
  const filterChapters = items => items.filter(item => !hidden.has(item.anchor)).map(item => ({ ...item, children: filterChapters(item.children ?? []) }))
  if (env.frontmatter.manualNavigation) env.frontmatter.manualNavigation = { ...env.frontmatter.manualNavigation, chapters: filterChapters(env.frontmatter.manualNavigation.chapters) }
  return { siteConfig: routeLanguage, frontmatter: env.frontmatter, html, headings: (env.frontmatter.softwareHeadings ?? headings).filter(heading => !hidden.has(heading.slug)), sidebar: convert(data.sidebar[sidebarKey] ?? []), route, usedResourceSources: data.resourceSourcesByPage?.[route] ?? [] }
}
