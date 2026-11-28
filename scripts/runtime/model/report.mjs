// 迁移预演报告：JSON 供程序读取，Markdown 供人工核对。
export function buildReport({ gates, issues, model, materialized, workspace, compared, determinism, sources }) {
  const chapters = Object.values(model.manuals).flatMap(manual => manual.chapters)
  const manualCount = Object.keys(model.manuals).length
  const fragmentCount = chapters.reduce((total, chapter) => total + (chapter.fragments?.length ?? 0), 0)
  const report = {
    schemaVersion: 1,
    generatedAt: new Date().toISOString(),
    summary: {
      manuals: manualCount,
      chapters: chapters.length,
      fragments: fragmentCount,
      pages: model.pages.pages.length,
      templates: model.pages.templates.length,
      contentAssets: Object.values(model.assets.assets).filter(asset => asset.kind !== 'site-image').length,
      siteImages: Object.values(model.assets.assets).filter(asset => asset.kind === 'site-image').length,
      products: model.catalog.products.length,
      categories: model.catalog.categories.length,
      comparedChapters: compared
    },
    gates,
    determinism,
    sources,
    correspondence: materialized.correspondence,
    warnings: materialized.warnings,
    issues
  }
  return { report, markdown: renderMarkdown(report, workspace) }
}

function renderMarkdown(report, workspace) {
  const lines = []
  lines.push('# 正式内容模型迁移预演报告', '')
  lines.push(`- 生成时间：${report.generatedAt}`)
  lines.push(`- 结论：${report.gates.every(gate => gate.ok) ? '全部闸门通过' : '存在阻断项'}`, '')
  lines.push('## 对象数量', '', '| 对象 | 数量 |', '| --- | ---: |')
  for (const [key, label] of [['manuals', '手册'], ['chapters', '章节'], ['fragments', '章节片段'], ['pages', '页面'], ['templates', '模板'], ['products', '产品'], ['categories', '分类'], ['contentAssets', '内容资源'], ['siteImages', '站点图片']]) lines.push(`| ${label} | ${report.summary[key]} |`)
  lines.push('', '## 闸门', '', '| 闸门 | 结果 | 说明 |', '| --- | --- | --- |')
  for (const gate of report.gates) {
    const details = Object.entries(gate.details ?? {}).filter(([, value]) => Array.isArray(value) ? value.length : value !== undefined).map(([key, value]) => Array.isArray(value) ? `${key} ${value.length}` : `${key} ${value}`).join('，')
    lines.push(`| ${gate.title} | ${gate.ok ? '通过' : '失败'} | ${details || '—'} |`)
  }
  if (report.issues.length) {
    lines.push('', '## 阻断项', '')
    for (const issue of report.issues.slice(0, 200)) lines.push(`- [${issue.gate}] ${issue.path}：${issue.message}`)
    if (report.issues.length > 200) lines.push(`- 其余 ${report.issues.length - 200} 项省略。`)
  }
  lines.push('', '## 章节对应关系', '', '| 手册 | 章节 | 标题 | 新地址 |', '| --- | --- | --- | --- |')
  for (const item of report.correspondence) lines.push(`| ${item.manualId} | ${item.chapterId} | ${item.title} | ${item.path} |`)
  const referenced = report.correspondence.length
  lines.push('', `共 ${referenced} 个章节；现有 ${workspace.manuals.length} 份源手册已逐行归属校验。`, '')
  return lines.join('\n')
}
