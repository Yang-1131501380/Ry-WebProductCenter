import { createReadStream } from 'node:fs'
import { realpath, stat } from 'node:fs/promises'
import path from 'node:path'
import { pipeline } from 'node:stream'

const types = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.txt': 'text/plain; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8', '.wasm': 'application/wasm',
  '.zip': 'application/zip', '.pdf': 'application/pdf',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.gif': 'image/gif',
  '.svg': 'image/svg+xml', '.webp': 'image/webp', '.avif': 'image/avif', '.bmp': 'image/bmp', '.ico': 'image/x-icon',
  '.mp4': 'video/mp4', '.webm': 'video/webm', '.mov': 'video/quicktime', '.ogv': 'video/ogg',
  '.woff': 'font/woff', '.woff2': 'font/woff2', '.ttf': 'font/ttf', '.otf': 'font/otf'
}
const inside = (root, target) => {
  const relative = path.relative(root, target)
  return relative === '' || (!relative.startsWith('..' + path.sep) && relative !== '..' && !path.isAbsolute(relative))
}

export function staticFiles(root, { attachmentsOnly = false, mountPath = '', allowLegacyBundles = true } = {}) {
  const absoluteRoot = path.resolve(root)
  const reply = (res, status, message) => {
    res.writeHead(status, { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' })
    res.end(message)
  }
  return async (req, res, next) => {
    const requestedPath = (req.url ?? '/').split('?', 1)[0]
    if (mountPath && !requestedPath.startsWith(mountPath + '/')) return reply(res, 404, '文件不存在。')
    const rawPath = requestedPath.slice(mountPath.length)
    if (attachmentsOnly && !/^\/assets\/(?:bundles|archives|previews)\//.test(rawPath) && !rawPath.startsWith('/attachments/') && !rawPath.startsWith('/bundles/') && !rawPath.startsWith('/archive-indexes/') && !rawPath.startsWith('/file-previews/') && rawPath !== '/robots.txt') return next?.()
    if (!['GET', 'HEAD'].includes(req.method ?? '')) { res.setHeader('Allow', 'GET, HEAD'); return reply(res, 405, '仅支持读取静态文件。') }
    let pathname
    try { pathname = decodeURIComponent(rawPath) } catch { return reply(res, 400, '文件地址编码无效。') }
    if (!pathname.startsWith('/') || /[\\\u0000-\u001f]/.test(pathname) || pathname.split('/').some((segment) => segment === '..' || segment === '.')) return reply(res, 400, '文件地址无效。')
    if (/^\/assets\/bundles(?:\/|$)/.test(pathname) || (!allowLegacyBundles && /^\/bundles(?:\/|$)/.test(pathname))) return reply(res, 404, '文件不存在。')
    const bundle = pathname.startsWith('/bundles/')
    const attachment = bundle || pathname.startsWith('/attachments/')
    if (bundle ? !/^\/bundles\/(?:(?:mechanical|complete)\/[a-z0-9-]+|categories\/[a-z0-9-]+\/(?:software|mechanical|sdk|simulation|actions|documents|config))\/[a-f0-9]{20}\/[^/]+\.zip$/.test(pathname) : attachment && !/^\/attachments\/[a-z0-9-]+\/.+/.test(pathname)) return reply(res, 404, '文件不存在。')
    const requested = path.resolve(absoluteRoot, '.' + pathname)
    if (!inside(absoluteRoot, requested)) return reply(res, 403, '不能访问站点目录以外的文件。')
    try {
      let file = requested
      let info = await stat(file)
      if (info.isDirectory()) {
        if (attachment) return reply(res, 404, '请选择具体文件；不提供目录下载。')
        file = path.join(file, 'index.html')
        info = await stat(file)
      }
      if (!info.isFile()) return reply(res, 404, '文件不存在。')
      const [canonicalRoot, canonicalFile] = await Promise.all([realpath(absoluteRoot), realpath(file)])
      if (!inside(canonicalRoot, canonicalFile)) return reply(res, 403, '不能访问站点目录以外的文件。')
      const extension = path.extname(file).toLowerCase()
      const inlineMedia = attachment && (/^(?:image|video)\//.test(types[extension] ?? '') || extension === '.pdf') && (extension === '.mp4' || new URL(req.url, 'http://static.local').searchParams.get('preview') === '1')
      const type = attachment && ['.html', '.htm', '.js', '.mjs', '.xml'].includes(extension)
        ? 'application/octet-stream' : types[extension] ?? 'application/octet-stream'
      res.setHeader('Content-Type', type)
      res.setHeader('X-Content-Type-Options', 'nosniff')
      res.setHeader('Cache-Control', 'no-cache')
      res.setHeader('Accept-Ranges', 'bytes')
      if (attachment) {
        const encodedName = encodeURIComponent(path.basename(file)).replace(/['()*]/g, (char) => '%' + char.charCodeAt(0).toString(16).toUpperCase())
        res.setHeader('Content-Disposition', `${inlineMedia ? 'inline' : 'attachment'}; filename="download"; filename*=UTF-8''${encodedName}`)
        if (!inlineMedia || extension === '.svg') res.setHeader('Content-Security-Policy', "sandbox; default-src 'none'")
      }
      let start = 0
      let end = info.size - 1
      if (req.headers.range && req.method !== 'HEAD') {
        const match = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range)
        if (!match || (!match[1] && !match[2]) || !info.size) {
          res.setHeader('Content-Range', `bytes */${info.size}`)
          res.writeHead(416); return res.end()
        }
        if (!match[1]) start = Math.max(0, info.size - Number(match[2]))
        else { start = Number(match[1]); if (match[2]) end = Math.min(end, Number(match[2])) }
        if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end) || start < 0 || start > end || start >= info.size) {
          res.setHeader('Content-Range', `bytes */${info.size}`)
          res.writeHead(416); return res.end()
        }
        res.statusCode = 206
        res.setHeader('Content-Range', `bytes ${start}-${end}/${info.size}`)
      }
      res.setHeader('Content-Length', Math.max(0, end - start + 1))
      if (req.method === 'HEAD' || !info.size) return res.end()
      pipeline(createReadStream(file, { start, end }), res, () => {})
    } catch (error) {
      if (!res.headersSent) reply(res, ['ENOENT', 'ENOTDIR'].includes(error.code) ? 404 : 500, '文件读取失败，请重新构建站点或联系资料维护人员。')
      else res.destroy()
    }
  }
}
