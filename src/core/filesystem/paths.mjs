import path from 'node:path'
import { fileURLToPath } from 'node:url'

// Astro bundles server-side page modules; capture the source root before bundling.
export const projectRoot = typeof __RY_PROJECT_ROOT__ === 'string' ? __RY_PROJECT_ROOT__ : fileURLToPath(new URL('../../../', import.meta.url))
export const contentRoot = path.join(projectRoot, 'content')
export const siteDefinitionsRelative = 'content/site-definitions'
export function sitePaths(root = projectRoot) {
  const siteSourceRoot = path.join(root, 'src/site')
  const buildCacheRoot = path.join(root, '.cache/docs-site')
  return {
    siteSourceRoot, buildCacheRoot,
    generatedRoot: path.join(buildCacheRoot, 'generated'),
    astroCacheRoot: path.join(buildCacheRoot, 'astro'),
    distRoot: path.join(root, 'dist'),
    buildEntry: path.join(root, 'scripts/runtime/site/build-docs.mjs')
  }
}
export const { siteSourceRoot, buildCacheRoot, generatedRoot, astroCacheRoot, distRoot } = sitePaths()
export const siteConfigRoot = siteSourceRoot
export const siteRoot = path.join(generatedRoot, 'site')
export const publicRoot = path.join(generatedRoot, 'public')
export const cacheRoot = buildCacheRoot
export const siteDataFile = path.join(generatedRoot, 'site-data.json')
export const docsPort = 5173
export const docsOrigin = `http://192.168.110.165:${docsPort}`
