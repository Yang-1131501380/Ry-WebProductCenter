import { createHash } from 'node:crypto'
import { createReadStream, existsSync, lstatSync, readdirSync, realpathSync, statSync } from 'node:fs'
import path from 'node:path'
import { isImageFile, isVideoFile, isDownloadableFile, previewFormat } from '../content/file-support.mjs'

export const slash = (value) => value.replaceAll('\\', '/')
export const digest = (value) => createHash('sha256').update(value).digest('hex')
export const fileId = (slug, relativePath) => `${slug}-${digest(relativePath).slice(0, 20)}`
export const sharedId = (filename, hash) => `shared-${digest(filename + '\0' + hash).slice(0, 20)}`
export const isCAD = (filename) => /\.(step|stp)$/i.test(filename)

export function safePath(root, relativePath, { optional = false } = {}) {
  if (!relativePath || relativePath.includes('\\') || relativePath.split('/').some((segment) => !segment || segment === '.' || segment === '..' || /[:\u0000-\u001f]/.test(segment)) || path.isAbsolute(relativePath)) throw new Error(`资源路径无效：${relativePath}`)
  const target = path.resolve(root, ...relativePath.split('/'))
  const relative = path.relative(root, target)
  if (relative.startsWith('..') || path.isAbsolute(relative)) throw new Error(`资源路径越界：${relativePath}`)
  let current = root
  for (const segment of relativePath.split('/')) {
    current = path.join(current, segment)
    if (existsSync(current)) {
      if (lstatSync(current).isSymbolicLink()) throw new Error(`不支持符号链接或目录联接：${current}`)
    } else if (!optional) throw new Error(`找不到源资源：${relativePath}`)
  }
  if (existsSync(target)) {
    const canonical = path.relative(realpathSync(root), realpathSync(target))
    if (canonical.startsWith('..') || path.isAbsolute(canonical)) throw new Error(`资源真实路径越界：${relativePath}`)
  }
  return target
}

export function collectFiles(root, prefix = '') {
  if (lstatSync(root).isSymbolicLink()) throw new Error(`不支持符号链接或目录联接：${root}`)
  return readdirSync(root, { withFileTypes: true }).sort((left, right) => left.name.localeCompare(right.name, 'zh-CN', { numeric: true })).flatMap((entry) => {
    const filename = prefix + entry.name
    const absolute = safePath(root, entry.name)
    if (entry.isDirectory()) return collectFiles(absolute, filename + '/')
    if (!entry.isFile()) throw new Error(`不是普通资源文件：${absolute}`)
    return [{ path: filename, filename: entry.name, size: statSync(absolute).size, ...previewFormat(entry.name) }]
  })
}

export async function hashFile(filename) {
  const hash = createHash('sha256')
  for await (const chunk of createReadStream(filename)) hash.update(chunk)
  return hash.digest('hex')
}

export function classifyFile(filename) {
  if (isImageFile(filename)) return 'Picture'
  if (isVideoFile(filename)) return 'Video'
  if (isCAD(filename)) return 'Model/CAD'
  if (/\.(docx?|xlsx?|pdf|pptx?)$/i.test(filename)) return 'Document'
  if (/\.(h|hpp|lib|dll|so)$/i.test(filename)) return 'SDK'
  if (/\.(sh|bash)$/i.test(filename)) return 'SDK/Tools'
  if (/\.(py|c|cpp|cc|cxx)$/i.test(filename)) return 'SDK/Examples'
  if (/\.(xml|realman)$/i.test(filename)) return 'Config'
  if (/\.txt$/i.test(filename)) return 'Action'
  if (/Driver|npcap/i.test(filename)) return 'Driver'
  if (/Rui_Hand_setup|rui-hand_|DirectXRepair|JCurve/i.test(filename)) return 'Software'
  if (/SmartHand|RyClaw 110|ARM_DEMO|rh6_rm/i.test(filename)) return 'SDK/Examples'
  if (/URDF|mujoco|mojo_rh|^rh1621hand_[yz]|^ruihand6[yz]|^1621Bhand_|^061[156]|^(110|120)\.zip$/i.test(filename)) return 'Model/Simulation'
  if (/linux|windows|SocketCan|pcan|RyHandLib/i.test(filename)) return 'SDK'
  return ''
}

export function groupDownloads(files) {
  const groups = new Map()
  for (const file of files.filter((item) => (isDownloadableFile(item.filename) || item.kind === 'video'))) {
    const key = isCAD(file.filename) ? `${file.product}\0${file.path}` : `${file.locale ?? 'zh-CN'}\0${file.filename}\0${file.sha256}`
    if (!groups.has(key)) groups.set(key, [])
    groups.get(key).push(file)
  }
  return [...groups.values()].map((members) => {
    const sources = [...new Set(members.map((file) => file.product))]
    const representative = members.find((file) => file.product === 'shared') ?? members[0]
    const shared = sources.includes('shared') || sources.length > 1
    const id = shared ? sharedId(representative.filename, representative.sha256) : representative.id
    return { ...representative, id, shared, members, sources }
  }).sort((left, right) => left.filename.localeCompare(right.filename, 'zh-CN', { numeric: true }) || left.id.localeCompare(right.id))
}
