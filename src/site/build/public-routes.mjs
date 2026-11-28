import { CONTENT_CATEGORIES } from '../../core/content/layout.mjs'
import { docsBase, docsSite, withoutDocsBase } from './public-url.mjs'

const productSource = /^(?:zh-CN|en)\/products\/([^/]+)\/([^/]+)\/(.+)$/
const htmlPath = relative => '/' + relative.replace(/\.md$/, '.html')

function outputPath(logical, owners, previews) {
  const match = /^(\/en)?\/(products|protocols)\/([^/]+?)(?:\/(.+)|\.html)$/.exec(logical)
  const preview = previews.get(logical)
  if (preview) {
    const source = productSource.exec(preview)
    if (!source || !CONTENT_CATEGORIES.includes(source[1])) throw new Error(`预览缺少品类归属：${preview}`)
    return `${logical.startsWith('/en/') ? '/en' : ''}/products/${source[1]}/${source[2]}/previews/${logical.split('/').at(-1)}`
  }
  if (!match || (match[2] === 'protocols' && !owners.has(match[3]))) return logical
  const [, locale = '', section, slug, leaf] = match
  const source = productSource.exec(owners.get(slug) ?? '')
  if (!source || !CONTENT_CATEGORIES.includes(source[1])) throw new Error(`页面缺少品类归属：${logical}`)
  const [, category, owner, directory] = source
  const subdirectory = owner === 'common' ? '/' + directory.split('/').at(-1) : directory.endsWith('/host-software') ? '/host-software' : ''
  return `${locale}/products/${category}/${owner}${subdirectory}/${section === 'protocols' ? 'index.html' : leaf}`
}

// The shared content model retains its logical routes for editor and snapshot builds.
// Only the file-backed site's public routes follow the physical ownership tree.
export function buildPublicRoutes(pages, manuals, files) {
  const owners = new Map(manuals.map(manual => [manual.translationOf ?? manual.slug ?? manual.id, manual.sourceDirectory]))
  const previews = new Map(files.filter(file => file.preview).map(file => [decodeURIComponent(file.preview), file.source]))
  const routes = Object.fromEntries(pages.map(relative => {
    const logical = htmlPath(relative)
    return [logical, outputPath(logical, owners, previews)]
  }))
  const grouped = Map.groupBy(Object.keys(routes), logical => routes[logical].toLowerCase())
  for (const group of grouped.values()) {
    if (group.length < 2) continue
    for (const logical of group) {
      const source = previews.get(logical)
      if (!source) throw new Error(`公开页面地址冲突：${group.join(', ')}`)
      const directory = productSource.exec(source)[3].split('/').slice(0, -1).join('/')
      routes[logical] = routes[logical].replace('/previews/', `/previews/${directory}/`)
    }
  }
  if (new Set(Object.values(routes).map(route => route.toLowerCase())).size !== Object.keys(routes).length) throw new Error('公开页面地址冲突。')
  return routes
}

export function publicRoute(value, routes) {
  if (typeof value !== 'string') return value
  const absolute = value.startsWith(docsSite + docsBase + '/')
  const local = absolute ? value.slice(docsSite.length) : value
  if (!local.startsWith('/') || local.startsWith('//')) return value
  const [pathname] = local.split(/[?#]/, 1)
  const logical = withoutDocsBase(pathname)
  let decoded
  try { decoded = decodeURIComponent(logical) } catch { return value }
  const key = Object.hasOwn(routes, decoded) ? decoded : decoded.replace(/\/$/, '') + '/index.html'
  const next = Object.hasOwn(routes, key) ? routes[key] : undefined
  if (!next || next === key) return value
  return (absolute ? docsSite : '') + (pathname === logical ? '' : docsBase) + next.split('/').map(encodeURIComponent).join('/') + local.slice(pathname.length)
}

export const publicPage = (relative, routes) => routes[htmlPath(relative)].slice(1)
