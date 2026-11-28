import { chapterOrder } from '../chapter-tree.ts'
import { createHash } from 'node:crypto'
import { assertUniqueRoutes, publicObjectUrl, localDownloadPath, docsMount } from '../../core/content/collab-paths.mjs'
import { dirname, join } from 'node:path'
import { mkdir, open, writeFile } from 'node:fs/promises'
import type { JSONContent } from '@tiptap/core'
import type { PoolConnection, RowDataPacket } from 'mysql2/promise'
import { exportSavedChapterMarkdown } from '../export-markdown.ts'
import { exportResource, isResource, resourceKind } from '../chapter-render.ts'
import { hash, type Manifest } from './snapshot.ts'
import { formalMount, publicChapterRoute, publicDownloadHref, legacyFileParts } from './routes.mjs'
import { productEntries } from './product-entries.ts'
import { prepareFrozenDownloads } from '../../site/build/frozen-downloads.mjs'

const uuid = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/
export async function prepare(db: PoolConnection, dir: string, m: Manifest) {
  const mount = m.format === 2 ? m.publicMount ?? docsMount : undefined
  if (mount && mount !== docsMount && mount !== formalMount) throw Error('无效的冻结站点挂载路径')
  if (m.format === 2) assertUniqueRoutes(m.chapters.map(c => c.route))
  const routes = new Map(m.chapters.map(c => [c.chapter_id, publicChapterRoute(c.route, mount)]))
  const assets = new Map(m.resources.map(r => [r.resource_id, r]))
  const index = m.manuals.map((manual) => {
    if (!uuid.test(manual.manual_id) || !manual.title.trim())
      throw Error('手册标识或标题无效')
    const ordered = chapterOrder(m.chapters, manual.manual_id).map(({ node, depth }) => {
      if (!uuid.test(node.chapter_id) || !node.title.trim()) throw Error('章节标识或标题无效')
      return { id: node.chapter_id, title: node.title, depth, route: routes.get(node.chapter_id) }
    })
    if (ordered.length !== m.chapters.filter(chapter => chapter.manual_id === manual.manual_id).length)
      throw Error('章节树存在环或无效父节点')
    return { ...manual, chapters: ordered }
  })
  if (index.reduce((n, m) => n + m.chapters.length, 0) !== m.chapters.length)
    throw Error('章节缺少手册')
  await writeFile(join(dir, 'index.json'), JSON.stringify(index))
  await prepareFrozenDownloads(m, dir)
  const products = productEntries(m, index)
  await writeFile(join(dir, 'products.json'), JSON.stringify(products))
  const aliases = (m.legacyRoutes ?? []).map(({path, chapter_id}) => {
    legacyFileParts(path)
    const route = routes.get(chapter_id)
    if (!route) throw Error(`旧地址没有冻结章节：${path}`)
    return { path, route }
  })
  if (new Set(aliases.map(a => a.path)).size !== aliases.length) throw Error('重复的旧章节地址')
  if (mount) await writeFile(join(dir,'mount.json'),JSON.stringify({origin:m.publicOrigin, base:mount}))
  await writeFile(join(dir, 'legacy-routes.json'), JSON.stringify(aliases))
  const pages = []
  const localFiles = new Set<string>()
  for (const c of m.chapters) {
    const [[row]] = await db.execute<RowDataPacket[]>(
      'SELECT body FROM collab_publish_bodies WHERE digest=?',
      [c.digest],
    )
    if (!row || hash(row.body) !== c.digest)
      throw Error(`冻结正文摘要不符：${c.chapter_id}`)
    const refs: { tag: string; url: string }[] = []
    const tables: [string, number, number][][][] = []
    function resolve(node: JSONContent): JSONContent {
      if (node.type === 'table') tables.push((node.content ?? []).map(row =>
        (row.content ?? []).map(cell => [cell.type === 'tableHeader' ? 'th' : 'td',
          cell.attrs?.rowspan ?? 1, cell.attrs?.colspan ?? 1])))
      if (!isResource(node)) {
        const marks = node.marks?.flatMap(mark => {
          if (mark.type !== 'link') return [mark]
          const sourceHref = mark.attrs?.href
          if (localDownloadPath(sourceHref)) localFiles.add(sourceHref)
          const target = mark.attrs?.chapterTarget
          if (!target) return [{ ...mark, attrs: { ...mark.attrs, href: publicDownloadHref(sourceHref, mount) } }]
          const route = routes.get(target.slice(0,36))
          return route ? [{...mark,attrs:{...mark.attrs,href:route+target.slice(36)}}] : []
        })
        return {...node,...(marks ? {marks} : {}),...(node.content ? {content:node.content.map(resolve)} : {})}
      }
      const r = assets.get(node.attrs?.resourceId),
        kind = resourceKind(node)
      if (
        !r ||
        !uuid.test(r.resource_id) ||
        (r.owner_manual_id && r.owner_manual_id!==c.manual_id) ||
        !['attachment', 'media'].includes(kind)
      )
        throw Error(
          `章节 ${c.chapter_id} 的资源映射无效：${node.attrs?.resourceId}`,
        )
      const url = publicObjectUrl(m.assetBase,r.object_key) + (kind==='attachment' && !r.object_key.startsWith('collab/') ? `?attname=${encodeURIComponent(r.filename)}` : '')
      refs.push({ tag: kind === 'media' ? 'img' : 'a', url })
      return exportResource(node, url, r.filename)
    }
    await writeFile(
      join(dir, `${c.chapter_id}.md`),
      exportSavedChapterMarkdown(row.body, resolve),
    )
    pages.push({ id: c.chapter_id, route: routes.get(c.chapter_id), refs, tables })
  }
  for (const href of localFiles) {
    const {digest,filename} = localDownloadPath(href)
    const file = join(dir,'public','downloads',digest,filename)
    await mkdir(dirname(file),{recursive:true})
    const out=await open(file,'wx'), sha=createHash('sha256')
    try {
      const [[{parts}]]=await db.execute<RowDataPacket[]>('SELECT COUNT(*) parts FROM collab_publish_local_chunks WHERE digest=?',[digest])
      for (let part=0;part<parts;part++) {
        const [[row]]=await db.execute<RowDataPacket[]>('SELECT body FROM collab_publish_local_chunks WHERE digest=? AND part=?',[digest,part])
        if (!row) throw Error(`冻结附件分块缺失：${href}`)
        sha.update(row.body)
        await out.writeFile(row.body)
      }
      if (!parts || sha.digest('hex')!==digest) throw Error(`冻结附件摘要不符：${href}`)
    } finally { await out.close() }
  }
  await writeFile(join(dir, 'contracts.json'), JSON.stringify(pages))
}
