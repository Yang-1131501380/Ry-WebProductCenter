const names = new Map([
  ['产品介绍与快速开始', 'index'], ['技术参数与机械资料', 'specifications'],
  ['通信协议', 'protocol'], ['SDK 与二次开发', 'sdk'], ['常见问题与支持', 'faq'],
  ['关于本手册', 'about'], ['安全须知（必读）', 'safety'], ['特别说明', 'notes'],
  ['上位机使用', 'software'], ['上位机使用说明', 'software'],
  ['快速开始', 'quick-start'], ['灵巧手参数', 'specifications'], ['灵巧手使用须知', 'usage'],
  ['灵巧手协议相关', 'protocol'], ['灵巧手库及demo', 'sdk'], ['灵巧手生态应用', 'ecosystem'],
  ['灵巧手二次开发工具相关', 'development'], ['常见问题', 'faq'], ['售前售后支持', 'support']
])
export const paginatedSlugs = new Set(['ry-h1-16', 'ry-h1-16-a2', 'ry-h2', 'ry-h2-a1', 'ry-h5', 'ry-h6'])
export function chapterPages(record) {
  if (!paginatedSlugs.has(record.slug)) return []
  const lines = record.markdown.split(/\r?\n/)
  const sections = record.sections.slice(1)
  const used = new Map()
  return sections.map((section, index) => {
    const base = section.id ?? names.get(section.title)
    if (!base || !/^[a-z][a-z0-9-]*$/.test(base)) throw new Error(`${record.slug}：章节需要稳定的英文或拼音地址，请登记正式章节：${section.title}`)
    const count = (used.get(base) ?? 0) + 1
    used.set(base, count)
    const id = count === 1 ? base : `${base}-${count}`
    return { title: section.title, id, link: `/products/${record.slug}/${id}.html`,
      body: lines.slice(section.line, sections[index + 1]?.line).join('\n') }
  })
}

