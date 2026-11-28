import { headingSections, renderChapter, rewriteAnchorLinks, setHeadingLevel } from './chapter-content.mjs'

const definitions = [
  { id: 'installation-drivers', title: '安装与驱动' },
  { id: 'connection', title: '连接与快速开始' },
  { id: 'basic-operation', title: '基础功能操作' },
  { id: 'tactile', title: '触觉功能' },
  { id: 'actions', title: '动作组与演示' }
]

export function softwareChapter(md, product, records) {
  const groups = definitions.map(definition => ({ ...definition, tokens: [] }))
  for (const slug of product.software) {
    const source = records.find(record => record.slug === slug)
    if (!source || source.kind !== 'software') throw new Error(`缺少上位机源资料：${product.slug}/${slug}`)
    const common = !source.parentSlug
    const prefix = common ? 'common-' : 'model-'
    const body = md.parse(source.markdown, { frontmatter: { manualSlug: source.slug }, relativePath: source.source })
    const sections = headingSections(md, body)
    const anchors = {}
    const hierarchy = []
    const sourceTokens = []
    let commonInstructions = false
    for (const [index, section] of sections.entries()) {
      while (hierarchy.length && hierarchy.at(-1).level >= section.level) hierarchy.pop()
      let category = hierarchy.at(-1)?.category
      let wrapper = false
      if (common) {
        if (section.level === 1 && section.text === '上位机使用说明') commonInstructions = true
        category = commonInstructions ? 'connection' : 'installation-drivers'
        wrapper = section.level === 1
      } else if (index === 0) {
        category = 'connection'; wrapper = true
      } else if (section.text === '快速开始' || section.text.startsWith('注意事项') || section.text === '上位机连接') {
        category = 'connection'
      } else if (section.text === '使用说明' || section.text === '功能使用') {
        category = 'basic-operation'; wrapper = true
      } else if (section.text === '动作调节及数组操作') {
        category = 'actions'; wrapper = true
      } else if (section.text === '触觉使用说明') {
        category = 'tactile'; wrapper = true
      } else if (section.text === '展示动作组') {
        category = 'actions'
      } else if (section.level === 3) {
        category = 'basic-operation'
        wrapper = section.text === '灵巧手控制及数据监测'
      }
      category ??= 'basic-operation'
      hierarchy.push({ level: section.level, category })
      const group = groups.find(group => group.id === category)
      const sourceAnchor = section.anchor
      const destination = wrapper || (common && commonInstructions) ? group.id : prefix + sourceAnchor
      if (sourceAnchor) anchors[sourceAnchor] = destination
      // The common manual's model directory is already available in product navigation.
      if (common && commonInstructions) continue
      let content
      if (!section.text || wrapper) {
        content = section.tokens.slice(3)
      } else {
        setHeadingLevel(section, common ? (section.level === 4 ? 4 : 3) : 3)
        section.tokens[0].attrSet('id', destination)
        const titles = new Map([
          ['上位机安装包（windows）', 'Windows'],
          ['上位机安装包（linux x86_64）', 'Linux x86_64'],
          ['上位机安装包（linux arm64）', 'Linux arm64']
        ])
        if (titles.has(section.text)) {
          const title = titles.get(section.text)
          section.tokens[1].children = md.parseInline(title, {})[0].children
          section.tokens[1].content = title
        }
        content = section.tokens
      }
      group.tokens.push(...content)
      sourceTokens.push(...content)
    }
    rewriteAnchorLinks(sourceTokens, anchor => anchors[anchor] ? '#' + encodeURIComponent(anchors[anchor]) : undefined)
  }
  const tokens = md.parse('# 上位机使用\n', {})
  for (const group of groups.filter(group => group.tokens.length)) {
    tokens.push(...md.parse(`## ${group.title} {#${group.id}}\n`, {}))
    tokens.push(...group.tokens)
  }
  return renderChapter(md, product.slug, 'software', '上位机使用', tokens)
}
