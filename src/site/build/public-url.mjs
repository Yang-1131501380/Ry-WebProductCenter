export const docsSite = 'https://www.ruirobot.cn'
export const docsBase = '/products/docs'

export function withoutDocsBase(pathname) {
  if (pathname === docsBase) return '/'
  return pathname.startsWith(docsBase + '/') ? pathname.slice(docsBase.length) : pathname
}

export function docsPath(value) {
  if (typeof value !== 'string' || !value.startsWith('/') || value.startsWith('//') || value.split(/[?#]/, 1).some(path => path === docsBase || path.startsWith(docsBase + '/'))) return value
  return docsBase + value
}

export const docsUrl = value => new URL(docsPath(value), docsSite).href
