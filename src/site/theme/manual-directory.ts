import { onPageLoad } from './page-lifecycle'

type DirectoryState = Record<string, boolean>
const memory = new Map<string, DirectoryState>()
const directory = (root: Document) => root.querySelector<HTMLElement>('.manual-sidebar')
const groups = (nav: HTMLElement) => [...nav.querySelectorAll<HTMLDetailsElement>('details.manual-group')]
const groupKey = (group: HTMLDetailsElement) => group.querySelector('summary a')?.getAttribute('href')?.split('#')[0]
const storageKey = (nav: HTMLElement) => {
  const href = nav.querySelector('.manual-sidebar__title')?.getAttribute('href')
  return href ? `ry-manual-directory:v2:${href}` : null
}
function read(key: string): DirectoryState {
  try {
    const stored = JSON.parse(localStorage.getItem(key) ?? 'null')
    if (stored && typeof stored === 'object' && !Array.isArray(stored)) {
      return Object.fromEntries(Object.entries(stored).filter(([href, open]) => /^\/(?:en\/)?products\//.test(href) && typeof open === 'boolean')) as DirectoryState
    }
  } catch { /* Storage may be disabled; keep state in memory for client navigation. */ }
  return memory.get(key) ?? {}
}
function restore(root: Document) {
  const nav = directory(root)
  if (!nav) return
  const key = storageKey(nav)
  if (!key) return
  const saved = read(key)
  for (const group of groups(nav)) {
    const href = groupKey(group)
    // No saved choice means first visit: retain the server's default-collapsed state.
    if (href && typeof saved[href] === 'boolean') group.open = saved[href]
  }
}
function save(root: Document) {
  const nav = directory(root)
  if (!nav) return
  const key = storageKey(nav)
  if (!key) return
  const state = { ...read(key), ...Object.fromEntries(groups(nav).flatMap(group => {
    const href = groupKey(group)
    return href ? [[href, group.open]] : []
  })) }
  memory.set(key, state)
  try { localStorage.setItem(key, JSON.stringify(state)) } catch { /* In-memory fallback above. */ }
}

document.addEventListener('astro:before-swap', event => {
  save(document)
  restore(event.newDocument)
})
window.addEventListener('pagehide', () => save(document))
window.addEventListener('pageshow', () => restore(document))
onPageLoad(() => {
  restore(document)
  const nav = directory(document)
  if (!nav) return
  const controller = new AbortController()
  // Save synchronously before a link starts navigation, even if toggle is queued.
  nav.addEventListener('click', event => {
    if (event.target instanceof Element && event.target.closest('a')) save(document)
  }, { capture: true, signal: controller.signal })
  nav.addEventListener('toggle', event => {
    if (event.target instanceof HTMLDetailsElement && event.target.matches('.manual-group')) save(document)
  }, { capture:true, signal:controller.signal })
  return () => controller.abort()
})
