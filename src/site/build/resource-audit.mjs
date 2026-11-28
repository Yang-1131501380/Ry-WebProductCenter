import { isDownloadableFile } from '../../core/content/file-support.mjs'
import { isCAD } from '../../core/filesystem/resource-files.mjs'
import { downloadCategories } from '../../../content/publishing/downloads.mjs'

const code = (value) => '`' + value.replaceAll('|', '\\|') + '`'

export function resourceAudit(inventory, downloads, records) {
  const title = (slug) => records.find((record) => record.slug === slug)?.title ?? slug
  const current = [...inventory.values()].filter((file) => isDownloadableFile(file.filename)).map((file) => ({ ...file, product: records.find((record) => file.source.startsWith(record.relativeDirectory + '/assets/'))?.slug ?? file.source.match(/^shared\/products\/([^/]+)\//)?.[1] ?? 'shared' }))
  const duplicates = [...Map.groupBy(current.filter((file) => !isCAD(file.filename)), (file) => file.filename + '\0' + file.sha256).values()].filter((group) => group.length > 1)
  const versions = [...Map.groupBy(current, (file) => file.filename).values()].filter((group) => new Set(group.map((file) => file.sha256)).size > 1)
  const renamed = [...Map.groupBy(current, (file) => file.sha256).values()].filter((group) => new Set(group.map((file) => file.filename)).size > 1)
  const grouped = (entries) => entries.length ? entries.map((group) => `### ${[...new Set(group.map((file) => file.filename))].join(' / ')}\n\n` + group.map((file) => `- ${file.product === 'shared' ? '公共资源' : title(file.product)}：${code(file.source)}；SHA-256 ${code(file.sha256)}`).join('\n')).join('\n\n') : '无。'
  const sharingRows = downloads.filter((file) => file.shared).map((file) => `| ${code(file.filename)} | ${code(file.sha256)} | ${new Set(file.members.map((member) => member.source)).size} | ${file.sources.filter((slug) => slug !== 'shared').map(title).join('、') || '尚无登记或正文引用'} |`).join('\n')
  const currentRows = downloads.map((file) => `| ${code(file.filename)} | ${code(file.sha256)} | ${downloadCategories.find((category) => category.id === file.category).title} | ${code(file.source)} | ${code(file.applicableProducts[0] ? `/products/${file.applicableProducts[0]}/downloads.html#download-${file.category}` : file.url)} |`).join('\n')
  return `# 当前资源与重复清单\n\n由资料站内部准备器自动生成；当前源附件 ${inventory.size} 个，下载记录 ${downloads.length} 条，其中公共 ${downloads.filter((file) => file.shared).length} 条。\n\n仅同名同内容合并下载展示；STEP/STP 独立保留，图片、视频和技术文档不列入下载中心。源文件不自动移动或删除。\n\n## 当前公共文件与归属\n\n| 文件 | SHA-256 | 源文件份数 | 使用资料 |\n| --- | --- | --- | --- |\n${sharingRows}\n\n## 当前同名同内容重复项\n\n${grouped(duplicates)}\n\n## 当前同名不同内容：保留各版本\n\n${grouped(versions)}\n\n## 当前异名同内容：仅报告，不合并\n\n${grouped(renamed)}\n\n## 当前下载记录\n\n| 文件 | SHA-256 | 展示分区 | 源文件 | 下载定位 |\n| --- | --- | --- | --- | --- |\n${currentRows}\n`
}
