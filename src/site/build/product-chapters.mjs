import { headingSections, renderChapter, rewriteAnchorLinks, setHeadingLevel } from './chapter-content.mjs'
import { paginatedSlugs } from './site-pages.mjs'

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
  ['功能详细规格', 'specifications'], ['结构与外观', 'structure'],
  ['使用规范', 'usage'], ['保修与服务', 'service'], ['版本信息', 'service']
])
const cleanPlatformTitle = text => text.replace(/^[一二三四五六七八九十]+、\s*/, '').replace(/^\d+\.\d+\s+/, '')

// Group at build time; the original manuals and their editable source paths stay intact.
export function productChapters(md, record) {
  const isPlatform = record.slug === 'ry-e1'
  const isGripper = record.group === '夹爪' || record.sourceDirectory?.startsWith('Products/02-夹爪/')
  const isOverview = ['伺服器', '生态产品'].includes(record.group) && !isPlatform
  // 按 H1 分章的手册以章节页为准，不再套用产品分组的固定章节。
  if (paginatedSlugs.has(record.slug)) return []
  if (!isPlatform && !isGripper && !isOverview) return []
  const definitions = isPlatform ? platformGroups : isOverview ? [{ id: 'index', title: '产品介绍' }] : gripperGroups
  const mapping = isPlatform ? platformSections : isOverview ? new Map() : gripperSections
  const groups = definitions.map(definition => ({ ...definition, tokens: md.parse(`# ${definition.title}\n`, {}), sections: [] }))
  const tokens = md.parse(record.markdown, { frontmatter: { manualSlug: record.slug }, relativePath: record.source })
  const sections = headingSections(md, tokens)
  const destinations = {}
  const hierarchy = []
  for (const [index, section] of sections.entries()) {
    while (hierarchy.length && hierarchy.at(-1).level >= section.level) hierarchy.pop()
    const text = isPlatform ? cleanPlatformTitle(section.text) : section.text
    // 后台按章节重建的整本稿已使用分组主标题，不再包含旧稿的包装标题。
    const groupedHeading = section.level === 1 ? definitions.find(group => group.title === text) : null
    let groupId = groupedHeading?.id ?? mapping.get(text) ?? hierarchy.at(-1)?.group
    if (index === 0) groupId = 'index'
    if (!groupId) throw new Error(`${record.slug}：章节未分类：${section.text}`)
    const rank = !isPlatform && groupId === 'index'
      ? new Map([['关于本手册', 0], ['手册说明', 1], ['发货清单', 2], ['安全须知（必读）', 3], ['特别说明', 4], ['二指夹爪连接', 5]]).get(text) ?? hierarchy.at(-1)?.rank ?? 0
      : 0
    hierarchy.push({ level: section.level, group: groupId, rank })
    const group = groups.find(group => group.id === groupId)
    const wrapper = index === 0 || !!groupedHeading || !text || (!isPlatform && ['关于本手册', '二指夹爪参数', '二指夹爪协议相关'].includes(text))
    const anchor = wrapper ? group.tokens[0].attrGet('id') : section.anchor
    if (section.anchor) destinations[section.anchor] = `/products/${record.slug}/${group.id}.html#${encodeURIComponent(anchor)}`
    if (wrapper) {
      group.sections.push({ rank, tokens: section.tokens.slice(3) })
    } else {
      const level = isPlatform ? section.level : Math.max(2, section.level)
      setHeadingLevel(section, level)
      if (isPlatform && text !== section.text) {
        const inline = md.parseInline(text, {})[0]
        section.tokens[1].children = inline.children
        section.tokens[1].content = text
      }
      group.sections.push({ rank, tokens: section.tokens })
    }
  }
  for (const group of groups) {
    group.tokens.push(...group.sections.sort((left, right) => left.rank - right.rank).flatMap(section => section.tokens))
    rewriteAnchorLinks(group.tokens, anchor => destinations[anchor])
  }
  return groups.map(group => renderChapter(md, record.slug, group.id, group.title, group.tokens))
}
