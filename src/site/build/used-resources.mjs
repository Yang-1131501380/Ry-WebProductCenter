import { resourceSource } from '../../core/content/resource-state.mjs'

const decodeAttribute = value => value.replace(/&(amp|quot|apos|lt|gt|#39);/g, (_, entity) => ({ amp: '&', quot: '"', apos: "'", lt: '<', gt: '>', '#39': "'" })[entity])
const cleanUrl = value => decodeAttribute(value).split(/[?#]/, 1)[0]

// 只扫描最终页面 HTML；生成了预览或登记了文件，不代表正式页面引用了它。
export function createResourceUsageCollector(files, bundles = []) {
  const byUrl = new Map()
  const sources = new Set(files.map(file => resourceSource(file.source)))
  const addUrl = (url, source) => {
    if (!url) return
    const key = cleanUrl(url)
    const entries = byUrl.get(key) ?? new Set()
    entries.add(resourceSource(source))
    byUrl.set(key, entries)
  }
  for (const file of files) for (const url of [file.url, file.preview, file.externalUrl]) addUrl(url, file.source)
  const linkedBundles = new Map(bundles.map(bundle => [cleanUrl(bundle.url), bundle.sources]))
  const used = new Set()
  const byPage = {}
  return {
    addPage(route, html) {
      if (route.includes('/previews/')) return
      const referenced = new Set()
      const add = source => { const key = resourceSource(source); if (sources.has(key)) referenced.add(key) }
      const markup = html.replace(/<!--[\s\S]*?-->|<(script|style|template)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, '')
      for (const tag of markup.matchAll(/<[a-z][^>]*>/gi)) {
        for (const attribute of tag[0].matchAll(/\b(data-resource-source|src|href|poster|data-manual-video)=(['"])(.*?)\2/gi)) {
          const [, name, , value] = attribute
          if (name === 'data-resource-source') add(decodeAttribute(value))
          else if (name === 'data-manual-video') {
            const video = JSON.parse(decodeAttribute(value))
            if (video.source) add(video.source)
            for (const source of byUrl.get(cleanUrl(video.url ?? '')) ?? []) add(source)
          } else {
            const url = cleanUrl(value)
            for (const source of byUrl.get(url) ?? []) add(source)
            for (const source of linkedBundles.get(url) ?? []) add(source)
          }
        }
      }
      byPage[route] = [...referenced].sort()
      for (const source of referenced) used.add(source)
    },
    result() { return { usedResourceSources: [...used].sort(), resourceSourcesByPage: byPage } }
  }
}
