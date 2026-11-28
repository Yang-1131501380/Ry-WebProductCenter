import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { projectRoot, contentRoot } from '../../core/filesystem/paths.mjs'
import { safePath } from '../../core/filesystem/resource-files.mjs'
import { inspectFile } from '../../core/filesystem/resource-digest.mjs'
import { loadModel } from '../../core/model/model-io.mjs'
import { validateModel, ModelValidationError } from '../../core/model/validate.mjs'
import { manualChapterPath } from '../../core/model/schema.mjs'
import { chapterMarkdownPart } from '../../core/model/chapter-markdown.mjs'
import { createHeadingParser } from '../../core/model/markdown.mjs'
import { splitFrontmatter, toEditorDocument } from '../../core/editor/markdown.mjs'
import { assertUniqueRoutes, chapterRoute, chooseObjectKey, manualDirectory, publicObjectUrl, localDownloadRoute } from '../../core/content/collab-paths.mjs'
import { editorSchema } from '../editor-schema.ts'

export const pilot = ['zh-CN:ry-e1', 'en:ry-e1-en', 'zh-CN:hand-software', 'en:hand-software-en']
export const digest = value => createHash('sha256').update(value).digest('hex')
export function identity(...parts: string[]) {
  const h = digest(JSON.stringify(parts))
  return `${h.slice(0,8)}-${h.slice(8,12)}-8${h.slice(13,16)}-8${h.slice(17,20)}-${h.slice(20,32)}`
}
const localeOf = manual => manual.locale ?? 'zh-CN'
export const allManuals = () => Object.entries(loadModel(projectRoot).manuals).map(([id, manual]) => `${localeOf(manual)}:${id}`)
const children = (chapters, parent = null) => [...chapters].sort((a,b) => a.order-b.order).flatMap((chapter, position) => [{ chapter, parent, position }, ...children(chapter.children ?? [], chapter.id)])
const splitLink = value => /^([^?#]*)(\?[^#]*)?(#.*)?$/.exec(value)!.slice(1).map(v => v ?? '')
function decode(value: string) {
  if (/%(?:2f|5c)/i.test(value)) throw Error('不允许编码路径分隔符')
  return decodeURIComponent(value)
}
function localFile(file: string, href: string) {
  const result = href.startsWith('/content/') ? href.slice(9) : path.posix.normalize(path.posix.join(path.posix.dirname(file), href))
  if (result.startsWith('../') || result.includes('\\')) throw Error('相对路径越界')
  return result
}
const unavailable = (locale, detail = false) => locale === 'en' ? (detail ? ' (delivery pending)' : ' (not yet migrated)') : (detail ? '（交付待补）' : '（尚未迁移）')
const textLeaf = text => ({ type: 'text', text })
export async function planImport(selection = pilot, occupied = {}, mirrorBase?: string) {
  const model = loadModel(projectRoot)
  const issues = validateModel(model)
  if (issues.length) throw new ModelValidationError(issues)
  const readJson = rel => JSON.parse(readFileSync(safePath(projectRoot, rel), 'utf8'))
  const policy = readJson('content/publishing/resource-delivery.json')
  const delivery = new Map<string, any>(policy.resources.map(r => [r.source.replace(/^content\//,''), r]))
  const manuals = [...new Set(selection)].map(value => {
    const [locale, sourceId] = value.split(':')
    const m = model.manuals[sourceId]
    if (!m || locale !== localeOf(m)) throw Error(`未登记手册：${value}`)
    // Stored directory is the published route namespace, independent of source storage.
    const directory = manualDirectory(m.sourceDirectory, locale)
      .replace(/^((?:zh-CN|en)\/products\/[^/]+\/(?!common\/)[^/]+)\/documents(?=\/(?:manual|host-software)$)/, '$1')
    const id = identity('manual', locale, sourceId)
    const product = model.catalog.products.find(p => p.id === m.productId)
    const categoryId = product?.categoryId ?? directory.split('/')[2]
    const productLine = model.catalog.categories.find(c => c.id === categoryId)?.name ?? '通用'
    const translationOf = locale === 'en' && m.translationOf ? identity('manual', 'zh-CN', m.translationOf) : null
    return { id, sourceId, locale, directory, productLine, translationOf, title: m.title, chapters: children(m.chapters).map(({chapter:c,parent,position}) => ({
      id: identity('chapter', id,c.id), sourceId:c.id, slug:c.slug ?? c.id, title:c.title, parentId: parent ? identity('chapter',id,parent) : null,
      position, route: chapterRoute(directory,c.slug ?? c.id), old: c.path ?? manualChapterPath(m,c.id), definition:c
    })) }
  })
  assertUniqueRoutes(manuals.flatMap(m => m.chapters.map(c=>c.route)))
  type ChapterTarget = { id: string; route: string }
  const byRoute = new Map<string, ChapterTarget>(manuals.flatMap(m=>m.chapters.flatMap(c=>[[c.old,c],[c.route,c]])))
  const bySource = new Map<string, ChapterTarget>(manuals.flatMap(m=>m.chapters.filter(c=>c.definition.source).map(c=>[c.definition.source,c])))
  const pages = new Map<string, { path: string }>(model.pages.pages.map(page => [page.id, page]))
  const legacy = new Set(model.pages.pages.map(p=>p.path))
  for (const alias of model.pages.pages) {
    if (alias.kind !== 'redirect' || byRoute.has(alias.path)) continue
    let destination = alias
    const seen = new Set<string>()
    while (destination?.kind === 'redirect' && !seen.has(destination.id)) {
      seen.add(destination.id)
      destination = pages.get(destination.targetPageId)
    }
    const target = destination?.kind === 'manual' && byRoute.get(destination.path)
    if (target) byRoute.set(alias.path, target)
  }
  const resources = new Map<string, any>(), usedKeys = new Map(Object.entries(occupied)), fingerprints = new Map<string, any>()
  const inputs = new Map<string,string>()
  const blockers: any[] = []
  const schema = editorSchema(), headingParser = createHeadingParser()
  const read = file => {
    if (!/^(?:zh-CN|en)\/products\/[^/]+\/[^/]+\/documents\/[^/]+\/[^/]+\.md$/.test(file ?? '')) throw Error(`正文源不在展示文档目录：${file}`)
    const raw = readFileSync(safePath(contentRoot,file),'utf8')
    if (!mirrorBase) inputs.set(file,digest(raw))
    return splitFrontmatter(raw).body
  }
  const fromDefinition = (manualId, chapterId) => children(model.manuals[manualId].chapters).find(x=>x.chapter.id===chapterId)?.chapter
  for (const m of manuals) for (const c of m.chapters) {
    const refs: any[] = [], content: any[] = []
    c.references = refs
    const record = (href, file, type) => { const ref = {href,file,type}; refs.push(ref); return ref as any }
    async function resolve(href, file, image) {
      const ref = record(href,file,image?'image':'link')
      try {
        if (!href && !image) return Object.assign(ref,{status:'empty-link'})
        let cloudSource: string | undefined
        if (/^(?:https?:|mailto:)/i.test(href)) {
          const url = new URL(href)
          const deliveryPrefix = ['/ProductsCenter/', '/productCenter/'].find(prefix => url.pathname.startsWith(prefix))
          if (url.origin === policy.origin && deliveryPrefix) {
            cloudSource = decode(url.pathname.slice(deliveryPrefix.length))
          } else if (!['www.ruirobot.cn','ruirobot.cn','ruiyanrobot.cn','www.ruiyanrobot.cn'].includes(url.hostname)) {
            if (image) throw Error('外部图片需归入手册资产')
            return Object.assign(ref,{ status:'external', url:href })
          }
          href = url.pathname + url.search + url.hash
        }
        if (/^[\w+.-]+:|^\/\//.test(href)) throw Error('不支持的链接协议')
        const [pathname,search,anchor] = splitLink(href)
        const decoded = decode(pathname)
        if (!pathname && !image && anchor) return Object.assign(ref,{status:'anchor',url:href})
        const relative = cloudSource ?? (decoded.startsWith('/') && !decoded.startsWith('/content/') ? null : localFile(file,decoded))
        const old = decoded.startsWith('/') ? decoded.replace(/^\/products\/docs(?=\/)/,'') : path.posix.resolve(path.posix.dirname(c.old),decoded)
        const target = byRoute.get(old) ?? (relative ? bySource.get(relative) : null)
        if (!image && target) return Object.assign(ref,{status:'chapter',url:target.route+search+anchor, targetId:target.id, suffix:search+anchor})
        if (!image && (legacy.has(old) || (relative && /\.md$/i.test(relative) && Object.values(model.manuals).some((x:any)=>children(x.chapters).some(i=>i.chapter.source===relative))))) return Object.assign(ref,{status:'outside-pilot',target:old})
        if (!relative) throw Error('找不到站内页面或资源')
        const rule = delivery.get(relative)
        const physicalPath = safePath(contentRoot, relative)
        Object.assign(ref,{ physicalFile:relative, absoluteFile:physicalPath })
        let fp = fingerprints.get(relative)
        if (!fp) { fp = await inspectFile(physicalPath); fingerprints.set(relative,fp) }
        const filename = rule?.originalName ?? path.posix.basename(relative)
        Object.assign(ref,{filename,sha256:fp.sha256,bytes:fp.size})
        if (mirrorBase) {
          const key = `ProductsCenter/${relative}`
          if (!image) return Object.assign(ref, { status: 'existing-attachment', key, url: publicObjectUrl(mirrorBase, key) + search + anchor })
          if (fp.contentType !== 'image/webp') throw Error('正文原图需为 WebP')
          const resourceId = identity('resource', key)
          return Object.assign(ref, { status: 'resource', key, resourceId })
        }
        if (!image) {
          if (rule?.delivery === 'local' && fp.sha256 === rule.sha256) return Object.assign(ref,{status:'local-attachment',url:localDownloadRoute(fp.sha256,filename)})
          if (rule?.delivery !== 'qiniu' || fp.sha256 !== rule.sha256) throw Error('附件无可用的既有交付或源字节与登记不符')
          const url = publicObjectUrl(policy.origin,rule.key)
          return Object.assign(ref,{status:'existing-attachment',key:rule.key,url})
        }
        if (rule?.delivery !== 'qiniu' || fp.contentType !== 'image/webp' || fp.sha256 !== rule.sha256) throw Error('图片与正式七牛清单不一致')
        const key = rule.key
        usedKeys.set(key,fp.sha256)
        const resourceId = identity('resource',key)
        if (!resources.has(key)) resources.set(key,{ id:resourceId, source:relative, key, filename, ...fp, expected:occupied[key] ? 'reuse' : 'check-remote' })
        return Object.assign(ref,{status:'resource',resourceId,key})
      } catch (e) { blockers.push({chapter:c.id, file,href,error:e.message}); return Object.assign(ref,{status:'blocked'}) }
    }
    async function mapNode(node,file) {
      if (node.type==='rawHtml') throw Error('不支持未解析的原始 HTML 块')
      if (node.type==='image') {
        const ref = await resolve(node.attrs.src,file,true)
        if (!ref.resourceId) return textLeaf(node.attrs.alt || '[image]')
        const {src,...attrs} = node.attrs
        node = {type:'inlineResource',attrs:{...attrs,resourceId:ref.resourceId,filename:ref.filename,blockId:identity('occurrence',c.id,String(refs.length))},...(node.marks ? {marks:node.marks} : {})}
      }
      if (node.marks) {
        const marks = []
        for (const mark of node.marks) {
          if (mark.type!=='link') {marks.push(mark);continue}
          const ref = await resolve(mark.attrs.href || (/^https?:\/\/[^\s]+$/i.test(node.text ?? '') ? node.text : ''),file,false)
          if (!mark.attrs.href) ref.href = ''
          if (ref.url) marks.push({...mark,attrs:{...mark.attrs,href:ref.url,...(ref.targetId ? {chapterTarget:ref.targetId+ref.suffix}: {})}})
          else if (ref.status==='outside-pilot' || ref.status==='delivery-pending') { if (node.type==='text') node.text += unavailable(m.locale,ref.status==='delivery-pending') }
        }
        node = {...node,marks}
      }
      if (node.content) {
        const mapped: any[] = []
        for (const child of node.content) mapped.push(await mapNode(child,file))
        node = {...node,content:mapped}
      }
      return node
    }
    for (const fragment of c.definition.fragments ?? [{kind:'markdown',file:c.definition.source}]) {
      let file = fragment.file ?? `${fragment.manualId}/${fragment.chapterId}`
      try {
        const part = chapterMarkdownPart(fragment,fromDefinition,read,headingParser)
        file = part.file
        const doc = await mapNode(toEditorDocument(part.text),file)
        content.push(...(doc.content ?? []))
      } catch (e) { blockers.push({chapter:c.id,file,error:e.message}) }
    }
    c.body = {type:'doc',content:content.length ? content : [{type:'paragraph'}]}
    try {schema.nodeFromJSON(c.body).check()} catch(e) {blockers.push({chapter:c.id,error:e.message})}
    delete c.definition
  }
  // Catalog artwork lives outside content/ and is not necessarily referenced in a
  // chapter. Include it in the same reviewed immutable-object plan for full cutover.
  if (manuals.length === Object.keys(model.manuals).length) {
    for (const product of model.catalog.products) {
      const asset = model.assets.assets[product.image]
      try {
        if (asset?.kind !== 'site-image' || !asset.source.startsWith('src/site/theme/assets/'))
          throw Error('卡片图片没有可迁移的已登记原件')
        const absoluteFile = safePath(projectRoot, asset.source)
        const fp = await inspectFile(absoluteFile)
        if (!fp.contentType.startsWith('image/') || fp.sha256 !== asset.sha256 || fp.size !== asset.size)
          throw Error('卡片图片原件与登记不符')
        const { key } = await chooseObjectKey('zh-CN/products/catalog', 'cards', asset.filename, fp.sha256, key => usedKeys.get(key))
        usedKeys.set(key, fp.sha256)
        if (!resources.has(key)) resources.set(key, { id: identity('resource', key), source: asset.source,
          catalogCard: true, key, filename: asset.filename, ...fp, expected: occupied[key] ? 'reuse' : 'check-remote' })
      } catch (e) { blockers.push({ product: product.slug, file: asset?.source, error: e.message }) }
    }
  }
  const legacyChapterPaths = mirrorBase ? {} : Object.fromEntries(model.pages.pages.flatMap(page => {
    const pathname = page.path
    // Download explanations have their own frozen chapter bindings.
    if (!pathname.endsWith('.html') || /(?:^|\/)downloads\.html$/.test(pathname)) return []
    const source = page.kind === 'generated' && page.sourcePath
    const target = byRoute.get(pathname) ?? (source ? byRoute.get(source) : null) ??
      (page.targetPageId ? byRoute.get(pages.get(page.targetPageId)?.path) : null)
    return target ? [[pathname, target.id]] : []
  }))
  return { format:1, legacyChapterPaths, selection, occupied, assetBase:policy.origin, manuals, resources:[...resources.values()], inputs:Object.fromEntries(inputs), blockers }
}

