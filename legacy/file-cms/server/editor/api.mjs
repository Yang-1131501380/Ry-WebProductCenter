import { assetPublication, assetPublications } from '../../../shared/content/asset-publication.mjs'
// 编辑器接口：正式内容读取、章节占用、手动保存与构建重试。
// 认证、CSRF 与权限由 middleware 与 collaboration 层统一执行，这里不绕过。
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { createHash } from 'node:crypto'
import { principal, permission } from '../collaboration/auth.mjs'
import { errorResponse, fail, atomic } from '../collaboration/state.mjs'
import { readText, readForm } from '../collaboration/http.mjs'
import { assertRequestLease, targetLease } from './leases.mjs'
import { safePath } from '../../../shared/filesystem/resource-files.mjs'
import { workspaceRoot } from '../manuals.mjs'
import { loadEditorModel } from './model-source.mjs'
import { renderEditorPage } from './render.mjs'
import { saveManualAsset, saveSiteAsset } from './uploads.mjs'
import { themeSettingsCss } from '../../../shared/theme/settings.mjs'
import { docsOrigin } from '../../../shared/filesystem/paths.mjs'

import { getResourceDelivery } from '../../../site/build/resource-delivery.mjs'
import { resourceUnavailable, resourcePlaceholder } from '../../../shared/content/resource-state.mjs'
import { formalRevision, saveFormal } from './formal-save.mjs'
import { findUpload, stageUpload } from './pending-uploads.mjs'
import { siteOutputStatus, updateSiteOutput } from '../../../site/build/site-output.mjs'

const MAX_BODY = 2 * 1024 * 1024
const CONTENT_TYPES = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp', avif: 'image/avif', svg: 'image/svg+xml', mp4: 'video/mp4', webm: 'video/webm', mov: 'video/quicktime', pdf: 'application/pdf' }

export async function editorRequest(request, route) {
  try {
    const user = principal()
    if (!user) fail('UNAUTHENTICATED', '请先登录。', 401)
    const url = new URL(request.url)
    const [action, ...rest] = String(route ?? '').split('/')
    const id = rest.join('/')
    if (!action) fail('NOT_FOUND', '接口不存在。', 404)
    if (action === 'bootstrap') {
      permission(user, 'read')
      if (request.method !== 'GET') fail('METHOD', '不支持此操作。', 405)
      return Response.json(await bootstrap(user, url), { headers: noStore() })
    }
    if (action === 'resources') {
      permission(user, 'read')
      if (request.method !== 'GET') fail('METHOD', '不支持此操作。', 405)
      return Response.json(await resource(id), { headers: noStore() })
    }
    if (action === 'render') {
      permission(user, 'read')
      if (request.method !== 'GET') fail('METHOD', '不支持此操作。', 405)
      const pageId = url.searchParams.get('pageId') ?? undefined
      const pagePath = url.searchParams.get('path') ?? undefined
      if (!pageId && !pagePath) fail('INVALID_REQUEST', '需要页面 ID 或路径。')
      const result = await renderEditorPage({ root: workspaceRoot(), user, pageId, path: pagePath })
      return Response.json(result, { headers: noStore() })
    }
    if (action === 'save') {
      permission(user, 'write')
      if (request.method !== 'POST') fail('METHOD', '不支持此操作。', 405)
      const authority = assertRequestLease(user, request)
      const input = await readJsonBody(request, MAX_BODY)
      const result = await saveFormal({ root: workspaceRoot(), user, scope: url.searchParams.get('scope') ?? '', input, authority })
      return Response.json(result, { headers: noStore() })
    }
    if (action === 'rebuild') {
      permission(user, 'write')
      if (request.method !== 'POST') fail('METHOD', '不支持此操作。', 405)
      const root = workspaceRoot()
      try {
        await updateSiteOutput(root)
        return Response.json({ build: 'ready' }, { headers: noStore() })
      } catch (error) {
        console.error(error)
        return Response.json({ build: 'failed', message: '正式构建未完成，请查看服务日志。' }, { headers: noStore() })
      }
    }
    if (action === 'lease') {
      if (request.method === 'GET') return Response.json(targetLease(user, url.searchParams.get('target'), 'status', leaseSession(request), null), { headers: noStore() })
      if (request.method !== 'POST') fail('METHOD', '不支持此操作。', 405)
      const body = await readJsonBody(request, 4096)
      const loaded = await editorModel(workspaceRoot())
      const model = loaded.model
      if (body.target?.startsWith('chapter:')) {
        const [manualId, chapterId] = body.target.slice(8).split('/')
        if (!flatten(model.manuals[manualId]?.chapters).some(chapter => chapter.id === chapterId)) fail('NOT_FOUND', '章节不存在。', 404)
      } else if (body.target?.startsWith('manual:') && !model.manuals[body.target.slice(7)]) fail('NOT_FOUND', '手册不存在。', 404)
      const result = targetLease(user, body.target, body.action, body.session, body.token)
      return Response.json(result, { headers: noStore() })
    }
    if (action === 'upload-manual' || action === 'upload') {
      permission(user, 'write')
      if (request.method !== 'POST') fail('METHOD', '不支持此操作。', 405)
      const root = workspaceRoot()
      const manualUpload = action === 'upload-manual'
      const authority = assertRequestLease(user, request, manualUpload ? undefined : 'site')
      const manualId = url.searchParams.get('manualId') ?? ''
      const kind = url.searchParams.get('kind')
      let manual
      if (manualUpload) {
        if (authority.target !== `manual:${manualId}` && !authority.target.startsWith(`chapter:${manualId}/`)) fail('LEASE_TARGET', '上传范围与手册不一致。', 409)
        manual = (await editorModel(root)).model.manuals[manualId]
        if (!manual) fail('NOT_FOUND', '手册不存在。', 404)
        if (!['image', 'attachment'].includes(kind)) fail('INVALID_UPLOAD', '请选择上传类型。')
      }
      const file = (await readForm(request)).get('file')
      const { bytes, ...result } = manualUpload ? await saveManualAsset({ root, manual, file, kind }) : await saveSiteAsset(root, file)
      atomic(() => {
        assertRequestLease(user, request)
        stageUpload(user, authority, root, result.asset, bytes)
      })
      return Response.json(result, { headers: noStore() })
    }
    if (action === 'assets') {
      permission(user, 'read')
      if (request.method !== 'GET') fail('METHOD', '不支持此操作。', 405)
      return await assetFile(user, id)
    }
    if (action === 'fonts') {
      permission(user, 'read')
      if (request.method !== 'GET') fail('METHOD', '不支持此操作。', 405)
      const extension = path.extname(id).slice(1).toLowerCase()
      const type = { css: 'text/css; charset=utf-8', woff2: 'font/woff2', woff: 'font/woff' }[extension] ?? 'application/octet-stream'
      return new Response(readFileSync(safePath(workspaceRoot(), `src/shared/theme/fonts/${id}`)), { headers: { ...noStore(), 'content-type': type } })
    }
    fail('NOT_FOUND', '接口不存在。', 404)
  } catch (error) {
    if (!error?.status) console.error('[editor] 请求失败', error)
    else if (error.status !== 401) console.warn(`[editor] 请求被拒绝 ${error.status} ${error.code ?? ''}：${error.message}`)
    return errorResponse(error)
  }
}

async function bootstrap(user, url) {
  const root = workspaceRoot()
  const loaded = await editorModel(root, url.searchParams.get('refresh') === '1')
  const { model } = loaded
  const pages = model.pages.pages.map(page => ({
    id: page.id, kind: page.kind, path: page.path, title: page.title, previewPath: page.path,
    ...(page.manualId ? { manualId: page.manualId, chapterId: page.chapterId } : {}),
    ...(page.categoryId ? { categoryId: page.categoryId } : {}),
    ...(page.targetPageId ? { targetPageId: page.targetPageId } : {})
  }))
  return {
    revision: loaded.revision,
    previewOrigin: process.env.PUBLIC_DOCS_URL || docsOrigin,
    buildStatus: siteOutputStatus(root),
    themeCss: themeSettingsCss(model.site.theme),
    ...(user.desktop ? { desktop: true } : {}),
    origin: loaded.origin,
    pages,
    manuals: Object.values(model.manuals).map(manual => ({
      id: manual.id, kind: manual.kind, title: manual.title, productId: manual.productId ?? null,
      sourceDirectory: manual.sourceDirectory, locale: manual.locale ?? 'zh-CN', translationOf: manual.translationOf,
      chapters: manual.chapters.map(chapterNode)
    })),
    categories: model.catalog.categories,
    products: model.catalog.products,
    counts: { pages: pages.length, manuals: Object.keys(model.manuals).length, chapters: Object.values(model.manuals).reduce((total, manual) => total + countChapters(manual.chapters), 0), assets: Object.keys(model.assets.assets).length },
  }
}

async function resource(id) {
  const root = workspaceRoot()
  const loaded = await editorModel(root)
  const { model, files } = loaded
  const [kind, ...rest] = id.split(':')
  const key = rest.join(':')
  if (kind === 'site') return { site: model.site.site }
  if (kind === 'page') {
    const page = model.pages.pages.find(item => item.id === key)
    if (!page) fail('NOT_FOUND', '页面不存在。', 404)
    return { page, baseRevision: loaded.revision }
  }
  if (kind === 'manual') {
    const manual = model.manuals[key]
    if (!manual) fail('NOT_FOUND', '手册不存在。', 404)
    return { manual, baseRevision: formalRevision(root, loaded, `manual:${manual.id}`) }
  }
  if (kind === 'chapter') {
    const [manualId, chapterId] = key.split('/')
    const manual = model.manuals[manualId]
    if (!manual) fail('NOT_FOUND', '手册不存在。', 404)
    const chapter = flatten(manual.chapters).find(item => item.id === chapterId)
    if (!chapter) fail('NOT_FOUND', '章节不存在。', 404)
    return { manualId, chapter, ...chapterSource(root, files, chapter), baseRevision: formalRevision(root, loaded, id), manualRevision: formalRevision(root, loaded, `manual:${manualId}`) }
  }
  if (kind === 'product') {
    const product = model.catalog.products.find(item => item.id === key)
    if (!product) fail('NOT_FOUND', '产品不存在。', 404)
    return { product }
  }
  if (kind === 'category') {
    const category = model.catalog.categories.find(item => item.id === key)
    if (!category) fail('NOT_FOUND', '分类不存在。', 404)
    return { category }
  }
  if (kind === 'asset') {
    const asset = model.assets.assets[key]
    if (!asset) fail('NOT_FOUND', '资源不存在。', 404)
    return { asset }
  }
  if (kind === 'assets') {
    const deliveries = Object.fromEntries(Object.values(model.assets.assets).map(asset => [asset.source, getResourceDelivery(asset.source, { root })]))
    const publications = assetPublications(Object.values(model.assets.assets).map(asset => ({ ...asset, originalName: deliveries[asset.source].originalName, publicationLocale: deliveries[asset.source].publicationLocale })), model.manuals)
    return { assets: Object.values(model.assets.assets).map(asset => {
      const publication = publications.get(asset.source)
      const status = deliveries[asset.source]
      const displayUrl = asset.kind !== 'image' ? null : resourceUnavailable(status) ? resourcePlaceholder(status, asset.locale) : status.delivery === 'local' ? `/api/editor/assets/asset:${asset.id}` : status.url
      return { resourceDelivery: status, displayUrl, id: asset.id, kind: asset.kind, filename: asset.filename, source: asset.source ?? null, url: asset.kind === 'site-image' ? null : publication.url, preview: asset.kind === 'site-image' ? null : publication.preview ?? null, size: asset.size ?? null }
    }) }
  }
  fail('NOT_FOUND', '资源类型不存在。', 404)
}

function leaseSession(request) { return request.headers.get('x-editor-session') ?? '' }

async function readJsonBody(request, limit) {
  const text = await readText(request, limit)
  try { return JSON.parse(text) } catch { fail('INVALID_REQUEST', '请求不是合法 JSON。') }
}

function chapterSource(root, files, chapter) {
  const read = relative => {
    if (files?.has(`content/${relative}`)) return files.get(`content/${relative}`)
    return readFileSync(safePath(root, `content/${relative}`), 'utf8')
  }
  if (chapter.source) {
    const markdown = read(chapter.source)
    return { markdown, version: hash(markdown) }
  }
  const parts = (chapter.fragments ?? []).map(fragment => {
    if (fragment.kind === 'markdown') {
      const markdown = read(fragment.file)
      return { ...fragment, markdown, version: hash(markdown) }
    }
    return { ...fragment, markdown: null }
  })
  return { fragments: parts, markdown: null }
}

function hash(content) {
  return createHash('sha256').update(content).digest('hex')
}

async function assetFile(user, id) {
  if (!id.startsWith('asset:')) fail('NOT_FOUND', '资源不存在。', 404)
  const root = workspaceRoot()
  const loaded = await editorModel(root)
  const assetId = id.slice('asset:'.length)
  const pending = findUpload(user, root, assetId)
  const asset = loaded.model.assets.assets[assetId] ?? pending?.asset
  if (!asset) fail('NOT_FOUND', '资源不存在。', 404)
  const extension = path.extname(asset.source).slice(1).toLowerCase()
  const type = CONTENT_TYPES[extension] ?? 'application/octet-stream'
  const source = safePath(root, asset.source, { optional: true })
  let bytes
  try { bytes = pending?.bytes ?? readFileSync(source) } catch (error) {
    if (error.code === 'ENOENT') fail('NOT_FOUND', '资源文件不存在。', 404)
    throw error
  }
  return new Response(bytes, { headers: { ...noStore(), 'content-type': type } })
}

async function editorModel(root, refresh = false) {
  try {
    return await loadEditorModel({ root, refresh })
  } catch (error) {
    console.error('[editor] 模型载入失败', error)
    fail('MODEL_UNAVAILABLE', '无法载入编辑模型，请检查内容模型或迁移状态。', 503)
  }
}

const noStore = () => ({ 'cache-control': 'no-store' })
const flatten = (items, result = []) => {
  for (const item of items ?? []) { result.push(item); if (item.children?.length) flatten(item.children, result) }
  return result
}
const countChapters = items => (items ?? []).reduce((total, item) => total + 1 + countChapters(item.children), 0)
const chapterNode = chapter => ({ id: chapter.id, title: chapter.title, path: chapter.path, order: chapter.order, hidden: chapter.hidden, navigationTitle: chapter.navigationTitle ?? '', navigationGroup: chapter.navigationGroup ?? '', ...(chapter.fragments ? { composed: true } : {}), children: (chapter.children ?? []).map(chapterNode) })
