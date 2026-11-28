import { assetPublication } from '../../../shared/content/asset-publication.mjs'
import { readResourceDelivery, getResourceDelivery } from '../../../site/build/resource-delivery.mjs'
// 编辑器画布/预览渲染：用共用渲染器把正式模型渲染为 HTML。
import path from 'node:path'
import { createMarkdownRenderer } from '../../../shared/markdown/create-renderer.mjs'
import { readPreparedDownloads } from './downloads.mjs'
import { createModelRenderer } from '../../../shared/model/render.mjs'
import { manualMarkdown } from '../../../shared/markdown/manual-config.mjs'
import { projectRoot } from '../../../shared/filesystem/paths.mjs'
import { fail } from '../collaboration/state.mjs'
import { siteConfigFromModel } from '../../../shared/site/model-config.mjs'
import { renderSitePage } from '../../../shared/site/page-frame.mjs'
import { escapeHtml } from '../../../shared/site/render.mjs'
import { themeSettingsCss } from '../../../shared/theme/settings.mjs'
import { readStyleFiles } from '../../../shared/styles.mjs'
import { pageStyleFiles, SITE_STYLE_ENTRY } from '../../../site/theme/styles.mjs'

// 站点基础样式（含自托管字体），画布与预览共用。
export function siteCss(page = {}, options = {}) {
  return readStyleFiles([SITE_STYLE_ENTRY, ...pageStyleFiles(page)], options)
}

export function canvasCss(page = {}) {
  return `${siteCss(page)}\n${readStyleFiles(['src/admin/src/styles/canvas.css'])}`
}

export async function renderEditorPage({ root, pageId, path: route }) {
  const { loadEditorModel } = await import('./model-source.mjs')
  const loaded = await loadEditorModel({ root })
  const { model, files } = loaded
  const markdown = await createMarkdownRenderer(path.join(projectRoot, 'src/site'), manualMarkdown({}))
  // 画布缺资源时降级为占位并把问题带回前端，避免一张失效图片让整页渲染失败。
  const assetIssues = []
  const assetUrls = readResourceDelivery({ root })
  const resourceDeliveries = Object.fromEntries(Object.values(model.assets.assets).map(asset => [asset.source, getResourceDelivery(asset.source, { root })]))
  const renderer = createModelRenderer({ root, model, files, markdown, assetIssues, assetUrls, resourceDeliveries, ...readPreparedDownloads(root) })
  let page
  try {
    page = pageId ? renderer.renderPage(pageId) : renderer.renderPageByPath(route)
  } catch (error) {
    if (error.code === 'PAGE_RENDERER_MISSING') fail('PAGE_NOT_EDITABLE', `该页面类型暂未接入编辑画布：${error.page.kind}`, 409)
    if (/不存在/.test(error.message)) fail('NOT_FOUND', error.message, 404)
    throw error
  }
  const html = rewriteEditorAssets(page.content ?? '', model, assetUrls)
  // 导航需要渲染整本手册，但只把当前章节的失效链接回给画布，避免其他章节的问题混进提示。
  const chapterScope = page.manualId && page.chapterId ? `products/${page.manualId}/${page.chapterId}.md` : null
  const issues = chapterScope ? assetIssues.filter(issue => issue.relativePath === chapterScope) : assetIssues
  const config = { ...siteConfigFromModel(model), assetUrls }
  const css = `${canvasCss(page)}\n${themeSettingsCss(model.site.theme)}`
  const fullPage = renderSitePage({ root, config, page, pages:model.pages.pages, content:html })
  const documentHtml = `<!doctype html><html lang="${page.locale === 'en' ? 'en' : 'zh-CN'}" data-theme="light"${fullPage.hasSidebar ? ' data-has-sidebar' : ''}${fullPage.hasToc ? ' data-has-toc' : ''}><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${escapeHtml(page.title)}</title><style>${css}</style></head><body class="editor-canvas-body">${fullPage.html}</body></html>`
  return {
    revision: loaded.revision,
    origin: loaded.origin,
    css,
    documentHtml,
    assetIssues: issues,
    page: {
      kind: page.kind,
      hasToc:fullPage.hasToc,
      pageId: page.pageId,
      path: page.path,
      title: page.title,
      headings: page.headings ?? [],
      pageClass: page.pageClass ?? '',
      manualId: page.manualId ?? null,
      chapterId: page.chapterId ?? null,
      categoryId: page.categoryId ?? null
    },
    html: `<article data-site-content class="${page.pageClass ?? ''}">${html}</article>`
  }
}

// 画布内资源改由编辑器接口读取，避免依赖已发布站点的静态附件地址。
function rewriteEditorAssets(html, model, assetUrls) {
  let output = html
  for (const asset of Object.values(model.assets.assets)) {
    if (asset.kind === 'site-image' || asset.resourceDelivery?.delivery === 'feishu' || assetUrls[asset.source]) continue
    const target = `/api/editor/assets/asset:${asset.id}`
    output = output.split(assetPublication(asset, model.manuals).url).join(target)
  }
  return output
}
