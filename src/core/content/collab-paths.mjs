import path from 'node:path'

export const docsMount = '/docs/'
const segment = value => typeof value === 'string' && value.length > 0 && !/[/\\%?#\u0000-\u001f\u007f]/u.test(value) && value !== '.' && value !== '..' && value === value.trim()
export const encodeSegment = value => encodeURIComponent(value).replace(/[!'()*]/g, c => `%${c.charCodeAt(0).toString(16).toUpperCase()}`)
export function manualDirectory(value, locale) {
  const parts = typeof value === 'string' ? value.split('/') : []
  if (parts.length < 2 || !parts.every(segment) || !['en', 'zh-CN'].includes(parts[0]) || (locale && parts[0] !== locale)) throw Error(`无效的手册归属：${value}`)
  return value
}
export function chapterRoute(directory, slug) {
  if (!segment(slug)) throw Error(`无效的章节 slug：${slug}`)
  return docsMount + [...manualDirectory(directory).split('/'), ...(slug === 'index' ? [] : [slug])].map(encodeSegment).join('/') + '/'
}
export function routeSegments(route) {
  if (!route.startsWith(docsMount) || !route.endsWith('/')) throw Error(`无效的发布路由：${route}`)
  const rest = route.slice(docsMount.length)
  if (!rest) return []
  const parts = rest.slice(0, -1).split('/').map(decodeURIComponent)
  if (!parts.every(segment) || docsMount + parts.map(encodeSegment).join('/') + '/' !== route) throw Error(`无效的发布路由：${route}`)
  return parts
}
export function assertUniqueRoutes(routes) {
  const seen = new Set()
  for (const route of routes) {
    const identity = JSON.stringify(routeSegments(route).map(part=>part.normalize('NFC').toLowerCase()))
    if (seen.has(identity)) throw Error(`重复发布路由：${route}`)
    seen.add(identity)
  }
}
export function objectKey(directory, folder, filename, digest, length = 8) {
  if (!folder.split('/').every(segment) || !segment(filename) || !/^[a-f0-9]{64}$/.test(digest) || !Number.isInteger(length) || length < 8 || length > 64) throw Error(`无效的资源命名输入：${filename}`)
  const ext = path.posix.extname(filename)
  const key = `ProductCenter/${manualDirectory(directory)}/assets/${folder}/${filename.slice(0, filename.length - ext.length)}.${digest.slice(0, length)}${ext}`
  if (!validObjectKey(key)) throw Error(`无效或过长的资源键：${key}`)
  return key
}
export function validObjectKey(key) {
  return typeof key === 'string' && (/^collab\/[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(key) || ((key.startsWith('ProductCenter/') || key.startsWith('ProductsCenter/') || key.startsWith('productCenter/')) && Buffer.byteLength(key) <= 750 && key.split('/').every(part => segment(part) || (part.includes('%') && segment(part.replaceAll('%', '_'))))))
}
export function publicObjectUrl(base, key) {
  if (!validObjectKey(key)) throw Error(`无效的七牛资源键：${key}`)
  const url = new URL(base)
  if (url.protocol !== 'https:' || url.username || url.password || url.search || url.hash) throw Error('无效的七牛公开地址')
  return url.href.replace(/\/$/, '') + '/' + key.split('/').map(encodeSegment).join('/')
}
export async function chooseObjectKey(directory, folder, filename, digest, lookup) {
  for (let length = 8; length <= 64; length++) {
    const key = objectKey(directory, folder, filename, digest, length)
    const existing = await lookup(key)
    if (existing == null || existing === digest) return { key, reuse: existing != null }
  }
  throw Error(`无法分配不可变对象键：${filename}`)
}

const downloadPrefix = `${docsMount}downloads/`
export function localDownloadRoute(digest, filename) {
  if (!/^[a-f0-9]{64}$/.test(digest) || !segment(filename) || /[:*"<>|]/.test(filename)) throw Error('无效的本地附件路径')
  return `${downloadPrefix}${digest}/${encodeSegment(filename)}`
}
export function localDownloadPath(href) {
  if (typeof href !== 'string' || !href.startsWith(downloadPrefix)) return null
  const [digest,encoded,...rest] = href.slice(downloadPrefix.length).split('/')
  const filename = decodeURIComponent(encoded ?? '')
  if (rest.length || localDownloadRoute(digest,filename)!==href) throw Error('无效的本地附件地址')
  return {digest,filename}
}
