import { buildPublicRoutes } from './public-routes.mjs'
import { existsSync, mkdirSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import path from 'node:path'
import { performance } from 'node:perf_hooks'
import { products, topics, reloadCatalog } from '../../../content/site-definitions/products.mjs'
import { createMarkdownRenderer } from '../../core/markdown/create-renderer.mjs'
import { manualMarkdown } from '../../core/markdown/manual-config.mjs'
import { docsBase, docsUrl } from './public-url.mjs'
import { softwareChapter } from './software-chapters.mjs'
import { productChapters } from './product-chapters.mjs'
import { manualUrl } from '../../core/content/urls.mjs'
import { paginatedSlugs, chapterPages } from './site-pages.mjs'
import { loadResources, scanResources } from './load-resources.mjs'
import { siteDefinitionsRelative, contentRoot, siteSourceRoot, projectRoot, generatedRoot, publicRoot, cacheRoot, siteDataFile } from '../../core/filesystem/paths.mjs'
import { ensureOutputDirectory, pruneFiles } from './generated-files.mjs'
import { collectFiles, digest, safePath } from '../../core/filesystem/resource-files.mjs'
import { acquireLock, copyChanged, HashCache, readCache, sameStamp, stamp, writeCache, writeChanged } from '../../core/filesystem/generation-cache.mjs'
import { resourceAudit } from './resource-audit.mjs'
import { cachedArchiveIndex } from './archive-index.mjs'
import { hasArchivePreview, hasContentPreview, readFilePreviewData } from './file-preview-data.mjs'
import { prepareImageMetadata } from './image-metadata.mjs'
import { manualProductAliasesFrom, productDownloadFiles } from './downloads-data.mjs'
import { planCategoryBundles } from './category-bundles.mjs'
import { loadPublishedCategoryBundles } from './category-bundle-delivery.mjs'
import { downloadBundlesEnabled } from '../../../content/publishing/downloads.mjs'

import { readSiteConfig } from '../../core/site/site-config.mjs'
import { assetFile } from '../../core/site/render.mjs'
import { createModelRenderer } from '../../core/model/render.mjs'
import { flattenChapters } from '../../core/model/validate.mjs'
import { siteConfigFromModel } from '../../core/site/model-config.mjs'
import { pageFrontmatter } from './page-frontmatter.mjs'
import { createResourceUsageCollector } from './used-resources.mjs'
import { resourceSource, resourceDownloadUrl } from '../../core/content/resource-state.mjs'
import { localAttachments, readResourceDelivery } from './resource-delivery.mjs'

const stateFile = path.join(cacheRoot, 'prepared.json')
const escapeHtml = (text) => String(text).replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char])
const frontmatter = (data) => `---\n${JSON.stringify(data, null, 2)}\n---\n\n`

function logicFingerprint() {
  const roots = ['src/site/build', 'src/core', siteDefinitionsRelative, 'content/publishing']
  const files = roots.flatMap(root => collectFiles(path.join(projectRoot, root)).filter(file => !file.path.endsWith('.css')).map(file => `${root}/${file.path}`))
  // Site images are inlined into generated pages, so their bytes also drive regeneration.
  const config = readSiteConfig(projectRoot)
  const images = [config.site.logo, ...config.products.map(product => product.image)].filter(Boolean)
  for (const image of new Set(images)) files.push(path.relative(projectRoot, assetFile(projectRoot, image)).replaceAll('\\', '/'))
  // Reference navigation and category backgrounds are also inlined into pages.
  for (const file of collectFiles(path.join(projectRoot, 'src/site/theme/assets/reference'))) files.push(`src/site/theme/assets/reference/${file.path}`)
  files.sort()
  return digest(files.map(file => `${file}\0${readFileSync(safePath(projectRoot, file)).toString('base64')}`).join('\0') + readFileSync(path.join(projectRoot, 'package-lock.json'), 'utf8'))
}

// 长驻开发进程不能用已更新的磁盘脚本为旧的内存实现签署缓存。
const loadedLogicKey = logicFingerprint()

function outputSnapshot() {
  const outputs = {}
  for (const relativeRoot of ['site', 'public', 'reports']) {
    const root = safePath(generatedRoot, relativeRoot, { optional: true })
    if (existsSync(root)) for (const file of collectFiles(root)) outputs[`${relativeRoot}/${file.path}`] = stamp(safePath(root, file.path))
  }
  if (existsSync(path.join(generatedRoot, 'site-data.json'))) outputs['site-data.json'] = stamp(safePath(generatedRoot, 'site-data.json'))
  return outputs
}

function missingAttachment(attachments, outputs) {
  return Object.keys(localAttachments(attachments)).find(relative => !Object.hasOwn(outputs, `public/${relative}`))
}

function linkedManualNavigation(record, pages) {
  const pageByTitle = new Map(pages.map((page) => [page.title, page.link]))
  const root = manualUrl(record.slug)
  const chapters = (items, parentHref, topLevel = false) => items.map((chapter) => {
    let target = parentHref
    if (topLevel) target = chapter.text === '产品介绍与快速开始' ? root : pageByTitle.get(chapter.text) ?? root
    const href = topLevel && target === pages[0]?.link
      ? target
      : `${target}#${encodeURIComponent(chapter.anchor)}`
    return { ...chapter, href, children: chapters(chapter.children, target) }
  })
  return { ...record.navigation, chapters: chapters(record.navigation.chapters, root, true) }
}

function modelFingerprint() {
  if (!existsSync(path.join(projectRoot, 'content/site-definitions/site.json'))) return ''
  const files = [
    ...collectFiles(path.join(projectRoot, siteDefinitionsRelative)).map(file => `${siteDefinitionsRelative}/${file.path}`),
    ...collectFiles(contentRoot).filter(file => file.path.endsWith('.md')).map(file => `content/${file.path}`)
  ]
  files.sort()
  return digest(files.map(file => `${file}\0${readFileSync(safePath(projectRoot, file)).toString('base64')}`).join('\0'))
}

// 正式模型存在时，公开构建的页面 frontmatter 与正文都由共用模型生成。
async function applyModelBodies(write, categoryBundles, assetUrls, resourceDeliveries, model) {
  if (!model) return { count: 0, renderer: null, model: null }
  const renderer = createModelRenderer({ root: projectRoot, model, files: new Map(), markdown: await createMarkdownRenderer(siteSourceRoot, manualMarkdown({})), categoryBundles, assetUrls, resourceDeliveries })
  let replaced = 0
  const renderedPages = []
  for (const page of model.pages.pages) {
    if (!['home', 'category', 'manual', 'redirect', 'download'].includes(page.kind) && page.generator !== 'software-index' && !page.path.startsWith('/en/')) continue
    const relative = page.path === '/' ? 'index.md' : page.path.replace(/^\//, '').replace(/\.html$/, '.md')
    const rendered = renderer.renderPage(page.id)
    renderedPages.push({ page, rendered })
    const body = page.kind === 'redirect'
      ? Object.keys(rendered.anchors ?? {}).map(anchor => `<span id="${escapeHtml(anchor)}"></span>`).join('\n')
      : rendered.content ?? ''
    write(relative, `${frontmatterFor(rendered, page)}\n${body}\n`)
    replaced++
  }
  return { count: replaced, renderer, model, renderedPages }
}

const frontmatterFor = (rendered, page) => `---\n${JSON.stringify(pageFrontmatter(rendered, page), null, 2)}\n---`

async function generate(previous, metrics, hashCache, onResources) {
  const started = performance.now()
  const siteConfig = readSiteConfig(projectRoot)
  reloadCatalog(path.join(projectRoot, 'content/site-definitions/legacy/site-config.json'))
  const scanned = scanResources()
  const formalModel = scanned.model
  const logicKey = loadedLogicKey
  if (logicFingerprint() !== logicKey) throw new Error('资料生成逻辑在运行期间发生变化，请重新运行构建。')
  metrics.scanMs = performance.now() - started
  const { records, sharedFiles, inventory, manuals, modelOnlyFiles, filesByProduct, resourceDeliveries } = await loadResources(scanned, hashCache, previous?.manuals, logicKey, metrics)
  const manualProductAliases = manualProductAliasesFrom(formalModel)
  const downloads = productDownloadFiles({ sharedFiles, filesByProduct, modelOnlyFiles }, manualProductAliases)
  const categoryBundles = downloadBundlesEnabled ? await loadPublishedCategoryBundles(planCategoryBundles(downloads)) : []
  const assetUrls = readResourceDelivery()
  const inputKey = digest(logicKey + siteConfig.version + JSON.stringify(hashCache.current) + modelFingerprint() + JSON.stringify(assetUrls) + JSON.stringify(resourceDeliveries))
  const currentOutputs = outputSnapshot()
  if (!previous?.hasArchiveErrors && previous?.inputKey === inputKey && !missingAttachment(previous.attachments, currentOutputs)
    && JSON.stringify(previous.outputs) === JSON.stringify(currentOutputs)) {
    hashCache.commit()
    metrics.reused = true
    const cached = JSON.parse(readFileSync(siteDataFile, 'utf8'))
    onResources?.(cached.filesByProduct)
    return cached
  }
  // 保留上一次成功的生成状态，供下一次复用未变化的附件。
  const expected = new Set()
  const writeArtifact = (relative, content) => {
    expected.add(relative)
    if (writeChanged(safePath(generatedRoot, relative, { optional: true }), content)) metrics.writtenFiles++
  }
  const pageSources = new Map()
  const write = (relative, content) => {
    pageSources.set(relative, content)
    writeArtifact('site/' + relative, content)
  }
  writeArtifact('public/robots.txt', `User-agent: *\nAllow: ${docsBase}/\nSitemap: ${docsUrl('/sitemap.xml')}\n`)
  await prepareImageMetadata(records, { contentRoot, cacheRoot })
  // Vite can read generated pages before the rest of preparation completes.
  onResources?.(filesByProduct)
  const pagesByProduct = Object.fromEntries(records.filter(record => !formalModel && paginatedSlugs.has(record.slug)).map(record => [record.slug, chapterPages(record)]))
  const softwarePages = new Map()
  const softwareRenderer = formalModel ? null : await createMarkdownRenderer(siteSourceRoot, manualMarkdown(filesByProduct))
  for (const record of formalModel ? [] : records) {
    const pages = productChapters(softwareRenderer, record)
    if (!pages.length) continue
    pagesByProduct[record.slug] = pages
    record.navigation = { title: record.navigation.title, chapters: pages.map(page => page.navigation) }
  }
  for (const product of formalModel ? [] : products.filter(product => product.software?.length)) {
    const chapter = softwareChapter(softwareRenderer, product, records)
    softwarePages.set(product.slug, chapter)
    const record = records.find(record => record.slug === product.slug)
    const pages = pagesByProduct[product.slug]
    if (!pages) throw new Error(`上位机所属产品需要章节手册：${product.slug}`)
    const index = pages.findIndex(page => page.id === 'faq')
    pages.splice(index < 0 ? pages.length : index, 0, chapter)
    const chapters = [...record.navigation.chapters]
    chapters.splice(index < 0 ? chapters.length : index, 0, chapter.navigation)
    record.navigation = { ...record.navigation, chapters }
  }
  const sidebar = {
    '/': [{ text: '下载中心', link: '/downloads.html' }],
    '/protocols/': [{ text: '协议资料', items: topics.map(topic => ({ text: topic.title, link: manualUrl(topic.slug) })) }]
  }
  for (const record of records) {
    if (topics.some(topic => topic.slug === record.slug)) continue
    const pages = pagesByProduct[record.slug]
    sidebar[`/products/${record.slug}/`] = pages?.length
      ? pages.map(page => ({ text: escapeHtml(page.title), link: page.link }))
      : [{ text: '产品介绍与快速开始', link: manualUrl(record.slug) }]
  }
  const attachments = new Map()
  const filesBySource = new Map()
  for (const file of [...records.flatMap(record => record.files), ...sharedFiles, ...modelOnlyFiles]) {
    const previous = filesBySource.get(file.source)
    if (previous && (previous.url !== file.url || previous.preview !== file.preview)) throw new Error(`同一源附件的发布地址不一致：${file.source}`)
    filesBySource.set(file.source, file)
  }
  const pagesStarted = performance.now()
  for (const record of formalModel ? [] : records) {
    const body = record.markdown.replace(/^---\r?\n[\s\S]*?\r?\n---(?:\r?\n|$)/, '')
    if (record.kind === 'software' && record.parentSlug) {
      const chapter = softwarePages.get(record.parentSlug)
      write(`products/${record.slug}/index.md`, frontmatter({
        title: record.title, search: false, noindex: true, sidebar: false, outline: false, prev: false, next: false,
        canonical: chapter.link, redirect: { url: chapter.link }
      }) + `\n# 上位机说明已并入产品手册\n\n[查看上位机使用](${chapter.link})\n`)
      continue
    }
    const pages = pagesByProduct[record.slug]
    if (pages?.length) {
      const manualNavigation = linkedManualNavigation(record, pages)
      for (let index = 0; index < pages.length; index++) {
        const page = pages[index]
        const prev = pages[index - 1]
        const next = pages[index + 1]
        write(`products/${record.slug}/${page.id}.md`, frontmatter({
          title: `${record.title} · ${page.title}`, description: `${record.title}：${page.title}。`,
          pageClass: 'manual-page manual-chapter-page', manualSlug: record.slug, chapterAnchor: page.id,
          currentProduct: record.title, manualNavigation,
          ...(page.headings ? { softwareHeadings: page.headings } : {}),
          prev: prev ? { text: prev.title, link: prev.link } : false,
          next: next ? { text: next.title, link: next.link } : false
        }) + page.body + '\n')
      }
    } else {
      const isTopic = topics.some(topic => topic.slug === record.slug)
      const target = isTopic ? `protocols/${record.slug}.md` : `products/${record.slug}/index.md`
      if (isTopic) sidebar['/protocols/'] = [{ text: escapeHtml(record.title), link: manualUrl(record.slug) }]
      write(target, frontmatter({
        title: record.title, description: `${record.title}使用说明、技术资料及本地文件下载。`, ...record.frontmatter, prev: false, next: false,
        pageClass: 'manual-page manual-full-page', manualSlug: record.slug,
        ...(isTopic ? {} : { currentProduct: record.title }), manualNavigation: record.navigation,
        ...(record.kind === 'software' ? { search: false, noindex: true } : {})
      }) + body)
    }
  }

  writeArtifact('reports/content-organization.md', '# 内容整理\n\n分类顺序：灵巧手、夹爪、伺服器、生态产品。RY-E1 归生态产品；七款灵巧手的上位机使用章节组合通用及型号源说明。附件与预览地址按物理源路径唯一派生，不再发布退役型号或旧书签地址。\n')
  const modelBodies = await applyModelBodies(write, categoryBundles, assetUrls, resourceDeliveries, formalModel)
  metrics.modelPages = modelBodies.count
  for (const locale of ['zh-CN', 'en']) {
    const prefix = locale === 'en' ? 'en/' : ''
    const title = locale === 'en' ? 'Protocol Documentation' : '协议资料总览'
    const localizedTopics = modelBodies.renderedPages.filter(({ page }) => page.kind === 'manual' && page.path.startsWith(`/${prefix}protocols/`))
    const list = localizedTopics.map(({ page, rendered }) => `- [${rendered.title}](${page.path})`).join('\n')
    write(`${prefix}protocols/index.md`, frontmatter({ title, locale, sidebar: false, outline: false, prev: false, next: false }) + list + '\n')
  }
  if (formalModel) for (const { page, rendered } of modelBodies.renderedPages) {
    if (page.kind !== 'manual') continue
    const manual = formalModel.manuals[page.manualId]
    const key = manual.id
    const pages = pagesByProduct[key] ?? (pagesByProduct[key] = [])
    const chapter = flattenChapters(manual.chapters).find(chapter => chapter.id === page.chapterId)
    pages.push({ id: page.chapterId, title: chapter.title, link: page.path })
    sidebar[page.path.slice(0, page.path.lastIndexOf('/') + 1)] = pages.map(item => ({ text: item.title, link: item.link }))
    const record = records.find(record => record.slug === manual.id)
    if (record) record.navigation = rendered.manualNavigation
  }
  for (const [manualId, pages] of Object.entries(pagesByProduct)) {
    const manual = formalModel?.manuals[manualId]
    if (!manual) continue
    const order = flattenChapters(manual.chapters).map(chapter => chapter.id)
    pages.sort((left, right) => order.indexOf(left.id) - order.indexOf(right.id))
    for (const page of pages) sidebar[page.link.slice(0, page.link.lastIndexOf('/') + 1)] = pages.map(item => ({ text: item.title, link: item.link }))
  }
  const usage = createResourceUsageCollector([...filesBySource.values()], categoryBundles)
  const pageRenderer = await createMarkdownRenderer(siteSourceRoot, manualMarkdown(filesByProduct))
  for (const [relative, source] of pageSources) {
    usage.addPage('/' + relative.replace(/\.md$/, '.html'), pageRenderer.render(source, { relativePath: relative }))
  }
  const { usedResourceSources, resourceSourcesByPage } = usage.result()
  const usedSources = new Set(usedResourceSources)
  const currentFiles = [...filesBySource.values()].filter(file => usedSources.has(resourceSource(file.source)) || ['pdf', 'xlsx', 'docx'].includes(file.kind))
  for (const file of currentFiles) {
    const relative = decodeURIComponent(file.url).slice(1)
    if (attachments.has(relative)) throw new Error(`发布地址冲突：${file.url}`)
    attachments.set(relative, { source: file.source, sha256: file.sha256, delivery: file.resourceDelivery?.delivery ?? 'local', verification: file.resourceDelivery?.verification ?? 'verified', ...(file.externalUrl ? { externalUrl: file.externalUrl } : {}) })
    if (!file.resourceDelivery || file.resourceDelivery.delivery === 'local') expected.add(`public/${relative}`)
  }
  // 先清理旧路径，避免 Windows 将大小写变化后的附件写入旧目录。
  metrics.removedFiles += pruneFiles(generatedRoot, expected, 'public/attachments')
  const copyingStarted = performance.now()
  for (const [relative, file] of Object.entries(localAttachments(Object.fromEntries(attachments)))) {
    const destination = safePath(publicRoot, relative, { optional: true })
    const key = 'public/' + relative
    if (previous?.attachments?.[relative]?.sha256 !== file.sha256 || !sameStamp(previous?.outputs?.[key], currentOutputs[key])) {
      copyChanged(safePath(contentRoot, file.source), destination)
      metrics.copiedFiles++
      metrics.copiedBytes += Number(inventory.get(file.source).size)
    }
  }
  metrics.copyMs = performance.now() - copyingStarted
  const indexed = new Set()
  let hasArchiveErrors = false
  for (const file of currentFiles.filter(hasArchivePreview)) {
    if (indexed.has(file.sha256)) continue
    indexed.add(file.sha256)
    const index = await cachedArchiveIndex(safePath(contentRoot, file.source), file.sha256)
    writeArtifact('public' + file.archiveIndex, JSON.stringify({ ...index, sourceSha256: file.sha256 }) + '\n')
    if (index.error) { hasArchiveErrors = true; console.warn(`归档预览 ${file.filename}：${index.error}`) }
  }
  const preparedPreviews = new Map()
  for (const file of currentFiles.filter(hasContentPreview)) {
    if (preparedPreviews.has(file.previewData)) continue
    const data = await readFilePreviewData(safePath(contentRoot, file.source), file)
    preparedPreviews.set(file.previewData, data)
    writeArtifact('public' + file.previewData, JSON.stringify(data) + '\n')
    if (data.error) { hasArchiveErrors = true; console.warn(`内容预览 ${file.filename}：${data.error}`) }
  }
  for (const file of currentFiles) if (file.preview) {
    // 客户端只接收预览所需字段，核验原因与正式源路径留在构建日志和报告中。
    const previewFile = Object.fromEntries(['id', 'filename', 'size', 'kind', 'language', 'product', 'productTitle', 'locale', 'preview', 'sha256', 'previewData', 'archiveIndex', 'externalUrl'].filter(key => file[key] !== undefined).map(key => [key, file[key]]))
    const status = file.resourceDelivery
    const previewUrl = resourceDownloadUrl(file)
    if (status) previewFile.resourceDelivery = { delivery: status.delivery, verification: status.verification, url: status.url }
    write(decodeURIComponent(file.preview).slice(1).replace(/\.html$/, '.md'), frontmatter({
      title: `${file.filename} — ${file.productTitle}`, description: `${file.productTitle}文件预览。`,
      ...(file.locale === 'en' ? { locale: 'en' } : {}),
      layout: false, search: false, sidebar: false, outline: false, aside: false, prev: false, next: false, filePreview: { ...previewFile, url: previewUrl }
    }) + '<!-- File preview rendered by Astro -->\n')
  }
  const reportRoot = path.join(generatedRoot, 'reports')
  mkdirSync(reportRoot, { recursive: true })
  writeArtifact('reports/resource-audit.md', resourceAudit(inventory, downloads, records))
  const publicRoutes = buildPublicRoutes([...pageSources.keys()], [...records, ...Object.values(formalModel?.manuals ?? {})], currentFiles)
  const siteData = { publicRoutes, siteConfig: { ...(formalModel ? siteConfigFromModel(formalModel) : siteConfig), assetUrls, resourceDeliveries }, theme:formalModel?.site.theme ?? null, pagesByProduct, sidebar, filesByProduct, sharedFiles, downloads, categoryBundles, usedResourceSources, resourceSourcesByPage, resourceDeliveries, attachments: Object.fromEntries(attachments), navigation: Object.fromEntries(records.map((record) => [record.slug, record.navigation])) }
  writeArtifact('site-data.json', JSON.stringify(siteData, null, 2) + '\n')
  for (const name of ['site', 'public', 'reports']) {
    metrics.removedFiles += pruneFiles(generatedRoot, expected, name, { skip: 'public/attachments' })
  }
  for (const file of [...inventory.values(), ...records]) if (!sameStamp(file.signature, stamp(safePath(contentRoot, file.source)))) throw new Error(`生成过程中源文件发生变化：${file.source}`)
  if (readSiteConfig(projectRoot).version !== siteConfig.version) throw new Error('生成过程中站点配置发生变化，请重试。')
  if (logicFingerprint() !== logicKey) throw new Error('生成过程中资料登记或生成逻辑发生变化，请重试。')
  metrics.pagesMs = performance.now() - pagesStarted
  const outputs = outputSnapshot()
  const missing = missingAttachment(siteData.attachments, outputs)
  if (missing) throw new Error(`附件未按发布路径生成：${missing}`)
  hashCache.commit()
  writeCache(stateFile, 1, { inputKey, manuals, hasArchiveErrors, categoryBundles, attachments: siteData.attachments, outputs })
  console.log(`资料已准备：${records.length} 份手册，${inventory.size} 个源附件，${downloads.length} 条下载记录（公共 ${downloads.filter((file) => file.shared).length} 条）。`)
  return siteData
}

export async function planCurrentCategoryBundles() {
  reloadCatalog(path.join(projectRoot, 'content/site-definitions/legacy/site-config.json'))
  const scanned = scanResources()
  const metrics = { hashHits: 0, hashRecomputed: 0, hashMs: 0, markdownParsed: 0, markdownMs: 0 }
  const hashCache = new HashCache(path.join(cacheRoot, 'hashes.json'), metrics, true)
  const resources = await loadResources(scanned, hashCache, undefined, loadedLogicKey, metrics)
  return planCategoryBundles(productDownloadFiles(resources, manualProductAliasesFrom(scanned.model)))
}

export async function prepareDocs({ freshHashes = false, quiet = false, onResources } = {}) {
  const started = performance.now()
  ensureOutputDirectory(generatedRoot)
  mkdirSync(safePath(generatedRoot, 'site', { optional: true }), { recursive: true })
  mkdirSync(safePath(generatedRoot, 'public', { optional: true }), { recursive: true })
  const release = await acquireLock(path.join(cacheRoot, 'prepare.lock'))
  const metrics = { scanMs: 0, hashMs: 0, markdownMs: 0, copyMs: 0, pagesMs: 0, hashHits: 0, hashRecomputed: 0, copiedFiles: 0, copiedBytes: 0, writtenFiles: 0, removedFiles: 0, markdownParsed: 0, reused: false }
  try {
    const hashCache = new HashCache(path.join(cacheRoot, 'hashes.json'), metrics, freshHashes)
    const previous = readCache(stateFile, 1)
    const data = await generate(previous, metrics, hashCache, onResources)
    metrics.totalMs = performance.now() - started
    if (!quiet) {
      console.log(`阶段计时(ms)：扫描 ${metrics.scanMs.toFixed(1)}，哈希 ${metrics.hashMs.toFixed(1)}，Markdown ${metrics.markdownMs.toFixed(1)}，附件复制 ${metrics.copyMs.toFixed(1)}，页面生成 ${metrics.pagesMs.toFixed(1)}；准备总计 ${metrics.totalMs.toFixed(1)}${metrics.reused ? '（复用）' : ''}`)
      console.log(`缓存命中 ${metrics.hashHits}，哈希重算 ${metrics.hashRecomputed}，解析手册 ${metrics.markdownParsed}，复制 ${metrics.copiedFiles} 文件 / ${metrics.copiedBytes} 字节，写入 ${metrics.writtenFiles}，清理 ${metrics.removedFiles}。`)
    }
    return { data, usedResourceSources: data.usedResourceSources, metrics, hashes: hashCache.current }
  } finally { release() }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try { await prepareDocs() } catch (error) { console.error(`资料准备失败：${error.message}`); process.exitCode = 1 }
}
