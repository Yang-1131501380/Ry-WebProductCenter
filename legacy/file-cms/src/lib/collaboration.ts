import { adminText as uiText } from './locale'
type Identity = { id: string; login: string; csrf: string; permissions: { read: boolean; write: boolean; admin: boolean } }
let loading: Promise<Identity> | null = null
export function currentUser() {
  return loading ??= fetch('/api/collaboration/me', { cache: 'no-store' }).then(async response => {
    if (!response.ok) throw new Error(uiText('登录已失效，请用 LAN 访问链接重新进入。', 'Your login expired. Re-enter using the LAN access link.'))
    return response.json()
  }).catch(error => { loading = null; throw error })
}
export async function writeHeaders(extra: Record<string, string> = {}) {
  const user = await currentUser()
  return { ...extra, 'x-csrf-token': user.csrf }
}

// 只移除当前同源的旧恢复项，不再新建持久化草稿。
export function removeLegacyBrowserDrafts() {
  for (const storage of [localStorage, sessionStorage]) {
    for (const key of Object.keys(storage)) if (/^(?:ruiyan.*(?:draft|recovery)|ry-editor-recovery|ry-workbench-recovery)/i.test(key)) storage.removeItem(key)
  }
  const request = indexedDB.deleteDatabase('ruiyan-admin-drafts')
  request.onblocked = () => console.warn('旧草稿数据库被其他页面占用，请关闭旧后台页面后刷新。')
  request.onerror = () => console.warn('当前浏览器旧草稿数据库未能清除。')
}
