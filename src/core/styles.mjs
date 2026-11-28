// Server adapter for the same CSS import entry consumed by Astro/Vite.
import { readFileSync, statSync } from 'node:fs'
import path from 'node:path'
import { projectRoot } from './filesystem/paths.mjs'

export const SHARED_STYLE_ENTRY = 'src/core/styles.css'
const sources = new Map()
function readSource(filename) {
  const { size, mtimeMs } = statSync(filename)
  const cached = sources.get(filename)
  if (cached?.size === size && cached.mtimeMs === mtimeMs) return cached.css
  const css = readFileSync(filename, 'utf8')
  sources.set(filename, { size, mtimeMs, css })
  return css
}

export function readStyleFiles(files, { root = projectRoot, fontBase = '/api/editor/fonts/files/' } = {}) {
  const included = new Set()
  const fontRoot = path.resolve(root, 'src/core/theme/fonts/files')
  const load = filename => {
    if (included.has(filename)) return ''
    included.add(filename)
    const css = readSource(filename).replace(/@import\s+['"]([^'"]+)['"]\s*;/g, (_match, relative) => {
      if (!relative.startsWith('.')) throw new Error(`样式入口只接受本地相对导入：${relative}`)
      return load(path.resolve(path.dirname(filename), relative))
    })
    return css.replace(/url\(\s*(['"]?)([^'"\s)]+)\1\s*\)/g, (match, _quote, value) => {
      if (!value.startsWith('.')) return match
      const target = path.resolve(path.dirname(filename), value)
      const relative = path.relative(fontRoot, target)
      if (!relative.startsWith('..') && !path.isAbsolute(relative)) return `url(${fontBase}${relative.replaceAll('\\', '/')})`
      // Imported font URLs have already been rewritten by their owning file.
      throw new Error(`样式资源尚未提供服务器地址适配：${value} (${filename})`)
    })
  }
  return files.map(file => load(path.resolve(root, file))).join('\n')
}
