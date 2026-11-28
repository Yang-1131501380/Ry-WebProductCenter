import { CONTENT_CATEGORIES } from '../../core/content/layout.mjs'
import { docsMount } from '../../core/content/collab-paths.mjs'
import { snapshotPaths } from './snapshot-input.mjs'
import { verifySnapshot } from './verify-snapshot.mjs'
import path from 'node:path'
import { lstatSync, readFileSync, readdirSync } from 'node:fs'
import MarkdownIt from 'markdown-it'
import { docsBase, docsSite } from './public-url.mjs'
import { docsOrigin, projectRoot, sitePaths } from '../../core/filesystem/paths.mjs'
import { safePath, slash } from '../../core/filesystem/resource-files.mjs'
import { ARCHIVE_DATA_LIMIT, PREVIEW_DATA_LIMIT, validateArchiveIndex, validatePreviewData } from '../../core/content/file-preview-data.mjs'

import { deliveryTarget } from './resource-delivery.mjs'

const { unescapeAll } = new MarkdownIt().utils
const retiredRoute = pathname => /\/chapter-[a-f0-9]{10}\.html$/i.test(pathname) || /\/previews\/[^/]+-[a-f0-9]{20}\.html$/i.test(pathname)

export class SiteOutputValidationError extends Error {
  constructor(issues) {
    super(`资料站产物校验失败（${issues.length} 项）：\n${issues.slice(0, 30).map(issue => `  ${issue}`).join('\n')}${issues.length > 30 ? '\n  其余问题见 error.issues。' : ''}`)
    this.name = 'SiteOutputValidationError'
    this.code = 'SITE_OUTPUT_INVALID'
    this.issues = issues
  }
}

function attributes(tag) {
  const values = new Map()
  for (const match of tag.matchAll(/([^\s=<>/]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/g)) {
    values.set(match[1].toLowerCase(), unescapeAll(match[2] ?? match[3] ?? match[4]))
  }
  return values
}

function srcsetUrls(value) {
  const urls = []
  let remaining = value
  while (remaining) {
    remaining = remaining.replace(/^[\s,]+/, '')
    const match = /^(\S+)([\s\S]*)$/.exec(remaining)
    if (!match) break
    const candidate = match[1]
    urls.push(candidate.replace(/,+$/, ''))
    remaining = match[2]
    // data URL 内的逗号属于地址；候选之间的描述符才以逗号结束。
    if (!candidate.endsWith(',')) {
      const comma = remaining.indexOf(',')
      remaining = comma === -1 ? '' : remaining.slice(comma + 1)
    }
  }
  return urls
}

function htmlReferences(text) {
  const ids = new Set(), urls = new Set(), previews = [], bundleLinks = []
  // 脚本与样式正文不是 HTML；保留开始标签以检查它们的 src/href。
  const markup = text.replace(/<!--[\s\S]*?-->/g, '').replace(/(<(script|style)\b[^>]*>)[\s\S]*?<\/\2\s*>/gi, '$1')
  for (const match of markup.matchAll(/<[a-z][\w:-]*\b(?:[^>"']|"[^"]*"|'[^']*')*>/gi)) {
    const values = attributes(match[0])
    if (values.has('data-category-bundle')) bundleLinks.push(values.get('href'))
    if (values.has('data-file-preview')) previews.push(values)
    if (values.has('id')) ids.add(values.get('id'))
    if (/^<a\b/i.test(match[0]) && values.has('name')) ids.add(values.get('name'))
    for (const key of ['href', 'src', 'poster']) if (values.has(key)) urls.add(values.get(key))
    if (values.has('srcset')) for (const url of srcsetUrls(values.get('srcset'))) urls.add(url)
  }
  return { ids, urls, previews, bundleLinks }
}

const retiredRoots = new Set(['_astro', 'pagefind', 'file-previews', 'archive-indexes', 'bundles', 'attachments'])
const assetRoots = new Set(['bundle', 'search', 'previews', 'archives'])

function checkPublicEntry(entry, prefix, relative, issues) {
  if (!prefix && retiredRoots.has(entry.name)) issues.push(`${relative}：旧版资产目录不允许发布。`)
  if (prefix === 'assets/' && (!entry.isDirectory() || !assetRoots.has(entry.name))) issues.push(`${relative}：资产归属目录无效。`)
  if (['products/', 'en/products/'].includes(prefix) && (!entry.isDirectory() || !CONTENT_CATEGORIES.includes(entry.name))) issues.push(`${relative}：产品页面必须按品类分层。`)
  if (!entry.isFile()) return
  const pageOrSiteFile = /(?:\.html$|^(?:favicon\.png|robots\.txt|sitemap(?:-[a-z0-9]+)?\.xml)$)/
  const siteAsset = /^(?:assets\/(?:previews|archives)\/[^/]+\.json$|assets\/bundle\/.+\.(?:css|js|mjs|woff2?|ttf|otf|png|webp|svg|jpg|jpeg|wasm)$|assets\/search\/.+\.(?:css|js|json|wasm|pagefind|pf_[a-z]+|pfdl)$)/
  if (relative.startsWith('assets/') ? !siteAsset.test(relative) : !pageOrSiteFile.test(relative)) issues.push(`${relative}：不属于公开页面或系统资产，原件须从 CDN 交付。`)
}

async function checkBundleLinks(documents, issues) {
  const { bundleKeyPattern, categoryBundleUrl, isBundleFilename } = await import('./category-bundle-delivery.mjs')
  for (const [source, document] of documents) for (const href of document.bundleLinks) {
    const url = URL.parse(href ?? '')
    const key = url?.pathname.slice(1) ?? ''
    const name = url?.searchParams.get('attname') ?? ''
    if (url?.origin !== deliveryTarget.domain || !bundleKeyPattern.test(key) ||
        !isBundleFilename(name) || href !== categoryBundleUrl(key, name)) issues.push(`${source}：分类包下载地址不符合七牛规范：${href ?? ''}`)
  }
}

function checkPublicLayout(outDir, files, documents, issues) {
  const scripts = [...files].filter(file => /^assets\/bundle\/.+\.js$/.test(file))
  if (!scripts.some(file => readFileSync(path.join(outDir, file), 'utf8').includes('/assets/search/'))) issues.push('搜索客户端未加载 assets/search/。')
  for (const asset of ['assets/search/pagefind.js', 'assets/search/pagefind-entry.json']) if (!files.has(asset)) issues.push(`${asset}：搜索索引不完整。`)
  for (const directory of ['bundle', 'previews', 'archives']) if (![...files].some(file => file.startsWith(`assets/${directory}/`))) issues.push(`assets/${directory}/：缺少运行时资产。`)
  for (const page of ['protocols/index.html', 'en/protocols/index.html']) if (!documents.has(page)) issues.push(`${page}：缺少协议总览。`)
  for (const locale of ['', 'en/']) for (const category of CONTENT_CATEGORIES) {
    const prefix = `${locale}products/${category}/`
    if (![...documents.keys()].some(file => file.startsWith(prefix))) issues.push(`${prefix}：缺少品类页面。`)
  }
}

/** 只读检查本次暂存产物或已切换的正式产物，不生成页面、写缓存或访问网络。 */
export async function verifySiteOutput({ root = projectRoot, outDir = sitePaths(root).distRoot, snapshotDir } = {}) {
  root = path.resolve(root)
  outDir = path.resolve(outDir)
  const paths = sitePaths(root)
  const staged = /^build-[a-zA-Z0-9]{6}\/dist$/.test(slash(path.relative(paths.buildCacheRoot, outDir)))
  if (snapshotDir) {
    if (outDir !== snapshotPaths(snapshotDir).outDir) throw Error('快照产物目录不符。')
  } else {
    if (outDir !== paths.distRoot && !staged) throw new Error('产物校验只接受本站正式目录或受限构建暂存目录。')
    safePath(root, slash(path.relative(root, outDir)))
  }
  if (!lstatSync(outDir).isDirectory()) throw new Error('资料站产物不是目录。')

  const mountFile = snapshotDir && path.join(snapshotDir,'input/mount.json')
  const mount = mountFile && lstatSync(mountFile,{throwIfNoEntry:false}) ? JSON.parse(readFileSync(mountFile,'utf8')) : null
  const base = mount ? (mount.base ?? docsMount).replace(/\/$/, '') : docsBase
  const site = mount?.origin ?? docsSite
  const localOrigins = new Set(mount ? [site] : [docsSite,docsOrigin])
  const withoutBase = pathname => pathname===base ? '/' : pathname.startsWith(base+'/') ? pathname.slice(base.length) : pathname
  const issues = [], files = new Set(), documents = new Map(), sitemaps = new Map()
  const visit = (directory, prefix = '') => {
    for (const entry of readdirSync(directory, { withFileTypes: true })) {
      const relative = prefix + entry.name
      if (!snapshotDir) checkPublicEntry(entry, prefix, relative, issues)
      if (entry.isSymbolicLink() || (!entry.isFile() && !entry.isDirectory())) {
        issues.push(`${relative}：产物不能包含符号链接、目录联接或特殊文件。`)
        continue
      }
      if (entry.isDirectory()) visit(path.join(directory, entry.name), relative + '/')
      else {
        files.add(relative)
        if (/^(?:\.git|\.cache|\.admin-data|\.generated|node_modules|tests)(?:\/|$)/.test(relative)) issues.push(`${relative}：内部文件混入公开产物。`)
        if (retiredRoute('/' + relative)) issues.push(`${relative}：仍包含已废弃的哈希公开地址。`)
        if (/\.html$/i.test(relative)) documents.set(relative, htmlReferences(readFileSync(path.join(outDir, relative), 'utf8')))
        if (/(?:^|\/)sitemap[^/]*\.xml$/i.test(relative)) sitemaps.set(relative, readFileSync(path.join(outDir, relative), 'utf8'))
      }
    }
  }
  visit(outDir)
  for (const required of ['index.html', 'robots.txt', 'sitemap.xml']) if (!files.has(required)) issues.push(`${required}：缺少必备静态产物。`)

  if (!snapshotDir) {
    checkPublicLayout(outDir, files, documents, issues)
    await checkBundleLinks(documents, issues)
  }
  if (files.has('index.html') && !/<html(?:\s|>)/i.test(readFileSync(path.join(outDir, 'index.html'), 'utf8'))) issues.push('index.html：首页不是完整 HTML 页面。')

  // 动态组件的 fetch 不会出现在 href/src 中，单独校验其轻量数据与源摘要。
  const previewRoot = snapshotDir ? 'file-previews/' : 'assets/previews/'
  const archiveRoot = snapshotDir ? 'archive-indexes/' : 'assets/archives/'
  const contentName = /^([a-f0-9]{64})\.(text|xlsx)\.json$/
  const previewData = new Map()
  for (const relative of files) {
    const content = relative.startsWith(previewRoot)
    if (!content && !relative.startsWith(archiveRoot)) continue
    try {
      if (content ? !contentName.test(relative.slice(previewRoot.length)) : !/^[^/]+\.json$/.test(relative.slice(archiveRoot.length))) throw new Error('预览目录只允许轻量 JSON，不能发布原始附件。')
      const filename = path.join(outDir, relative)
      if (lstatSync(filename).size > (content ? PREVIEW_DATA_LIMIT : ARCHIVE_DATA_LIMIT)) throw new Error('预览数据超过大小限制。')
      const data = JSON.parse(readFileSync(filename, 'utf8'))
      if (content) {
        const [, sha256, kind] = contentName.exec(relative.slice(previewRoot.length))
        validatePreviewData(data, { kind, sha256 })
      } else {
        validateArchiveIndex(data)
        if (!/^[a-f0-9]{64}$/.test(data.sourceSha256)) throw new Error('目录索引缺少正式原件摘要。')
      }
      previewData.set(docsBase + '/' + relative, data)
    } catch (error) { issues.push(`${relative}：${error.message}`) }
  }
  for (const [source, document] of documents) for (const values of document.previews) {
    const kind = values.get('data-file-preview')
    const delivery = values.get('data-preview-delivery')
    const required = kind === 'archive' ? !delivery || ['local', 'qiniu'].includes(delivery) : delivery === 'qiniu' && ['text', 'xlsx'].includes(kind)
    if (!required) continue
    const url = values.get(kind === 'archive' ? 'data-archive-index' : 'data-preview-data')
    const data = previewData.get(url)
    if (!data) { issues.push(`${source}：缺少有效的${kind === 'archive' ? '目录索引' : '内容预览数据'} ${url ?? ''}。`); continue }
    if (data.sourceSha256 !== values.get('data-preview-sha256') || (kind === 'archive' ? !url.startsWith(docsBase + '/' + archiveRoot) : data.kind !== kind)) issues.push(`${source}：预览数据与正式原件不匹配。`)
  }

  let links = 0, anchors = 0
  const check = (source, value, sitemap = false) => {
    let url
    try { url = new URL(value, `${site}${base}/${source.split('/').map(encodeURIComponent).join('/')}`) }
    catch { issues.push(`${source} -> ${value}：地址无效。`); return }
    if (url.hostname === 'docs.ruirobot.cn') { issues.push(`${source} -> ${value}：引用已退用的资料站域名。`); return }
    if (!['http:', 'https:'].includes(url.protocol) || !localOrigins.has(url.origin)) {
      if (sitemap) issues.push(`${source} -> ${value}：站点地图地址不属于本站。`)
      return
    }
    links++
    let relative, anchor
    try {
      if (withoutBase(url.pathname) === url.pathname) {
        if (!sitemap && /^https?:\/\//i.test(value) && url.origin === docsSite && url.pathname === '/') return // 显式的官网首页链接
        throw new Error('站内地址缺少资料站挂载前缀。')
      }
      relative = decodeURIComponent(withoutBase(url.pathname)).replace(/^\//, '').replace(/\/$/, '')
      anchor = decodeURIComponent(url.hash.slice(1).split(':~:')[0])
      // 文件清单已排除符号链接；链接仅匹配清单，避免每条引用重复访问磁盘。
      if (relative && (relative.includes('\\') || relative.split('/').some(segment => !segment || segment === '.' || segment === '..' || /[:\u0000-\u001f\u007f]/.test(segment)))) throw new Error('站内路径无效。')
    } catch (error) { issues.push(`${source} -> ${value}：${error.message}`); return }
    if (retiredRoute('/' + relative)) { issues.push(`${source} -> ${value}：引用已废弃的哈希公开地址。`); return }
    const target = files.has(relative) ? relative : (relative ? relative + '/' : '') + 'index.html'
    if (!files.has(target)) { issues.push(`${source} -> ${value}：站内目标不存在。`); return }
    if (anchor && documents.has(target)) {
      anchors++
      if (!documents.get(target).ids.has(anchor) && anchor.toLowerCase() !== 'top') issues.push(`${source} -> ${value}：目标页面缺少锚点 ${anchor}。`)
    }
  }
  for (const [source, { urls }] of documents) for (const url of urls) check(source, url)
  for (const [source, text] of sitemaps) {
    if (!/<(?:sitemapindex|urlset)\b/.test(text)) issues.push(`${source}：站点地图格式无效。`)
    const locations = [...text.matchAll(/<loc\b[^>]*>([\s\S]*?)<\/loc>/g)]
    if (!locations.length) issues.push(`${source}：站点地图没有地址。`)
    for (const match of locations) check(source, unescapeAll(match[1].trim()), true)
  }
  if (issues.length) throw new SiteOutputValidationError(issues)
  if (snapshotDir) await verifySnapshot(outDir, JSON.parse(readFileSync(path.join(snapshotDir, 'input/contracts.json'), 'utf8')))
  return { outDir, files: files.size, htmlPages: documents.size, links, anchors, sitemaps: sitemaps.size }
}
