// 章节物化：把现有生成结果与源 Markdown 转换成正式模型的章节树与正文文件。
// 夹爪/RY-E1/上位机的分组规则在此保留一份迁移期快照；阶段五删除旧实现后以本文件为准。
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { chapterPages, paginatedSlugs } from '../../../src/site/build/site-pages.mjs'
import { manualIndexPath, chapterDirectory } from '../../../src/core/model/schema.mjs'
import {
  createHeadingParser, splitDocument, parseSections, sectionBody, setHeadingLevel, formatHeading
} from './markdown.mjs'
import { rewriteLinks, unrewriteLinks, collectLinkTargets } from '../../../src/core/content/relative-links.mjs'

const gripperGroups = [
  { id: 'index', title: '产品介绍与快速开始' },
  { id: 'specifications', title: '技术参数与机械资料' },
  { id: 'protocol', title: '通信协议' },
  { id: 'sdk', title: 'SDK 与二次开发' },
  { id: 'faq', title: '常见问题与支持' }
]
const platformGroups = [
  { id: 'index', title: '产品介绍' },
  { id: 'specifications', title: '技术参数与功能' },
  { id: 'structure', title: '结构与外观' },
  { id: 'usage', title: '使用与安全规范' },
  { id: 'service', title: '服务与版本信息' }
]
const gripperSections = new Map([
  ['关于本手册', 'index'], ['手册说明', 'index'], ['发货清单', 'index'],
  ['安全须知（必读）', 'index'], ['特别说明', 'index'],
  ['二指夹爪参数', 'specifications'], ['二指夹爪机械图纸相关', 'specifications'],
  ['二指夹爪协议相关', 'protocol'], ['库文件', 'sdk'], ['通信协议SDK', 'sdk'],
  ['手册变更状态', 'faq'], ['售前售后支持', 'faq']
])
const platformSections = new Map([
  ['产品概述', 'index'], ['包装清单', 'index'], ['技术规格参数', 'specifications'],
  ['技术参数与功能', 'specifications'], ['功能详细规格', 'specifications'], ['结构与外观', 'structure'],
  ['使用规范', 'usage'], ['使用与安全规范', 'usage'], ['保修与服务', 'service'], ['服务与版本信息', 'service'], ['版本信息', 'service']
])
const indexRanks = new Map([['关于本手册', 0], ['手册说明', 1], ['发货清单', 2], ['安全须知（必读）', 3], ['特别说明', 4], ['二指夹爪连接', 5]])
const packageTitles = new Map([
  ['上位机安装包（windows）', 'Windows'],
  ['上位机安装包（linux x86_64）', 'Linux x86_64'],
  ['上位机安装包（linux arm64）', 'Linux arm64']
])
const softwareGroups = [
  { id: 'installation-drivers', title: '安装与驱动' },
  { id: 'connection', title: '连接与快速开始' },
  { id: 'basic-operation', title: '基础功能操作' },
  { id: 'tactile', title: '触觉功能' },
  { id: 'actions', title: '动作组与演示' }
]
const cleanPlatformTitle = text => text.replace(/^[一二三四五六七八九十]+、\s*/, '').replace(/^\d+\.\d+\s+/, '')
const wrappers = new Set(['关于本手册', '二指夹爪参数', '二指夹爪协议相关'])

class MigrationError extends Error {
  constructor(message) {
    super(message)
    this.name = 'MigrationError'
  }
}

function readSource(root, entry) {
  const filename = path.join(root, entry.source)
  return readFileSync(filename, 'utf8')
}

function assertLinksPreserved(md, original, rewritten, { fromDir, toDir, label }) {
  const before = collectLinkTargets(md, original)
  const after = collectLinkTargets(md, unrewriteLinks(rewritten, { chapterDir: toDir, sourceDir: fromDir }))
  if (before.length !== after.length || before.some((value, index) => value !== after[index])) {
    throw new MigrationError(`${label}：资源链接改写前后不一致，拒绝继续。`)
  }
}

function manualHeader(md, content) {
  const sections = parseSections(md, content)
  return sections
}

export function materializeManuals({ root, data, manuals }) {
  const md = createHeadingParser()
  const bySlug = new Map(manuals.map(entry => [entry.slug, entry]))
  const pagesByProduct = data.pagesByProduct
  const sourceCache = new Map()
  const source = entry => {
    if (!sourceCache.has(entry.slug)) {
      const text = readSource(root, entry)
      const document = splitDocument(text)
      sourceCache.set(entry.slug, { text, ...document, sections: manualHeader(md, document.content) })
    }
    return sourceCache.get(entry.slug)
  }
  const documents = new Map()
  const files = new Map()
  const coverage = { owned: [], referenced: [], excluded: [] }
  const correspondence = []
  const warnings = []
  const addFile = (relative, content) => {
    const key = `content/${relative}`
    if (files.has(key)) throw new MigrationError(`章节文件重复：${relative}`)
    files.set(key, content.endsWith('\n') ? content : `${content}\n`)
  }

  for (const entry of manuals) {
    if (entry.parentSlug) continue // 型号上位机源并入所属产品手册
    if (entry.kind === 'software' || entry.kind === 'topic') materializeSinglePage(entry)
    else materializeProduct(entry)
  }
  return { documents, files, coverage, correspondence, warnings }

  function materializeProduct(entry) {
    const current = pagesByProduct[entry.slug]
    if (!current?.length) throw new MigrationError(`${entry.slug}：现有生成结果缺少章节页面，无法迁移。`)
    const chapters = paginatedSlugs.has(entry.slug)
      ? materializeHand(entry, current)
      : materializeGrouped(entry, current)
    const software = entry.software?.length ? materializeSoftware(entry, current) : null
    const all = [...chapters, ...(software ? [software] : [])]
    // 现有章节顺序包含上位机章节，按其位置插入以保持分页顺序。
    const order = current.map(page => page.id)
    all.sort((left, right) => order.indexOf(left.id) - order.indexOf(right.id))
    const document = buildManualDocument(entry, all)
    documents.set(entry.slug, document)
    for (const chapter of all) {
      correspondence.push({ manualId: entry.slug, chapterId: chapter.id, title: chapter.title, path: chapter.path, source: chapter.source ?? null })
    }
  }

  function buildManualDocument(entry, chapters) {
    const hiddenAnchors = data.siteConfig?.manuals?.[entry.slug]?.hiddenAnchors ?? []
    const kind = kindOf(entry)
    const document = {
      schemaVersion: 1,
      id: entry.slug,
      kind,
      title: entry.title,
      sourceDirectory: entry.sourceDirectory,
      assetBase: entry.sourceDirectory,
      chapters: chapters.map((chapter, index) => ({ ...chapter, order: index, hidden: false, children: [] }))
    }
    if (kind === 'product') document.productId = entry.slug
    const navigationTitle = data.navigation?.[entry.slug]?.title
    if (navigationTitle) document.navigationTitle = navigationTitle
    if (hiddenAnchors.length) document.hiddenAnchors = [...hiddenAnchors]
    return document
  }

  function materializeHand(entry, current) {
    const sourceDir = path.posix.dirname(entry.source.replace(/^content\//, ''))
    const chapterDir = chapterDirectory(entry)
    const document = source(entry)
    const headings = document.sections.filter(section => section.level === 1)
    const prefixLines = document.prefix ? document.prefix.split(/\r?\n/).length - 1 : 0
    const record = {
      slug: entry.slug,
      markdown: document.text,
      sections: headings.map(section => ({ line: section.startLine + prefixLines, title: section.text }))
    }
    const pages = chapterPages(record)
    const expected = current.filter(page => page.id !== 'software')
    if (pages.length !== expected.length || pages.some((page, index) => page.id !== expected[index].id || page.link !== expected[index].link)) {
      throw new MigrationError(`${entry.slug}：按 H1 生成的章节与现有页面不一致。`)
    }
    const chapters = pages.map((page, index) => {
      const section = headings[index + 1]
      const next = headings[index + 2]
      const start = section.startLine
      const end = next?.startLine ?? document.lines.length
      coverage.owned.push({ file: entry.source, startLine: start, endLine: end, manualId: entry.slug, chapterId: page.id })
      const body = document.lines.slice(start, end).join('\n')
      if (body !== page.body) throw new MigrationError(`${entry.slug}/${page.id}：章节正文与现有生成结果不一致。`)
      const rewritten = rewriteLinks(page.body, { fromDir: sourceDir, toDir: chapterDir })
      assertLinksPreserved(md, page.body, rewritten.text, { fromDir: sourceDir, toDir: chapterDir, label: `${entry.slug}/${page.id}` })
      const file = `${chapterDir}/${page.id}.md`
      addFile(file, rewritten.text)
      return { id: page.id, title: page.title, path: page.link, source: file }
    })
    // 手册主标题与首个 H1 之间的内容不进入任何章节，记录为显式排除。
    if (headings[0]) {
      const start = headings[0].startLine
      const end = headings[1]?.startLine ?? document.lines.length
      coverage.excluded.push({ file: entry.source, startLine: start, endLine: end, reason: 'manual-title' })
    }
    return chapters
  }

  function materializeGrouped(entry, current) {
    const platform = entry.slug === 'ry-e1'
    const overview = ['伺服器', '生态产品'].includes(entry.group) && !platform
    const sourceDir = path.posix.dirname(entry.source.replace(/^content\//, ''))
    const chapterDir = chapterDirectory(entry)
    const document = source(entry)
    const groups = (platform ? platformGroups : overview ? [{ id: 'index', title: '产品介绍' }] : gripperGroups).map(group => ({ ...group, sections: [] }))
    const hierarchy = []
    document.sections.forEach((section, index) => {
      while (hierarchy.length && hierarchy.at(-1).level >= section.level) hierarchy.pop()
      const text = platform ? cleanPlatformTitle(section.text) : section.text
      let groupId = (platform ? platformSections : overview ? new Map() : gripperSections).get(text) ?? hierarchy.at(-1)?.group
      if (index === 0) groupId = 'index'
      if (!groupId) throw new MigrationError(`${entry.slug}：章节未分类：${section.text}`)
      const rank = !platform && groupId === 'index' ? indexRanks.get(text) ?? hierarchy.at(-1)?.rank ?? 0 : 0
      hierarchy.push({ level: section.level, group: groupId, rank })
      const group = groups.find(item => item.id === groupId)
      if (!group) throw new MigrationError(`${entry.slug}：未知分组 ${groupId}`)
      const wrapper = index === 0 || !section.text.trim() || (!platform && wrappers.has(section.text))
      const targetLevel = platform ? section.level : Math.max(2, section.level)
      const display = platform && text !== section.text ? text : section.text
      const anchor = platform && text !== section.text ? section.anchor : null
      group.sections.push({ rank, section, wrapper, targetLevel, display, anchor })
    })
    const chapters = groups.map(group => {
      const parts = []
      for (const item of [...group.sections].sort((left, right) => left.rank - right.rank)) {
        coverage.owned.push({ file: entry.source, startLine: item.section.startLine, endLine: item.section.endLine, manualId: entry.slug, chapterId: group.id })
        const body = sectionBody(item.section, document.lines)
        if (item.wrapper) {
          if (body.trim()) parts.push(body)
          continue
        }
        const heading = item.anchor ? formatHeading(item.targetLevel, item.display, item.anchor) : setHeadingLevel(item.section.headingLine, item.targetLevel)
        parts.push(body.trim() ? `${heading}\n\n${body}` : heading)
      }
      const markdown = `# ${group.title}\n\n${parts.join('\n\n')}\n`
      const rewritten = rewriteLinks(markdown, { fromDir: sourceDir, toDir: chapterDir })
      assertLinksPreserved(md, markdown, rewritten.text, { fromDir: sourceDir, toDir: chapterDir, label: `${entry.slug}/${group.id}` })
      const page = current.find(item => item.id === group.id)
      if (!page) throw new MigrationError(`${entry.slug}：现有页面缺少章节 ${group.id}。`)
      const file = `${chapterDir}/${group.id}.md`
      addFile(file, rewritten.text)
      return { id: group.id, title: group.title, path: page.link, source: file, headingsMeta: true }
    })
    if (chapters.length !== current.length) throw new MigrationError(`${entry.slug}：章节数量与现有页面不一致。`)
    return chapters
  }

  function materializeSoftware(entry, current) {
    const parentSoftware = entry.software.find(slug => bySlug.get(slug)?.parentSlug === entry.slug)
    const common = entry.software.find(slug => !bySlug.get(slug)?.parentSlug)
    if (!parentSoftware || !common) throw new MigrationError(`${entry.slug}：上位机来源不完整。`)
    const modelEntry = bySlug.get(parentSoftware)
    const commonEntry = bySlug.get(common)
    const modelSource = source(modelEntry)
    const commonSource = source(commonEntry)
    const page = current.find(item => item.id === 'software')
    if (!page) throw new MigrationError(`${entry.slug}：现有页面缺少上位机章节。`)
    const chapterDir = chapterDirectory(entry)
    const groups = softwareGroups.map(group => ({ ...group, sections: [] }))
    const hierarchy = []
    modelSource.sections.forEach((section, index) => {
      while (hierarchy.length && hierarchy.at(-1).level >= section.level) hierarchy.pop()
      const text = section.text
      let category = hierarchy.at(-1)?.category
      let wrapper = false
      if (index === 0) { category = 'connection'; wrapper = true }
      else if (text === '快速开始' || text.startsWith('注意事项') || text === '上位机连接') category = 'connection'
      else if (text === '使用说明' || text === '功能使用') { category = 'basic-operation'; wrapper = true }
      else if (text === '动作调节及数组操作') { category = 'actions'; wrapper = true }
      else if (text === '触觉使用说明') { category = 'tactile'; wrapper = true }
      else if (text === '展示动作组') category = 'actions'
      else if (section.level === 3) { category = 'basic-operation'; wrapper = text === '灵巧手控制及数据监测' }
      category ??= 'basic-operation'
      if (!text.trim()) wrapper = true
      hierarchy.push({ level: section.level, category })
      const group = groups.find(item => item.id === category)
      const display = packageTitles.get(text) ?? text
      const anchor = `model-${section.anchor}`
      group.sections.push({ section, wrapper, display, anchor })
      coverage.owned.push({ file: modelEntry.source, startLine: section.startLine, endLine: section.endLine, manualId: entry.slug, chapterId: 'software', derivedFrom: modelEntry.slug })
    })
    const commonSections = commonSource.sections
    const stop = commonSections.findIndex(section => section.level === 1 && section.text === '上位机使用说明')
    if (stop < 0) throw new MigrationError(`${entry.slug}：通用上位机说明缺少“上位机使用说明”分界。`)
    const includeEnd = commonSections[stop].startLine
    coverage.referenced.push({ file: commonEntry.source, startLine: 0, endLine: includeEnd, manualId: entry.slug, chapterId: 'software', includeId: 'common-install' })
    const groupHasContent = group => group.sections.some(item => !item.wrapper || sectionBody(item.section, modelSource.lines).trim())
    const ownParts = []
    for (const group of groups) {
      if (!groupHasContent(group)) continue
      const parts = group.sections.map(item => {
        const body = sectionBody(item.section, modelSource.lines)
        if (item.wrapper) return body.trim() ? body : ''
        const heading = formatHeading(3, item.display, item.anchor)
        return body.trim() ? `${heading}\n\n${body}` : heading
      }).filter(Boolean)
      if (!parts.length) continue
      ownParts.push(`## ${group.title} {#${group.id}}\n\n${parts.join('\n\n')}`)
    }
    const titleFile = `${chapterDir}/software-title.md`
    const ownFile = `${chapterDir}/software.md`
    addFile(titleFile, `# ${page.title}\n`)
    const ownMarkdown = ownParts.join('\n\n')
    const ownRewritten = rewriteLinks(ownMarkdown, { fromDir: path.posix.dirname(modelEntry.source.replace(/^content\//, '')), toDir: chapterDir })
    addFile(ownFile, ownRewritten.text)
    const fragments = [
      { kind: 'markdown', file: titleFile },
      {
        kind: 'include', manualId: commonEntry.slug, chapterId: 'index', toAnchor: '上位机使用说明',
        group: { id: 'installation-drivers', title: '安装与驱动' },
        transform: {
          headingLevels: { 1: null, 2: 3, 3: 3, 4: 4, 5: 3, 6: 3 },
          anchorPrefix: 'common-',
          rename: Object.fromEntries(packageTitles)
        }
      },
      { kind: 'markdown', file: ownFile, contextManualId: modelEntry.slug }
    ]
    // 校验当前页面的分组标题与物化结果一致。
    const currentGroups = (page.headings ?? []).filter(heading => heading.depth === 2).map(heading => heading.slug)
    const materialized = ['installation-drivers', ...groups.filter(group => groupHasContent(group)).map(group => group.id)]
    if (currentGroups.join(',') !== materialized.join(',')) {
      throw new MigrationError(`${entry.slug}：上位机分组与现有页面不一致：现有 ${currentGroups.join(',')} / 物化 ${materialized.join(',')}`)
    }
    return { id: 'software', title: page.title, path: page.link, fragments, headingsMeta: true }
  }

  function materializeSinglePage(entry) {
    const document = source(entry)
    const sourceDir = path.posix.dirname(entry.source.replace(/^content\//, ''))
    const chapterDir = chapterDirectory(entry)
    const rewritten = rewriteLinks(document.content, { fromDir: sourceDir, toDir: chapterDir })
    assertLinksPreserved(md, document.content, rewritten.text, { fromDir: sourceDir, toDir: chapterDir, label: entry.slug })
    const chapter = {
      id: 'index',
      title: entry.title,
      path: manualIndexPath({ id: entry.slug, kind: entry.kind === 'topic' ? 'topic' : 'software' }),
      source: `${chapterDir}/index.md`
    }
    addFile(chapter.source, rewritten.text)
    coverage.owned.push({ file: entry.source, startLine: 0, endLine: document.lines.length, manualId: entry.slug, chapterId: 'index' })
    const kind = entry.kind === 'topic' ? 'topic' : 'software'
    const manual = {
      schemaVersion: 1,
      id: entry.slug,
      kind,
      title: entry.title,
      sourceDirectory: entry.sourceDirectory,
      assetBase: entry.sourceDirectory,
      chapters: [{ ...chapter, order: 0, hidden: false, children: [] }]
    }
    const navigationTitle = data.navigation?.[entry.slug]?.title
    if (navigationTitle) manual.navigationTitle = navigationTitle
    const hiddenAnchors = data.siteConfig?.manuals?.[entry.slug]?.hiddenAnchors ?? []
    if (hiddenAnchors.length) manual.hiddenAnchors = [...hiddenAnchors]
    documents.set(entry.slug, manual)
    correspondence.push({ manualId: entry.slug, chapterId: 'index', title: entry.title, path: chapter.path, source: chapter.source })
  }
}

export { MigrationError }

function kindOf(entry) {
  if (entry.kind === 'software' || entry.kind === 'topic') return entry.kind
  return 'product'
}
