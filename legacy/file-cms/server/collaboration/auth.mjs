import { AsyncLocalStorage } from 'node:async_hooks'
import { fail } from './state.mjs'

export const principals = new AsyncLocalStorage()
export const principal = () => principals.getStore()
export function permission(user, level='read') {
  if (!user) fail('UNAUTHENTICATED','请先登录。',401)
  if (!user.permissions?.[level]) fail('FORBIDDEN','没有此操作的后台权限。',403)
  return user
}
export const cookieValue=(request,name)=>request.headers.get('cookie')?.split(';').map(x=>x.trim()).find(x=>x.startsWith(name+'='))?.slice(name.length+1)
