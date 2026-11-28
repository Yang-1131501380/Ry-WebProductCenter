import { principal, permission } from './collaboration/auth.mjs'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { EditorError, readManual, resolveImage } from './local-api.mjs'
import { readWorkspaceManuals, workspaceRoot } from './manuals.mjs'

export async function editorRequest(request, slug, asset = false) {
  try {
    const user = principal()
    if(user) permission(user, request.method === 'POST' ? 'write' : 'read')
    if (user?.desktop && !['GET', 'HEAD'].includes(request.method)) throw new EditorError('请使用章节工作台保存；旧整手册接口不允许绕过章节占用。', 409)
    const root = workspaceRoot()
    const manuals = await readWorkspaceManuals(root)
    if (!slug) return Response.json(manuals.map(({ slug, title, group }) => ({ slug, title, group })), { headers: { 'cache-control': 'no-store' } })
    const manual = manuals.find(manual => manual.slug === slug)
    if (!manual) throw new EditorError('没有登记此产品。', 404)
    if (asset) {
      const filename = resolveImage(manual, root, new URL(request.url).searchParams.get('path'))
      const ext = path.extname(filename).slice(1).toLowerCase()
      const type = { jpg: 'jpeg', jpeg: 'jpeg', png: 'png', gif: 'gif', webp: 'webp', avif: 'avif' }[ext]
      return new Response(readFileSync(filename), { headers: { 'content-type': `image/${type}`, 'cache-control': 'no-cache' } })
    }
    if (request.method === 'GET') return Response.json(readManual(manual, root), { headers: { 'cache-control': 'no-store' } })
    throw new EditorError('兼容手册入口只提供读取；请在章节工作台保存。', 405)
  } catch (error) {
    const status = error instanceof EditorError ? error.status : 400
    return Response.json({ error: error instanceof Error ? error.message : '操作失败，请重试。', code:error.code??'SAVE_FAILED' }, { status })
  }
}
