import { adminText as uiText } from './locale'
import { writeHeaders } from './collaboration'
export type Bootstrap = {
  buildStatus?: string
  revision: string
  previewOrigin: string
  themeCss?: string
  pages: { id: string; kind: string; path: string; title: string; previewPath: string; manualId?: string; chapterId?: string; categoryId?: string; targetPageId?: string }[]
  manuals: { id: string; kind: string; title: string; productId: string | null; sourceDirectory?: string; locale?: string; translationOf?: string; chapters: ChapterNode[] }[]
  categories: Record<string, any>[]
  products: Record<string, any>[]
  counts: { pages: number; manuals: number; chapters: number; assets: number }
}
export type ChapterNode = { id: string; title: string; path: string; order: number; hidden: boolean; navigationTitle?: string; navigationGroup?: string; composed?: boolean; children: ChapterNode[] }
type ChapterTarget = { manualId: string; chapterId: string }
type ChapterMetadata = Pick<ChapterEdit, 'title' | 'hidden' | 'navigationTitle' | 'navigationGroup' | 'navigationLabels'>
export type Operation =
  | ({ type: 'chapter.update'; markdown: string } & ChapterTarget)
  | ({ type: 'chapter.meta' } & ChapterTarget & Partial<ChapterMetadata>)
  | ({ type: 'chapter.create'; title: string; parentId?: string | null; markdown?: string } & ChapterTarget)
  | ({ type: 'chapter.duplicate'; newChapterId: string; title?: string } & ChapterTarget)
  | ({ type: 'chapter.move'; parentId?: string | null; index?: number } & ChapterTarget)
  | ({ type: 'chapter.delete' } & ChapterTarget)
  | ({ type: 'chapter.restore' } & ChapterTarget)
  | { type: 'asset.register'; asset: Record<string, unknown> }
  | { type: 'page.blocks'; pageId: string; blocks: Record<string, unknown>[] }
  | { type: 'site.update'; patch: Record<string, unknown> }
  | { type: 'category.update'; categoryId: string; patch: { name?: string; description?: string; order?: number; status?: 'visible' | 'hidden' | 'archived' } }
  | { type: 'product.update'; productId: string; patch: Partial<Omit<ProductEdit, 'id'>> }
  | { type: 'manual.create'; manualId: string; title: string; locale?: 'zh-CN' | 'en' }
  | { type: 'manual.translate'; manualId: string; sourceManualId: string }
  | { type: 'product.create'; slug: string; title: string; categoryId: string; copyFrom?: string; image?: string; description?: string; tags?: string[] }
export type Selection =
  | { kind: 'page'; pageId: string }
  | { kind: 'chapter'; pageId: string; manualId: string; chapterId: string }
  | { kind: 'product'; productId: string; pageId?: string }
  | { kind: 'block'; pageId: string; blockId: string }
  | { kind: 'category'; categoryId: string; pageId: string }
export type ChapterEdit = { manualId: string; chapterId: string; title: string; hidden: boolean; navigationTitle: string; navigationGroup: string; navigationLabels: Record<string, string>; markdown: string; composed: boolean; fragments: { kind: string; file?: string; markdown?: string | null }[] }
export type ProductEdit = { id: string; title: string; cardTitle?: string; cardAction?: string; description: string; status: string; image?: string; categoryId?: string; tags?: string[]; order?: number }
export type PageEdit = { pageId: string; kind: string; title: string; blocks: Record<string, any>[] }
export type RenderResult = { revision: string; origin: string; css: string; documentHtml?: string; assetIssues?: { relativePath: string; target: string; source: string }[]; page: { kind: string; hasToc?: boolean; pageId?: string; path: string; title: string; headings?: { depth: number; slug: string; text: string; navigationText?: string }[]; pageClass?: string; manualId?: string | null; chapterId?: string | null; categoryId?: string | null }; html: string }

export class ApiError extends Error {
  status: number
  code: string
  constructor(message: string, status: number, code: string) { super(message); this.status = status; this.code = code }
}

async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  const method = (init.method ?? 'GET').toUpperCase()
  const headers = { ...(init.headers as Record<string, string> ?? {}) }
  if (!['GET', 'HEAD'].includes(method)) Object.assign(headers, await editorWriteHeaders(headers, path.startsWith('/save')))
  else if (path === '/lease') Object.assign(headers, editorSessionHeaders())
  const response = await fetch(`/api/editor${path}`, { credentials: 'same-origin', cache: 'no-store', ...init, headers })
  const data = await response.json().catch(() => ({}))
  if (!response.ok) throw new ApiError(data.error ?? uiText('请求失败', 'Request failed'), response.status, data.code ?? 'ERROR')
  return data as T
}
// A fresh page instance gets a fresh editor session; duplicated tabs must not
// inherit a sessionStorage token and become a second writer of the same chapter.
const tokens = new Map<string, string>()
let editorSession = ''
let activeTarget = ''
export function setEditorTarget(target: string) { activeTarget = target }
function editorCredentials(target = activeTarget) {
  if (!editorSession) editorSession = globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`
  return { session: editorSession, token: tokens.get(target) ?? '' }
}
function editorSessionHeaders() { return { 'x-editor-session': editorCredentials().session } }
async function editorWriteHeaders(extra: Record<string, string> = {}, withLease = false, target = activeTarget) {
  const credentials = editorCredentials(target)
  const headers: Record<string, string> = { ...await writeHeaders(extra) }
  if (withLease) Object.assign(headers, { 'x-editor-target': target, 'x-editor-session': credentials.session, 'x-editor-lease': credentials.token })
  return headers
}
export const acquireEditorLease = (target = activeTarget) => changeEditorLease('acquire', target)
export const renewEditorLease = (target = activeTarget) => changeEditorLease('renew', target)
export async function releaseEditorLease(target = activeTarget, _options?: { keepalive?: boolean }) {
  const token = tokens.get(target)
  if (!token) return
  try { await changeEditorLease('release', target) } finally { if (tokens.get(target) === token) tokens.delete(target) }
}
export async function editorLeaseStatus(target = activeTarget) {
  return api<{ locked: boolean; expires: number | null }>(`/lease?target=${encodeURIComponent(target)}`, { headers: editorSessionHeaders() })
}
async function changeEditorLease(action: 'acquire' | 'renew' | 'release', target: string) {
  const credentials = editorCredentials(target)
  const headers = await editorWriteHeaders({ 'content-type': 'application/json' })
  const response = await fetch('/api/editor/lease', { method: 'POST', credentials: 'same-origin', cache: 'no-store', keepalive: action === 'release', headers, body: JSON.stringify({ target, action, session: credentials.session, token: credentials.token }) })
  const data = await response.json().catch(() => ({}))
  if (!response.ok) throw new ApiError(data.error ?? uiText("无法取得编辑占用。", "Could not acquire the editing lease."), response.status, data.code ?? 'LEASE_FAILED')
  // 续租响应不能复活已释放的令牌，迟到的释放也不能清除新一轮占用。
  if (action === 'acquire' && typeof data.token === 'string') tokens.set(target, data.token)
  if (action === 'release' && tokens.get(target) === credentials.token) tokens.delete(target)
  return data as { target: string; locked: boolean; expires: number | null; token?: string }
}

export const loadBootstrap = () => api<Bootstrap>('/bootstrap')
export const loadResource = <T = any>(id: string) => api<T>(`/resources/${id}`)
export const loadAssets = () => api<{ assets: Record<string, any>[] }>('/resources/assets').then(data => data.assets)
export const renderPage = (body: { pageId?: string; path?: string }) => api<RenderResult>(`/render?${new URLSearchParams(Object.entries(body).filter((entry): entry is [string, string] => typeof entry[1] === 'string'))}`)
export type SaveResult = { filesSaved: boolean; files: number; build: 'ready' | 'failed'; message?: string }
export const saveFormal = (scope: string, baseRevision: string, operations: Operation[]) => api<SaveResult>(`/save?scope=${encodeURIComponent(scope)}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ baseRevision, operations }) })
export const rebuildFormal = () => api<{ build: 'ready' | 'failed'; message?: string }>('/rebuild', { method: 'POST' })
export async function uploadManualAsset(manualId: string, file: File, kind: 'image' | 'attachment') {
  const form = new FormData()
  form.set('file', file)
  const response = await fetch(`/api/editor/upload-manual?${new URLSearchParams({ manualId, kind })}`, { method: 'POST', body: form, headers: await editorWriteHeaders({}, true), credentials: 'same-origin', cache: 'no-store' })
  const data = await response.json()
  if (!response.ok) throw new ApiError(data.error, response.status, data.code)
  return data as { source: string; chapterPath?: string; name: string; asset: Record<string, any> }
}

export const selectionKey = (selection: Selection | null) => JSON.stringify(selection)
