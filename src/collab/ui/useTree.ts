import { useCallback, useEffect, useRef, useState } from 'react'
import type { Item, Manual } from './Tree'

export type CollabUser = { openId: string; name: string; avatarUrl: string }
type Auth =
  | { state: 'checking' | 'signed-out' | 'unavailable' }
  | { state: 'verified'; user: CollabUser }

export function useTree() {
  const [auth, setAuth] = useState<Auth>({ state: 'checking' })
  const [items, setItems] = useState<Item[]>([])
  const [manuals, setManuals] = useState<Manual[]>([])
  const [error, setError] = useState('')
  const request = useRef<AbortController | null>(null)
  const identity = useRef<CollabUser | null>(null)

  const invalidate = useCallback((state: 'signed-out' | 'unavailable') => {
    request.current?.abort()
    request.current = null
    identity.current = null
    setAuth({ state })
    setError('')
  }, [])

  const refresh = useCallback(async (verify = false) => {
    if (!navigator.onLine) return invalidate('unavailable')
    request.current?.abort()
    const controller = new AbortController()
    request.current = controller
    const { signal } = controller
    const options = { cache: 'no-store' as const, signal }
    try {
      let user = identity.current
      if (verify || !user) {
        const me = await fetch('/api/auth/me', options)
        if (signal.aborted) return
        if (me.status === 401) return invalidate('signed-out')
        if (!me.ok) throw Error('暂时无法验证登录状态。')
        user = (await me.json()) as CollabUser
        if (signal.aborted) return
      }
      const response = await fetch('/api/chapters', options)
      if (signal.aborted) return
      if (response.status === 401) return invalidate('signed-out')
      if (!response.ok) throw Error('章节目录暂不可用，正在重试。')
      const data = (await response.json()) as { chapters: Item[]; manuals: Manual[] }
      if (signal.aborted) return
      identity.current = user
      setItems(data.chapters)
      setManuals(data.manuals)
      setAuth({ state: 'verified', user })
      setError('')
    } catch (e) {
      if (signal.aborted) return
      invalidate('unavailable')
      setError(e instanceof TypeError ? '无法连接工作台，正在重试。' : (e as Error).message)
    } finally {
      if (request.current === controller) request.current = null
    }
  }, [invalidate])

  useEffect(() => {
    const offline = () => invalidate('unavailable')
    const online = () => void refresh(true)
    void refresh()
    const timer = window.setInterval(() => {
      if (!request.current && navigator.onLine) void refresh()
    }, 3000)
    window.addEventListener('offline', offline)
    window.addEventListener('online', online)
    return () => {
      clearInterval(timer)
      window.removeEventListener('offline', offline)
      window.removeEventListener('online', online)
      request.current?.abort()
    }
  }, [invalidate, refresh])

  const refreshTree = useCallback(() => refresh(), [refresh])
  const recheckAuth = useCallback(() => void refresh(true), [refresh])
  const signedOut = useCallback(() => invalidate('signed-out'), [invalidate])
  return { auth, items, manuals, error, refresh: refreshTree, recheckAuth, signedOut }
}
