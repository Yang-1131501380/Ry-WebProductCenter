// 迁移与共用渲染的等价闸门：路由、锚点、渲染一致性、源行覆盖、资源引用。
import { existsSync, readFileSync, statSync } from 'node:fs'
import path from 'node:path'
import { collectFiles } from '../../../src/core/filesystem/resource-files.mjs'
import { createMarkdownRenderer } from '../../../src/core/markdown/create-renderer.mjs'
import { manualMarkdown } from '../../../src/core/markdown/manual-config.mjs'
import { generatedRoot, siteSourceRoot } from '../../../src/core/filesystem/paths.mjs'
import { flattenChapters } from '../../../src/core/model/validate.mjs'
import { createModelRenderer } from '../../../src/core/model/render.mjs'
import { assetPublication } from '../../../src/core/content/asset-publication.mjs'
import { createHeadingParser } from '../../../src/core/model/markdown.mjs'
import { collectLinkTargets } from '../../../src/core/content/relative-links.mjs'

const MODEL_ROUTE_SUFFIX = /\.md$/

export function generatedRoutes() {
  return collectFiles(path.join(generatedRoot, 'site'))
    .filter(file => file.path.endsWith('.md') && !file.path.includes('/previews/'))
    .map(file => ({ route: `/${file.path.replace(MODEL_ROUTE_SUFFIX, '.html')}`, file: file.path }))
}

export async function runParity({ root, model, files, workspace, materialized }) {
  const routes = generatedRoutes()
  const workspaceMd = await createMarkdownRenderer(siteSourceRoot, manualMarkdown(workspace.data.filesByProduct))
  const md = await createMarkdownRenderer(siteSourceRoot, manualMarkdown({}))
  const renderer = createModelRenderer({ root, model, files, markdown: md })
  const heading = createHeadingParser()
  const gates = []
  const issues = []
  const addIssue = (gate, path, message) => issues.push({ gate, path, message })
  const manualByPath = new Map()
  for (const manual of Object.values(model.manuals)) {
    for (const chapter of flattenChapters(manual.chapters)) manualByPath.set(chapter.path, { manual, chapter })
  }

  // ---- Gate 1：路由集合 ----
  const normalizeRoute = route => route === '/index.html' ? '/' : route
  const currentRoutes = new Set(routes.map(entry => normalizeRoute(entry.route)))
  const modelRoutes = new Set(Object.values(model.pages.pages).map(page => normalizeRoute(page.path)))
  for (const manual of Object.values(model.manuals)) for (const chapter of flattenChapters(manual.chapters)) modelRoutes.add(normalizeRoute(chapter.path))
  const missingRoutes = [...currentRoutes].filter(route => !modelRoutes.has(route))
  const extraRoutes = [...modelRoutes].filter(route => !currentRoutes.has(route))
  for (const route of missingRoutes) addIssue('routes', route, '模型缺少现有公开路由。')
  for (const route of extraRoutes) addIssue('routes', route, '模型包含现有站点不存在的路由。')
  gates.push({ id: 'routes', title: '公开路由一致', ok: !missingRoutes.length && !extraRoutes.length, details: { current: currentRoutes.size, model: modelRoutes.size, missing: missingRoutes, extra: extraRoutes } })

  // ---- Gate 2/3：共用渲染器与锚点 ----
  const routeFile = new Map(routes.map(entry => [entry.route, entry.file]))
  const renderIssues = []
  const anchorIssues = []
  let compared = 0
  for (const [route, meta] of manualByPath) {
    const relative = routeFile.get(route)
    if (!relative) { anchorIssues.push({ path: route, message: '缺少当前生成页面。' }); continue }
    const currentSource = readFileSync(path.join(generatedRoot, 'site', relative), 'utf8')
    const currentRendered = currentBody(currentSource, relative, workspaceMd)
    const page = renderer.renderManualPage(meta.manual.id, meta.chapter.id)
    compared++
    const currentHtml = normalizeForCompare(currentRendered)
    const newHtml = normalizeForCompare(page.content)
    if (currentHtml !== newHtml) renderIssues.push({ path: route, message: diffExcerpt(currentHtml, newHtml) })
    const covered = new Set(extractIds(page.content))
    for (const id of extractIds(currentRendered)) if (!covered.has(id)) anchorIssues.push({ path: route, message: `缺少公开锚点：${id}` })
  }
  for (const issue of renderIssues) addIssue('render', issue.path, issue.message)
  for (const issue of anchorIssues) addIssue('anchors', issue.path, issue.message)
  gates.push({ id: 'anchors', title: '公开锚点保留', ok: !anchorIssues.length, details: { compared } })
  gates.push({ id: 'render', title: '共用渲染与现有输出一致', ok: !renderIssues.length, details: { compared, mismatches: renderIssues.length } })

  // ---- Gate 3b：首页与分类页 ----
  const pageIssues = []
  let pagesCompared = 0
  for (const page of model.pages.pages) {
    if (!['home', 'category'].includes(page.kind)) continue
    const relative = page.path === '/' ? 'index.md' : `${page.path.replace(/^\//, '').replace(/\.html$/, '.md')}`
    const currentSource = readFileSync(path.join(generatedRoot, 'site', relative), 'utf8')
    const currentRendered = currentBody(currentSource, relative, workspaceMd)
    const rendered = renderer.renderPage(page.id)
    pagesCompared++
    if (normalizeForCompare(rendered.content) !== normalizeForCompare(currentRendered)) pageIssues.push({ path: page.path, message: diffExcerpt(normalizeForCompare(currentRendered), normalizeForCompare(rendered.content)) })
    const frontmatter = JSON.parse(currentSource.slice(4, currentSource.indexOf('\n---', 4)))
    const keys = page.kind === 'home' ? ['title', 'description', 'pageClass'] : ['title', 'pageClass', 'noindex']
    for (const key of keys) {
      const left = key === 'noindex' ? Boolean(rendered[key]) : rendered[key]
      const right = key === 'noindex' ? Boolean(frontmatter[key]) : frontmatter[key]
      if (left === undefined && right === undefined) continue
      if (JSON.stringify(left) !== JSON.stringify(right)) pageIssues.push({ path: page.path, message: `页面元数据 ${key} 不一致：${JSON.stringify(left)} / ${JSON.stringify(right)}` })
    }
  }
  for (const issue of pageIssues) addIssue('pages', issue.path, issue.message)
  gates.push({ id: 'pages', title: '首页与分类页共用渲染一致', ok: !pageIssues.length, details: { compared: pagesCompared, mismatches: pageIssues.length } })

  // ---- Gate 4：源 Markdown 行覆盖 ----
  const coverageIssues = []
  const owned = new Map()
  for (const range of materialized.coverage.owned) {
    if (!owned.has(range.file)) owned.set(range.file, [])
    owned.get(range.file).push(range)
  }
  for (const manual of workspace.manuals) {
    const text = readFileSync(path.join(root, manual.source), 'utf8')
    const content = splitContent(text)
    const lines = content.split(/\r?\n/)
    const owner = new Array(lines.length).fill(null)
    for (const range of owned.get(manual.source) ?? []) {
      for (let line = range.startLine; line < Math.min(range.endLine, lines.length); line++) {
        const key = `${range.manualId}/${range.chapterId}`
        if (owner[line] && owner[line] !== key) coverageIssues.push({ path: `${manual.source}:${line + 1}`, message: `源行被多个章节占用：${owner[line]} 与 ${key}` })
        owner[line] = key
      }
    }
    for (const range of materialized.coverage.excluded.filter(item => item.file === manual.source)) {
      for (let line = range.startLine; line < Math.min(range.endLine, lines.length); line++) owner[line] = owner[line] ?? `excluded:${range.reason}`
    }
    for (let line = 0; line < lines.length; line++) if (!owner[line] && lines[line].trim()) coverageIssues.push({ path: `${manual.source}:${line + 1}`, message: `源行未归属任何章节：${lines[line].slice(0, 60)}` })
  }
  for (const issue of coverageIssues) addIssue('coverage', issue.path, issue.message)
  gates.push({ id: 'coverage', title: '源内容逐行归属', ok: !coverageIssues.length, details: { files: workspace.manuals.length, owned: materialized.coverage.owned.length, excluded: materialized.coverage.excluded.length, referenced: materialized.coverage.referenced.length } })

  // ---- Gate 5：资源引用与登记 ----
  const assetIssues = []
  const registryBySource = new Map()
  for (const asset of Object.values(model.assets.assets)) if (asset.kind !== 'site-image') registryBySource.set(contentSource(asset.source), asset)
  for (const [relative, entry] of Object.entries(workspace.data.attachments)) {
    const source = contentSource(entry.source)
    const asset = registryBySource.get(source)
    if (!asset) { assetIssues.push({ path: entry.source, message: '附件缺少模型资源登记。' }); continue }
    if (asset.sha256 !== entry.sha256) assetIssues.push({ path: entry.source, message: '附件哈希与生成结果不一致。' })
    const url = assetPublication(asset, model.manuals).url
    let decoded
    try { decoded = decodeURIComponent(url) } catch { decoded = url }
    let expected
    try { expected = decodeURIComponent(relative) } catch { expected = relative }
    if (decoded !== `/${expected}`) assetIssues.push({ path: entry.source, message: `附件地址不一致：${url}` })
  }
  for (const asset of Object.values(model.assets.assets)) {
    const filename = path.join(root, asset.kind === 'site-image' ? asset.source : contentSource(asset.source))
    if (!existsSync(filename)) { assetIssues.push({ path: asset.source, message: '资源文件不存在。' }); continue }
    if (asset.size !== undefined && statSync(filename).size !== asset.size) assetIssues.push({ path: asset.source, message: '资源大小与登记不一致。' })
  }
  for (const [file, content] of files.entries()) {
    if (!file.endsWith('.md')) continue
    for (const rawTarget of collectLinkTargets(heading, content)) {
      if (!/^(?:\.\/)?(?:assets\/|\.\.\/)/.test(rawTarget)) continue
      let target = rawTarget
      try { target = decodeURIComponent(rawTarget) } catch { /* 原样检查 */ }
      const sourcePath = resolveFrom(path.posix.dirname(file), target)
      if (!sourcePath || !existsSync(path.join(root, sourcePath))) assetIssues.push({ path: file, message: `引用资源不存在：${rawTarget}` })
      else if (!registryBySource.has(sourcePath)) assetIssues.push({ path: file, message: `引用资源未登记：${rawTarget}` })
    }
  }
  for (const issue of assetIssues) addIssue('assets', issue.path, issue.message)
  gates.push({ id: 'assets', title: '图片、附件与下载引用完整', ok: !assetIssues.length, details: { attachments: Object.keys(workspace.data.attachments).length, registered: registryBySource.size } })

  return { gates, issues, compared, renderer }
}

function contentSource(source) {
  return `content/${source.replace(/^content\//, '')}`
}

function currentBody(source, relative, workspaceMd) {
  const body = source.replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n\r?\n?/, '')
  // 生成页可能存储 HTML 或 Markdown 源，统一为 HTML 后比较。
  return /^\s*</.test(body) ? body : workspaceMd.render(source, { relativePath: relative })
}

function splitContent(text) {
  const match = text.match(/^---\r?\n[\s\S]*?\r?\n---(?:\r?\n|$)/)
  return text.slice(match?.[0]?.length ?? 0)
}

function resolveFrom(directory, target) {
  const parts = target.split(/[?#]/, 1)[0]
  const segments = []
  for (const segment of `${directory}/${parts}`.split('/')) {
    if (!segment || segment === '.') continue
    if (segment === '..') { if (!segments.length) return null; segments.pop(); continue }
    segments.push(segment)
  }
  return segments.join('/')
}

// 仅忽略媒体加载属性与视频组件序列化差异，正文和锚点完整参与比较。
export function normalizeForCompare(html) {
  return html
    .replace(/\sloading="(?:eager|lazy)"/g, '')
    .replace(/\sdecoding="(?:async|sync|auto)"/g, '')
    .replace(/data-manual-video="([^"]*)"/g, (match, raw) => {
      try {
        const value = JSON.parse(decodeHtmlAttribute(raw))
        return `data-manual-video="${JSON.stringify({ id: value.id, url: value.url })}"`
      } catch { return match }
    })
    .split('\n').map(line => line.replace(/[ \t]+$/, '')).filter(line => line.trim()).join('\n')
}

function decodeHtmlAttribute(value) {
  return value.replace(/&(?:amp|lt|gt|quot|#39|#(\d+)|#x([0-9a-f]+));/gi, (entity, decimal, hex) => {
    if (decimal || hex) {
      const point = parseInt(decimal ?? hex, decimal ? 10 : 16)
      return point <= 0x10ffff ? String.fromCodePoint(point) : entity
    }
    return { '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&#39;': "'" }[entity.toLowerCase()] ?? entity
  })
}

export function extractIds(html) {
  return [...html.matchAll(/\bid="([^"]*)"/g)].map(match => match[1])
}

function diffExcerpt(left, right) {
  const leftLines = left.split('\n')
  const rightLines = right.split('\n')
  const length = Math.max(leftLines.length, rightLines.length)
  for (let index = 0; index < length; index++) {
    if (leftLines[index] === rightLines[index]) continue
    const a = leftLines[index] ?? ''
    const b = rightLines[index] ?? ''
    let at = 0
    while (at < a.length && at < b.length && a[at] === b[at]) at++
    return `第 ${index + 1} 行第 ${at + 1} 字符不同：当前 ${JSON.stringify(a.slice(at, at + 160))} / 新渲染 ${JSON.stringify(b.slice(at, at + 160))}`
  }
  return '渲染结果存在未知差异。'
}
