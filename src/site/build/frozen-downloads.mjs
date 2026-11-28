import { readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { docsBase } from './public-url.mjs'
// Keep frozen download pages independent of the file-backed site model.
const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char])

const uuid = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/
const productId = /^[a-z0-9]+(?:-[a-z0-9]+)*$/
const localePrefix = new Map([['zh-CN', ''], ['en', 'en/']])
const filename = 'download-pages.json'

// Aliases carry only routing metadata; the chapter stays the sole source for both pages.
export async function prepareFrozenDownloads(m, dir) {
  const manuals = JSON.parse(await readFile(join(dir, 'index.json'), 'utf8'))
  const index = new Map(manuals.flatMap(manual => manual.chapters.map(chapter => [chapter.id, { manual, chapter }])))
  const chapters = new Map(m.chapters.map(chapter => [chapter.chapter_id, chapter]))
  const pages = new Map()
  function add(path, language, id) {
    if (!uuid.test(id ?? '')) return
    const entry = index.get(id), frozen = chapters.get(id)
    if (!entry || !frozen || entry.manual.language !== language || frozen.manual_id !== entry.manual.manual_id) {
      if (m.publicMount) throw Error(`旧下载地址没有可发布的同语言章节：${path}.html`)
      return
    }
    if (pages.has(path)) throw Error(`重复的下载兼容路径：${path}.html`)
    pages.set(path, { path, language, chapterId: id, chapterRoute: entry.chapter.route, title: entry.chapter.title })
  }
  for (const product of m.products ?? []) {
    if (!productId.test(product.product_id) || product.product_id.length > 120) continue
    for (const locale of product.locales) {
      const prefix = localePrefix.get(locale.language)
      if (prefix !== undefined)
        add(`${prefix}products/${product.product_id}/downloads`, locale.language, locale.download_chapter_id)
    }
  }
  for (const { language, chapter_id } of m.siteDownloads ?? []) {
    const prefix = localePrefix.get(language)
    if (prefix !== undefined) add(`${prefix}downloads`, language, chapter_id)
  }
  await writeFile(join(dir, filename), JSON.stringify([...pages.values()].sort((a, b) => a.path < b.path ? -1 : a.path > b.path ? 1 : 0)), { flag: 'wx' })
}

export async function frozenDownloadPaths(dir) {
  const source = await readFile(join(dir, filename), 'utf8').catch(error => {
    if (error.code !== 'ENOENT') throw error
    return '[]' // Snapshot inputs from before download aliases were introduced.
  })
  return JSON.parse(source).map(page => ({ params: { download: page.path }, props: { page } }))
}

export async function frozenDownloadDocument(dir, page, css) {
  if (!uuid.test(page.chapterId)) throw Error('下载说明章节标识无效。')
  const [html, reading] = await Promise.all([
    readFile(join(dir, `${page.chapterId}.html`), 'utf8'),
    readFile(join(dir, `${page.chapterId}.reading.json`), 'utf8').then(JSON.parse),
  ])
  const english = page.language === 'en'
  const chapterLink = page.chapterRoute ? `<a href="${escapeHtml(page.chapterRoute)}">${english ? 'Open in the manual' : '在手册中打开'}</a>` : ''
  return `<!doctype html>
<html lang="${escapeHtml(page.language)}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src https: data:; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'">
<title>${escapeHtml(page.title)}</title><style>${css}</style></head>
<body class="chapter-page"><main class="chapter-sheet" data-download-chapter="${page.chapterId}">
<nav><a href="${docsBase}/">${english ? 'Product documentation' : '产品文档'}</a> ${chapterLink}</nav>
${reading.hasOwnTitle ? '' : `<h1 class="chapter-title">${escapeHtml(page.title)}</h1>`}
<article class="chapter-prose" data-site-content>${html}</article>
</main></body></html>`
}

export async function verifyFrozenDownloadOutput(dir, out) {
  for (const { props: { page } } of await frozenDownloadPaths(dir)) {
    if (!/^(?:en\/)?(?:products\/[a-z0-9]+(?:-[a-z0-9]+)*\/)?downloads$/.test(page.path) || !uuid.test(page.chapterId))
      throw Error('冻结下载兼容地址或章节标识无效。')
    const [document, body] = await Promise.all([
      readFile(join(out, `${page.path}.html`), 'utf8'),
      readFile(join(dir, `${page.chapterId}.html`), 'utf8'),
    ])
    if (!document.includes(`data-download-chapter="${page.chapterId}"`) ||
      !document.includes(`<article class="chapter-prose" data-site-content>${body}</article>`))
      throw Error(`下载兼容页与冻结章节正文不符：${page.path}.html`)
  }
}
