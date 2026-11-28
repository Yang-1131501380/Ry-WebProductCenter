import { readPublicRoutes } from './site-data.mjs'

let publicPages
// 公开地址在两种语言中均保留明确的 index.html 文件名。
export function sitemapPagePath(pathname) {
  const route = pathname.replace(/\/$/, '')
  if (!route) return '/'
  publicPages ??= new Set(Object.values(readPublicRoutes()))
  if (publicPages.has(route + '/index.html')) return route + '/index.html'
  return route.endsWith('.html') ? route : route + '.html'
}
