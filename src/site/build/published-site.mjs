import { readRelease } from '../../core/content/publish-release.mjs'
import { docsMount } from '../../core/content/collab-paths.mjs'
import { docsBase } from './public-url.mjs'
import { staticFiles } from './static-files.mjs'

// Preview the last successfully synced tree under both public URL prefixes.
export function servePublishedSite(target) {
  const mounts = [...new Set([docsBase, docsMount.replace(/\/$/, '')])]
  return async (req, res) => {
    const url = req.url ?? '/'
    const pathname = url.split('?', 1)[0]
    const mount = mounts.find(base => pathname === base || pathname.startsWith(base + '/'))
    if (mount === pathname || pathname === '/') {
      res.writeHead(302, { location: (mount ?? docsBase) + '/' + url.slice(pathname.length) })
      return res.end()
    }
    if (!mount) {
      res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' })
      return res.end('页面不存在。')
    }
    const release = await readRelease(target).catch(() => null)
    if (!release) {
      res.writeHead(503, { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store' })
      return res.end('暂无线上的资料站版本，请联系资料维护人员。')
    }
    return staticFiles(target, { mountPath: mount })(req, res)
  }
}
