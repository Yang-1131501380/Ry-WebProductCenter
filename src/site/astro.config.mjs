import path from 'node:path'
import { defineConfig } from 'astro/config'
import { fileURLToPath } from 'node:url'
import { projectRoot, distRoot, astroCacheRoot } from '../core/filesystem/paths.mjs'
import { docsBase, docsPath, docsSite, withoutDocsBase } from './build/public-url.mjs'

// Snapshot pages are self-contained. Catalog/Starlight integrations consume only
// the file-backed input and must not prepare or publish its assets for a snapshot.
async function fileIntegrations() {
  const { default: starlight } = await import('@astrojs/starlight')
  const { default: vue } = await import('@astrojs/vue')
  const { default: sitemap } = await import('@astrojs/sitemap')
  const { docsIntegration } = await import('./build/astro-docs.mjs')
  const { sitemapPagePath } = await import('./build/page-routes.mjs')
  return [
    vue(),
    sitemap({
      filter: url => {
        const route = withoutDocsBase(new URL(url).pathname)
        return !/\/previews\/|\/404(?:\.html)?\/?$|\/categories\/software(?:\.html)?\/?$/.test(route) && !/\/host-software(?:\/|$)/.test(route)
      },
      serialize(item) {
        const url = new URL(item.url)
        url.pathname = docsPath(sitemapPagePath(withoutDocsBase(url.pathname)))
        item.url = url.href
        return item
      }
    }),
    starlight({
      title: { 'zh-CN': '睿研智控', en: 'Ruiyan Documentation' },
      description: '睿研智控产品手册、规格参数、SDK、软件下载和常见问题资料中心。',
      defaultLocale: 'root',
      locales: { root: { label: '简体中文', lang: 'zh-CN' }, en: { label: 'English', lang: 'en' } },
      logo: { src: './theme/assets/logo.png', replacesTitle: false },
      favicon: '/favicon.png',
      tableOfContents: { minHeadingLevel: 2, maxHeadingLevel: 3 },
      customCss: ['./theme/style.css'],
      components: {
        Head: './src/components/Head.astro',
        ThemeProvider: './src/components/ThemeProvider.astro',
        Header: './src/components/Header.astro',
        Sidebar: './src/components/Sidebar.astro',
        PageTitle: './src/components/PageTitle.astro',
        PageFrame: './src/components/PageFrame.astro',
        TwoColumnContent: './src/components/TwoColumnContent.astro',
        TableOfContents: './src/components/TableOfContents.astro',
        MobileTableOfContents: './src/components/MobileTableOfContents.astro',
        Footer: './src/components/Footer.astro',
        Pagination: './src/components/Pagination.astro'
      }
    }),
    docsIntegration()
  ]
}

export default defineConfig({
  root: fileURLToPath(new URL('./', import.meta.url)),
  srcDir: './src',
  publicDir: './public',
  outDir: distRoot,
  cacheDir: astroCacheRoot,
  site: docsSite,
  base: docsBase,
  output: 'static',
  // Both directory entries (/en/) and the published index.html links are valid.
  // Keep build.format=preserve so existing static filenames do not change.
  trailingSlash: 'ignore',
  build: { format: 'preserve', assets: 'assets/bundle' },
  integrations: process.argv.includes('--snapshot') ? [] : await fileIntegrations(),
  vite: { envDir: projectRoot, cacheDir: path.join(projectRoot, '.cache', 'docs-site', 'vite'), define: { __RY_PROJECT_ROOT__: JSON.stringify(projectRoot) } }
})
