// Compatibility source is a projection, never an independently editable draft.
// Rebuild from the latest chapter tree/files so parallel chapter patches cannot
// overwrite the manual's legacy source with an older complete document.
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { safePath } from '../../../shared/filesystem/resource-files.mjs'
import { isLocalizedDirectory } from '../../../shared/content/layout.mjs'
import { createHeadingParser, parseSections, sectionBody, formatHeading } from '../../../shared/model/markdown.mjs'
import { rewriteLinks } from '../../../shared/content/relative-links.mjs'
const flatten = items => (items ?? []).flatMap(item => [item, ...flatten(item.children)])
export function compatibilityFiles(model, files, root, manualIds = Object.keys(model.manuals)) {
  const result = new Map()
  const parser = createHeadingParser()
  const read = file => files.get(`content/${file}`) ?? readFileSync(safePath(root, `content/${file}`), 'utf8')
  for (const id of manualIds) {
    const manual = model.manuals[id]
    if (!manual || !isLocalizedDirectory(manual.sourceDirectory)) continue
    const directory = `${manual.sourceDirectory}/source`
    const absolute = safePath(root, `content/${directory}`, { optional: true })
    const originals = existsSync(absolute) ? readdirSync(absolute).filter(name => /\.md$/i.test(name)) : []
    if (originals.length > 1) throw new Error(`兼容稿目录存在多份源文件：${directory}`)
    const file = `${directory}/${originals[0] ?? `${manual.id}.md`}`
    const chunks = []
    const append = (text, source) => chunks.push(rewriteLinks(text, { fromDir: path.posix.dirname(source), toDir: directory }).text.trim())
    for (const chapter of flatten(manual.chapters)) {
      if (chapter.source) { append(read(chapter.source), chapter.source); continue }
      for (const fragment of chapter.fragments ?? []) {
        if (fragment.kind === 'markdown') { append(read(fragment.file), fragment.file); continue }
        const owner = model.manuals[fragment.manualId]
        const source = flatten(owner?.chapters).find(node => node.id === fragment.chapterId)?.source
        if (!source) throw new Error(`组合章节引用缺少源文件：${fragment.manualId}/${fragment.chapterId}`)
        const text = read(source), sections = parseSections(parser, text), lines = text.split(/\r?\n/)
        const stop = fragment.toAnchor ? sections.findIndex(section => section.anchor === fragment.toAnchor) : sections.length
        if (stop < 0) throw new Error(`组合章节引用缺少结束锚点：${fragment.toAnchor}`)
        const transformed = sections.slice(0, stop).map(section => {
          const body = sectionBody(section, lines), level = fragment.transform.headingLevels[section.level]
          return level == null ? body : `${formatHeading(level, fragment.transform.rename?.[section.text] ?? section.text, `${fragment.transform.anchorPrefix ?? ''}${section.anchor}`)}\n\n${body}`
        })
        append(`## ${fragment.group.title} {#${fragment.group.id}}\n\n${transformed.join('\n\n')}`, source)
      }
    }
    const old = originals.length ? readFileSync(safePath(root, `content/${file}`), 'utf8') : ''
    const frontmatter = old.match(/^---\r?\n[\s\S]*?\r?\n---\r?\n/)?.[0] ?? ''
    result.set(`content/${file}`, `${frontmatter}${chunks.filter(Boolean).join('\n\n')}\n`)
  }
  return result
}
