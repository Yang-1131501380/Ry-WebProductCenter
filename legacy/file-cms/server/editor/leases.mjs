// Targeted editing authority. The final caller must assert inside state.atomic.
import { randomUUID } from 'node:crypto'
import { all, atomic, fail, get, put, remove } from '../collaboration/state.mjs'
import { permission } from '../collaboration/auth.mjs'
import { pendingUpload } from './pending-uploads.mjs'

function sessionId(id) {
  if (typeof id !== 'string' || !/^[A-Za-z0-9_-]{8,96}$/.test(id)) fail('SESSION_ID', '编辑会话标识不正确。')
  return id
}

export const LEASE_TTL = 120000
const ID = '[a-z0-9]+(?:-[a-z0-9]+)*'
const TARGET = new RegExp(`^(?:site|manual:${ID}|page:${ID}|chapter:${ID}/${ID})$`)
export function parseTarget(target) {
  if (typeof target !== 'string' || !TARGET.test(target)) fail('INVALID_TARGET', '需要有效的章节或共享操作目标。')
  return target
}
export function assertLiveIdentity(user) {
  permission(user, 'write')
  if (user.authSession) {
    const record = get(user.desktop ? 'desktop-session' : 'session', user.authSession)
    if (!record || record.expires <= Date.now() || (user.desktop && record.launch !== process.env.ADMIN_DESKTOP_INSTANCE)) fail('UNAUTHENTICATED', '登录会话已失效，请重新进入后台。', 401)
  } else if (user.desktop) fail('UNAUTHENTICATED', '需要独立的后台登录会话。', 401)
}
const owner = user => `${user.id}:${user.authSession ?? ''}`
function conflicts(left, right) {
  if (left === 'repository' || right === 'repository') return left === right
  if (left === 'site' || right === 'site') return true
  if (left === right) return true
  return (left.startsWith('manual:') && right.startsWith(`chapter:${left.slice(7)}/`)) || (right.startsWith('manual:') && left.startsWith(`chapter:${right.slice(7)}/`))
}
function live(record) {
  if (!record || record.expires <= Date.now()) return false
  if (!record.authSession) return true
  const identity = get(record.desktop ? 'desktop-session' : 'session', record.authSession)
  return !!identity && identity.expires > Date.now() && (!record.desktop || identity.launch === process.env.ADMIN_DESKTOP_INSTANCE)
}
export function assertTargetLease(user, target, session, token) {
  assertLiveIdentity(user); parseTarget(target); sessionId(session)
  const current = get('editor-lease', target)
  if (!live(current) || current.owner !== owner(user) || current.session !== session || !token || current.token !== token) fail('LEASE_LOST', '此目标的编辑占用已失效，修改未写入，请重新取得编辑权。', 409)
  return current
}
export function targetLease(user, target, action, session, token) {
  parseTarget(target); sessionId(session); permission(user, action === 'status' ? 'read' : 'write')
  if (!['status', 'acquire', 'renew', 'release'].includes(action)) fail('INVALID_ACTION', '未知的占用操作。')
  return atomic(() => {
    if (action !== 'status') assertLiveIdentity(user)
    const current = get('editor-lease', target)
    if (action === 'status') {
      const blocker = all('editor-lease').find(item => live(item) && conflicts(target, item.target))
      return { target, locked: !!blocker, expires: blocker?.expires ?? null }
    }
    if (action === 'release') {
      // Even a copied token is not authority for a different user/login/editor session.
      assertTargetLease(user, target, session, token)
      remove('editor-lease', target)
      return { target, locked: false, expires: null }
    }
    if (action === 'acquire' && live(current) && (current.owner !== owner(user) || current.session !== session || current.token !== token)) fail('EDITOR_OCCUPIED', '此章节正在由另一有效会话编辑；其他章节仍可使用。', 409)
    if (action === 'renew' || live(current)) {
      assertTargetLease(user, target, session, token)
      const next = { ...current, expires: Date.now() + LEASE_TTL }
      put('editor-lease', target, next)
      return { target, locked: true, expires: next.expires, token: next.token }
    }
    const blocker = all('editor-lease').find(item => live(item) && conflicts(target, item.target))
    if (blocker) fail('EDITOR_OCCUPIED', '此章节或共享范围正在被另一会话编辑；其他章节仍可使用。', 409)
    const next = { target, user: user.id, owner: owner(user), authSession: user.authSession, desktop: !!user.desktop, session, token: randomUUID(), expires: Date.now() + LEASE_TTL }
    put('editor-lease', target, next)
    return { target, locked: true, expires: next.expires, token: next.token }
  })
}
export function requestLease(request) {
  return { target: parseTarget(request.headers.get('x-editor-target')), session: request.headers.get('x-editor-session') ?? '', token: request.headers.get('x-editor-lease') ?? '' }
}
export function assertRequestLease(user, request, expectedTarget) {
  const authority = requestLease(request)
  if (expectedTarget && authority.target !== expectedTarget) fail('LEASE_TARGET', '编辑占用与操作目标不一致。', 409)
  assertTargetLease(user, authority.target, authority.session, authority.token)
  return authority
}
export function assertSaveTarget(user, scope, input, authority) {
  assertTargetLease(user, authority.target, authority.session, authority.token)
  const target = authority.target
  if (input.operations !== undefined && !Array.isArray(input.operations)) fail('INVALID_SAVE', '保存变更必须是数组。')
  for (const op of input.operations ?? []) if (!op || typeof op !== 'object') fail('INVALID_SAVE', '保存变更格式不正确。')
  if (target.startsWith('chapter:')) {
    const [manualId, chapterId] = target.slice(8).split('/')
    if (scope !== `manual:${manualId}` || input.discard) fail('LEASE_TARGET', '章节占用不能修改整个手册保存。', 409)
    for (const op of input.operations ?? []) {
      if (op.type === 'asset.register') {
        const pending = pendingUpload(user, authority, op.asset?.id)
        if (!pending || JSON.stringify(pending.asset) !== JSON.stringify(op.asset)) fail('UPLOAD_AUTHORITY', '只能登记此章节当前编辑会话上传的资源。', 409)
      } else if (!['chapter.update', 'chapter.meta'].includes(op.type) || op.manualId !== manualId || op.chapterId !== chapterId) fail('LEASE_TARGET', '章节占用不能写入其他章节或共享结构。', 409)
    }
  } else {
    if (target !== scope) fail('LEASE_TARGET', '共享范围占用与保存范围不一致。', 409)
    for (const op of input.operations ?? []) {
      if (op.type === 'asset.register') {
        const pending = pendingUpload(user, authority, op.asset?.id)
        if (!pending || JSON.stringify(pending.asset) !== JSON.stringify(op.asset)) fail('UPLOAD_AUTHORITY', '资源登记需要当前范围和当前会话的上传凭据。', 409)
      }
    }
  }
}
