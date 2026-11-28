import path from 'node:path'
import { copyFileSync, renameSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { prepareDocs } from './prepare-docs.mjs'
import { publishResources } from './publish-resources.mjs'
import { themeColorsPlugin } from './theme-colors.mjs'
import { cacheRoot, projectRoot } from '../../core/filesystem/paths.mjs'
import { writeChanged } from '../../core/filesystem/generation-cache.mjs'
import { isStagedDist } from './site-output.mjs'

export function docsIntegration() {
  let prepared
  return {
    name: 'ruiyan-documentation',
    hooks: {
      'astro:config:setup': async ({ config, updateConfig, command }) => {
        if (command === 'dev' || command === 'preview') throw new Error('请使用 npm run docs:preview 查看正式构建产物。')
        if (command === 'build') {
          if (!isStagedDist(projectRoot, fileURLToPath(config.outDir))) throw new Error('文件版归档构建仅允许使用归档暂存目录。')
          prepared = await prepareDocs()
        }
        updateConfig({ vite: { plugins: [themeColorsPlugin(), {
          name: 'ruiyan-search-path',
          // Astro extracts component scripts; the search path must change in that client module.
          transform(code, id) {
            if (!id.replaceAll('\\', '/').includes('/starlight/dist/components/Search.astro')) return
            const next = code.replace(/(['"])\/pagefind\/\1/, '$1/assets/search/$1')
            if (next !== code) return next
          }
        }] } })
      },
      'astro:build:done': ({ dir }) => {
        const outDir = path.resolve(fileURLToPath(dir))
        const publishing = publishResources({ outDir })
        writeChanged(path.join(cacheRoot, 'build-phases.json'), JSON.stringify({ ...prepared.metrics, publishing }) + '\n')
        renameSync(path.join(outDir, 'pagefind'), path.join(outDir, 'assets/search'))
        copyFileSync(path.join(projectRoot, 'src/site/theme/assets/favicon.png'), path.join(outDir, 'favicon.png'))
        copyFileSync(path.join(outDir, 'sitemap-index.xml'), path.join(outDir, 'sitemap.xml'))
      }
    }
  }
}
