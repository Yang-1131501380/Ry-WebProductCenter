import { defineMiddleware } from 'astro:middleware'
import { desktopRuntime } from '../server/desktop/runtime.mjs'
import { principals } from '../server/collaboration/auth.mjs'
import { errorResponse, fail } from '../server/collaboration/state.mjs'

export const onRequest = defineMiddleware(async ({ request, url, clientAddress }, next) => {
  try {
    const user = desktopRuntime(request, clientAddress)
    if (user instanceof Response) return user
    if (!['GET', 'HEAD'].includes(request.method) && !url.pathname.startsWith('/api/editor/')) fail('METHOD', '请在章节工作台保存正式内容。', 405)
    return principals.run(user, async () => {
      const response = await next()
      response.headers.set('Cache-Control', 'no-store')
      response.headers.set('X-Content-Type-Options', 'nosniff')
      response.headers.set('Referrer-Policy', 'no-referrer')
      return response
    })
  } catch (error: any) {
    if (error.status === 401 && !url.pathname.startsWith('/api/')) {
      return new Response('<!doctype html><html lang="zh-CN"><meta charset="utf-8"><title>后台登录</title><body><h1>请使用 LAN 访问链接进入后台</h1><p>请向服务启动者索取访问链接。本机与 LAN 成员均须验证凭据。</p></body></html>', { status: 401, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'referrer-policy': 'no-referrer' } })
    }
    return errorResponse(error)
  }
})
