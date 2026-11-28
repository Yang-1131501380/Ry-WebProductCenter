import { createHash, timingSafeEqual, randomBytes } from 'node:crypto'
import { networkInterfaces } from 'node:os'
import { cookieValue } from '../collaboration/auth.mjs'
import { atomic, fail, get, put, all, remove } from '../collaboration/state.mjs'
import path from 'node:path'

const hash = value => createHash('sha256').update(value).digest('hex')
const equal = (left, right) => typeof left === 'string' && typeof right === 'string' && Buffer.byteLength(left) === Buffer.byteLength(right) && timingSafeEqual(Buffer.from(left), Buffer.from(right))
const loopback = host => ['127.0.0.1', 'localhost', '[::1]'].includes(host)
export const desktopAccessToken = secret => hash(`${secret}:lan-access`)
export const desktopKey = root => hash(path.resolve(root)).slice(0, 20)
export function desktopRuntime(request, clientAddress) {
  const url = new URL(request.url)
  const secret = process.env.ADMIN_DESKTOP_TOKEN
  if (!process.env.ADMIN_DESKTOP_ORIGIN || !/^[a-f0-9]{64}$/.test(secret ?? '')) fail('CONFIGURATION', 'LAN 后台启动凭据未配置。', 503)
  const configured = new URL(process.env.ADMIN_DESKTOP_ORIGIN)
  // Node 适配器可能把内部 request.url 规范化为 localhost，来源比较仍以校验后的 Host 为准。
  const requested = new URL(`${configured.protocol}//${request.headers.get('host') ?? url.host}`)
  const hosts = new Set(['127.0.0.1', 'localhost', '[::1]', ...Object.values(networkInterfaces()).flat().filter(Boolean).map(item => item.family === 'IPv6' ? `[${item.address}]` : item.address)])
  if (!/^[a-f0-9]{64}$/.test(secret ?? '') || !hosts.has(url.hostname) || !hosts.has(requested.hostname) || requested.port !== configured.port || requested.username || requested.password || requested.pathname !== '/' || requested.search || requested.hash || url.protocol !== configured.protocol || url.port !== configured.port || url.username || url.password) fail('DESKTOP_ORIGIN', '后台地址必须是本服务的回环或 LAN 接口地址。', 403)
  const controlClient = loopback(url.hostname) && (!clientAddress || ['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(clientAddress))
  const launch = hash(`${secret}:instance`)
  process.env.ADMIN_DESKTOP_INSTANCE = launch
  const cookieName = `ry_desktop_${desktopKey(process.env.ADMIN_WORKSPACE || process.cwd())}`
  if (url.pathname === '/desktop/health') {
    if (!controlClient || !equal(request.headers.get('x-desktop-launcher'), secret)) fail('UNAUTHENTICATED', '控制接口仅供本机启动器使用。', 401)
    return Response.json({ desktop: true, key: desktopKey(process.env.ADMIN_WORKSPACE || process.cwd()) }, { headers: { 'cache-control': 'no-store' } })
  }
  if (url.pathname === '/desktop/enter') {
    if (request.method !== 'GET') fail('METHOD', '请使用访问链接进入。', 405)
    const automation = controlClient && equal(url.searchParams.get('token'), secret)
    if (!automation && !equal(url.searchParams.get('access'), desktopAccessToken(secret))) fail('UNAUTHENTICATED', '访问凭据已失效，请向服务启动者索取新的 LAN 访问链接。', 401)
    const raw = automation ? hash(`${secret}:automation`) : randomBytes(32).toString('hex')
    atomic(() => {
      for (const entry of all('desktop-session')) if (entry.expires <= Date.now() || entry.launch !== launch) remove('desktop-session', entry.id)
      const existing = automation && get('desktop-session', hash(raw))
      put('desktop-session', hash(raw), existing?.expires > Date.now() && existing.launch === launch ? existing : { id: hash(raw), launch, csrf: randomBytes(32).toString('hex'), expires: Date.now() + 8 * 60 * 60 * 1000 })
    })
    return new Response(null, { status: 303, headers: { location: '/admin', 'set-cookie': `${cookieName}=${raw}; Path=/; HttpOnly; SameSite=Strict; Max-Age=28800${url.protocol === 'https:' ? '; Secure' : ''}`, 'cache-control': 'no-store', 'referrer-policy': 'no-referrer' } })
  }
  const raw = cookieValue(request, cookieName)
  const authSession = raw && hash(raw)
  const session = authSession && get('desktop-session', authSession)
  if (!session || session.expires <= Date.now() || session.launch !== launch) fail('UNAUTHENTICATED', '请使用有效访问链接重新进入后台。', 401)
  if (!['GET', 'HEAD'].includes(request.method) && (request.headers.get('origin') !== requested.origin || !equal(request.headers.get('x-csrf-token'), session.csrf))) fail('CSRF', '写入请求来源或安全令牌不正确。', 403)
  return { id: 'desktop', login: 'LAN 资料工作区', name: 'LAN 资料工作区', authSession, local: true, desktop: true, csrf: session.csrf, permissions: { read: true, write: true, admin: true } }
}
