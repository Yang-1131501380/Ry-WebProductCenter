import { assertUniqueRoutes, docsMount, encodeSegment, routeSegments } from './collab-paths.mjs'

export const formalMount = '/products/docs/'

export function publicChapterRoute(route, base) {
  if (!route || !base) return route
  return base + routeSegments(route).map(encodeSegment).join('/') + '/'
}

export function snapshotRouteSegments(route, base) {
  if (typeof route !== 'string' || !route.startsWith(base)) throw Error(`快照路由不属于挂载路径：${route}`)
  return routeSegments(docsMount + route.slice(base.length))
}

export function assertSnapshotRoutes(routes, base) {
  assertUniqueRoutes(Array.from(routes, route => docsMount + snapshotRouteSegments(route, base).map(encodeSegment).join('/') + '/'))
}

export function publicDownloadHref(href, base) {
  return base && typeof href === 'string' && href.startsWith(`${docsMount}downloads/`)
    ? base + href.slice(docsMount.length) : href
}

const legacySoftware = new Set(['ry-h1-16', 'ry-h1-16-a2', 'ry-h2', 'ry-h2-a1', 'ry-h5', 'ry-h6'])
export function legacyManualPaths({ locale, manual_source, chapter_source }) {
  if (!['zh-CN', 'en'].includes(locale) || !manual_source || !chapter_source) return []
  const prefix = locale === 'en' ? 'en/' : ''
  const id = locale === 'en' ? manual_source.replace(/-en$/, '') : manual_source
  if (id === 'modbus-rtu' && chapter_source === 'index') return [`${prefix}protocols/${id}.html`]
  return [`${prefix}products/${id}/${chapter_source}.html`,
    ...chapter_source === 'software' && legacySoftware.has(id) ? [`${prefix}products/${id}-software/index.html`] : []]
}

export function legacyFileParts(path, allowRoot = false) {
  if (!/^(?:[a-z0-9_-]+\/)*[a-z0-9_-]+\.html$/.test(path) || (!allowRoot && !path.includes('/')))
    throw Error(`无效的旧快照地址：${path}`)
  return path.split('/')
}
