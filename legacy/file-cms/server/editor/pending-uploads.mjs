import { fail } from '../collaboration/state.mjs'

// 上传内容只留在进程内，并绑定登录、章节和编辑占用；退出进程不恢复。
const uploads = new Map()
const MAX_PENDING = 256 * 1024 * 1024
const keyOf = (user, authority, id) => JSON.stringify([user.authSession, authority.target, authority.session, authority.token, id])
function liveUploads() {
  const now = Date.now()
  for (const [key, entry] of uploads) if (entry.expires <= now) uploads.delete(key)
  return uploads.values()
}
export function stageUpload(user, authority, root, asset, bytes) {
  const key = keyOf(user, authority, asset.id)
  let size = bytes.length
  for (const entry of liveUploads()) if (entry.key !== key) size += entry.bytes.length
  if (size > MAX_PENDING) fail('UPLOAD_CAPACITY', '待保存资源超出服务器临时容量，请先保存或稍后再试。', 413)
  uploads.set(key, { key, root, user: user.authSession, asset, bytes, expires: Date.now() + 30 * 60 * 1000 })
}
export function pendingUpload(user, authority, id) {
  const upload = uploads.get(keyOf(user, authority, id))
  return upload?.expires > Date.now() ? upload : null
}
export function findUpload(user, root, id) {
  for (const entry of liveUploads()) if (entry.user === user.authSession && entry.root === root && entry.asset.id === id) return entry
  return null
}
export function forgetUpload(entry) { uploads.delete(entry.key) }
