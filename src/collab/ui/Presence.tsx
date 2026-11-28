import { useEffect, useState } from 'react'
import type { HocuspocusProvider } from '@hocuspocus/provider'
import './presence.css'

const colors = [
  '#315da8',
  '#a43d66',
  '#167462',
  '#7950a3',
  '#a24b20',
  '#476b27',
]
export function identity(name: string) {
  const hash = Array.from(name).reduce(
    (n, c) => (n * 31 + c.codePointAt(0)!) >>> 0,
    0,
  )
  return { name, color: colors[hash % colors.length] }
}

type Peer = { id: number; name: string; color: string; avatar?: string }
export function Presence({ provider, avatar }: { provider: HocuspocusProvider; avatar?: string }) {
  const [peers, setPeers] = useState<Peer[]>([])
  useEffect(() => {
    const awareness = provider.awareness!
    const refresh = () => {
      const next: Peer[] = []
      for (const [id, state] of awareness.getStates()) {
        if (typeof state.user?.name === 'string')
          next.push({ id, ...identity(state.user.name), avatar: typeof state.user.avatar === 'string' && /^https:\/\//i.test(state.user.avatar) ? state.user.avatar : undefined })
      }
      // A moving caret changes awareness, but not the chapter roster.
      setPeers((old) =>
        old.length === next.length &&
        old.every((p, i) => p.id === next[i].id && p.name === next[i].name && p.avatar === next[i].avatar)
          ? old
          : next,
      )
    }
    refresh()
    awareness.on('change', refresh)
    return () => awareness.off('change', refresh)
  }, [provider])
  return (
    <><ul className="chapter-presence" aria-label="本章协作者">
      {peers.slice(0, 3).map(p => {
        const me = p.id === provider.document.clientID
        const label = p.name + (me ? '（我）' : '')
        const photo = me ? avatar : p.avatar
        return <li key={p.id} title={label} aria-label={label}>
          {photo ? <img src={photo} alt="" referrerPolicy="no-referrer" /> : <span aria-hidden="true" style={{ backgroundColor: p.color }}>{Array.from(p.name)[0]}</span>}
        </li>
      })}
      {peers.length > 3 && <li className="peer-more" title={peers.slice(3).map(p => p.name).join('、')}>+{peers.length - 3}</li>}
    </ul>{peers.length > 0 && <span className="peer-count">{peers.length} 人在线</span>}</>
  )
}
