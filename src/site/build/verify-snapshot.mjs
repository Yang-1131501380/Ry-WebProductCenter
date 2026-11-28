import { verifyFrozenDownloadOutput } from './frozen-downloads.mjs'
import { docsMount, localDownloadPath } from '../../core/content/collab-paths.mjs'
import { load } from 'cheerio'
import { createHash } from 'node:crypto'
import { createReadStream } from 'node:fs'
import { readFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { assertSnapshotRoutes, formalMount, legacyFileParts, snapshotRouteSegments } from '../../core/content/snapshot-routes.mjs'
import { catalogAliases } from '../snapshot/catalog-aliases.mjs'
import { allProductEntries } from '../snapshot/product-data.mjs'

async function optionalJson(file, fallback) {
  try { return JSON.parse(await readFile(file, 'utf8')) }
  catch (error) { if (error.code === 'ENOENT') return fallback; throw error }
}

function assertProducts($, entries, cards = false) {
  const actual = (selector, card) => $(selector).toArray().map(el => {
    const a = $(el)
    return [a.attr('data-product-id'), a.attr('lang'), a.attr('href'), ...(card
      ? [a.find('strong').text(), a.find('p').text(), a.find('img').attr('src')] : [a.text()])]
  })
  const expected = (entry, card) => [entry.id, entry.language, entry.href, entry.name, ...(card ? [entry.description, entry.image] : [])]
  if (JSON.stringify(actual('[data-product-nav] a')) !== JSON.stringify(entries.map(e => expected(e, false))) ||
    (cards && JSON.stringify(actual('[data-product-cards] a', true)) !== JSON.stringify(entries.map(e => expected(e, true)))))
    throw Error('冻结型号的导航或卡片产物与齐备入口不符')
}

export async function verifySnapshot(out, pages) {
  const input = join(dirname(out), 'input')
  await verifyFrozenDownloadOutput(input, out)
  const mount = await optionalJson(join(input, 'mount.json'), null)
  const base = mount?.base ?? docsMount
  const entries = await allProductEntries(input)
  const catalog = load(await readFile(join(out, 'index.html'), 'utf8'))
  const links = catalog('main[data-catalog] nav a')
    .map((_, el) => catalog(el).attr('href'))
    .get()
  if (!catalog('main[data-catalog]').length || links.length !== pages.length)
    throw Error('手册目录产物不完整')
  assertProducts(catalog, entries, true)
  const mounted = pages.some(page=>page.route) || Boolean(catalog('link[rel=canonical]').length)
  const targets = new Map()
  const downloads = new Map()
  if (mounted) {
    assertSnapshotRoutes(pages.map(p => p.route), base)
    const canonical = catalog('link[rel=canonical]').attr('href')
    if (new URL(canonical).pathname!==base) throw Error('快照首页 canonical 路径不符')
    const xml = load(await readFile(join(out,'sitemap.xml'),'utf8'),{xml:true})
    const actual = xml('loc').toArray().map(el=>xml(el).text()).sort()
    const expected = [base,...pages.map(p=>p.route)].map(route=>new URL(route,canonical).href).sort()
    if (JSON.stringify(actual)!==JSON.stringify(expected)) throw Error('快照 sitemap 与冻结路由不符')
    for (const {route} of pages) {
      const $ = load(await readFile(join(out,...snapshotRouteSegments(route, base),'index.html'),'utf8'))
      targets.set(route,new Set($('article [id]').toArray().map(e=>$(e).attr('id'))))
      if ($('link[rel=canonical]').attr('href')!==new URL(route,canonical).href) throw Error(`章节 canonical 不符：${route}`)
    }
    if (mount?.base === formalMount) for (const {path, source} of catalogAliases) {
      const alias = await readFile(join(out, ...legacyFileParts(path)))
      const page = await readFile(join(out, ...source.split('/'), 'index.html'))
      if (!alias.equals(page) || !load(alias.toString())('main[data-catalog]').length)
        throw Error(`旧目录地址产物不符：${path}`)
      targets.set(base + path, new Set())
    }
    for (const {path, route} of await optionalJson(join(input, 'legacy-routes.json'), [])) {
      const alias = await readFile(join(out, ...legacyFileParts(path)))
      const chapter = await readFile(join(out, ...snapshotRouteSegments(route, base), 'index.html'))
      if (!alias.equals(chapter)) throw Error(`旧章节地址产物不符：${path}`)
      targets.set(base + path, targets.get(route))
    }
    for (const {path, chapterId} of await optionalJson(join(input, 'download-pages.json'), [])) {
      const $ = load(await readFile(join(out, ...legacyFileParts(`${path}.html`, true)), 'utf8'))
      const article = $('article[data-site-content]')
      if ($('main[data-download-chapter]').attr('data-download-chapter') !== chapterId || article.length !== 1)
        throw Error(`下载兼容产物不符：${path}`)
      targets.set(`${base}${path}.html`, new Set(article.find('[id]').toArray().map(e => $(e).attr('id'))))
    }
  }
  for (const { id, route, refs, tables } of pages) {
    const $ = load(await readFile(join(out, ...(route ? snapshotRouteSegments(route, base) : [id]), 'index.html'), 'utf8'))
    const language = $('html').attr('lang')
    assertProducts($, entries.filter(e => e.language === language))
    const article = $(`main[data-chapter="${id}"] article`)
    if (!links.includes(route ?? `./${id}/`) || article.length !== 1)
      throw Error(`章节产物不完整：${id}`)
    if (route) for (const link of article.find('a[href]').toArray()) {
      const href = $(link).attr('href')
      const download = href.startsWith(`${base}downloads/`) ? localDownloadPath(docsMount + href.slice(base.length)) : null
      if (download) { downloads.set(href, download); continue }
      if (!href.startsWith(base) && !href.startsWith('#')) continue
      const url = new URL(href,`https://local.invalid${route}`)
      if (!targets.has(url.pathname) || (url.hash && !targets.get(url.pathname).has(decodeURIComponent(url.hash.slice(1))))) throw Error(`无效快照内链：${route} → ${href}`)
    }
    const shapes = article.find('table').toArray().map(table =>
      $(table).find('tr').toArray().filter(tr => $(tr).closest('table')[0] === table).map(tr =>
        $(tr).children('th,td').toArray().map(cell => [cell.name,
          Number($(cell).attr('rowspan') ?? 1), Number($(cell).attr('colspan') ?? 1)])))
    if (JSON.stringify(shapes) !== JSON.stringify(tables)) throw Error(`章节表格结构不符：${id}`)
    const elements = article.find('a,img').toArray()
    for (const { tag, url } of refs) {
      const index = elements.findIndex(
        (el) =>
          el.name === tag && $(el).attr(tag === 'img' ? 'src' : 'href') === url,
      )
      if (index < 0) throw Error(`章节产物缺少资源：${id} ${url}`)
      elements.splice(index, 1)
    }
    if (article.find('script,iframe,object,embed,form,base,meta,link').length)
      throw Error(`章节包含不支持的活动内容：${id}`)
    for (const el of article.find('*').toArray())
      for (const [name, value] of Object.entries(el.attribs)) {
        if (
          /^on/i.test(name) ||
          (['href', 'src'].includes(name) &&
            !['https:', 'http:', 'mailto:'].includes(
              new URL(value, 'https://local.invalid').protocol,
            ))
        )
          throw Error(`章节包含不支持的属性或地址：${id}`)
      }
  }
  for (const [href, { digest, filename }] of downloads) {
    const sha = createHash('sha256')
    for await (const chunk of createReadStream(join(out, 'downloads', digest, filename))) sha.update(chunk)
    if (sha.digest('hex') !== digest) throw Error(`快照下载产物摘要不符：${href}`)
  }
}
