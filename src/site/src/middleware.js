import { defineMiddleware } from 'astro:middleware'
import { publicRoute } from '../build/public-routes.mjs'
import { readPublicRoutes } from '../build/site-data.mjs'
import { docsPath } from '../build/public-url.mjs'

// Shared renderers emit site-root paths (also used by the admin). Mount those
// HTML references here, without changing page identities or external links.
const tags = /<!--[\s\S]*?-->|<(script|style)\b((?:[^>"']|"[^"]*"|'[^']*')*)>([\s\S]*?)<\/\1\s*>|<[a-z][\w:-]*\b(?:[^>"']|"[^"]*"|'[^']*')*>/gi
const attributes = /\s+([^\s=<>/]+)(\s*=\s*)(?:"([^"]*)"|'([^']*)'|([^\s>]+))/g
const urlAttributes = new Set(['href', 'src', 'poster'])
function mountTag(tag, routes) {
  const mount = value => docsPath(publicRoute(value, routes))
  return tag.replace(attributes, (attribute, name, eq, double, single, bare) => {
    const key = name.toLowerCase()
    const value = double ?? single ?? bare
    const next = urlAttributes.has(key) ? mount(value)
      : key === 'srcset' && !value.includes('data:') ? value.replace(/(^|,)\s*([^\s,]+)/g, (_, sep, url) => sep + mount(url)) : value
    if (value === next) return attribute
    const quote = double !== undefined ? '"' : single !== undefined ? "'" : ''
    return attribute.slice(0, attribute.indexOf(name)) + name + eq + quote + next + quote
  })
}

export const onRequest = defineMiddleware(async (_, next) => {
  const response = await next()
  if (!response.headers.get('content-type')?.includes('text/html')) return response
  const routes = readPublicRoutes()
  const html = (await response.text()).replace(tags, (tag, name, attrs, body) => {
    if (tag.startsWith('<!--')) return tag
    return name ? mountTag(`<${name}${attrs}>`, routes) + body + `</${name}>` : mountTag(tag, routes)
  })
  const headers = new Headers(response.headers)
  headers.delete('content-length')
  return new Response(html, { status: response.status, statusText: response.statusText, headers })
})
