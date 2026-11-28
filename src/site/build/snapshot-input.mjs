import { docsMount } from '../../core/content/collab-paths.mjs'
import path from 'node:path'
import { constants, lstatSync, readFileSync } from 'node:fs'
import { copyFile, mkdir, readFile, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { assertSnapshotRoutes, formalMount, legacyFileParts, snapshotRouteSegments } from '../../core/content/snapshot-routes.mjs'
import { siteSourceRoot } from '../../core/filesystem/paths.mjs'
import { safePath } from '../../core/filesystem/resource-files.mjs'
import { catalogAliases } from '../snapshot/catalog-aliases.mjs'
import { renderChapterPage } from '../../core/content/chapter-render.mjs'

const uuid = /^[a-f\d]{8}(?:-[a-f\d]{4}){3}-[a-f\d]{12}$/
export function snapshotPaths(directory) {
  const dir = path.resolve(directory), versions = path.dirname(dir), root = path.dirname(versions)
  if (path.basename(versions) !== 'versions' || !uuid.test(path.basename(dir)) ||
    readFileSync(safePath(root, '.collab-publisher'), 'utf8') !== 'collab-v1\n') throw Error('需要托管的隔离版本目录。')
  const version = `versions/${path.basename(dir)}`
  return { dir, input: safePath(root, `${version}/input`), outDir: safePath(root, `${version}/public-output`, { optional: true }) }
}

async function readSnapshotData(input, filename) {
  const file = safePath(input, filename, { optional: true })
  try { return JSON.parse(await readFile(file, 'utf8')) }
  catch (error) { if (error.code === 'ENOENT') return []; throw error }
}

// Frozen chapters use the shared production renderer and plugin ordering.
export async function prepareSnapshot(paths) {
  const { dir, input, outDir } = paths
  if (lstatSync(outDir, { throwIfNoEntry: false })) throw Error('版本产物已存在，不允许原地重建。')
  const manuals = JSON.parse(await readFile(path.join(input, 'index.json'), 'utf8'))
  const mountPath = safePath(input,'mount.json',{optional:true})
  const mount = lstatSync(mountPath,{throwIfNoEntry:false}) ? JSON.parse(await readFile(mountPath,'utf8')) : null
  const base = mount?.base ?? (mount ? docsMount : formalMount)
  if (base !== docsMount && base !== formalMount) throw Error('冻结的站点挂载路径无效')
  if (mount) {
    const u = new URL(mount.origin)
    if (u.protocol !== 'https:' || u.origin !== mount.origin) throw Error('冻结的公开 origin 无效')
    assertSnapshotRoutes(manuals.flatMap(m => m.chapters.map(c => c.route)), base)
  }
  for (const manual of manuals) for (const { id, title } of manual.chapters) {
    if (!uuid.test(id)) throw Error('章节标识无效。')
    const source = await readFile(safePath(input, `${id}.md`), 'utf8')
    const { html, ...reading } = await renderChapterPage(source, id, manual.language, title)
    await writeFile(path.join(input, `${id}.html`), html, { flag: 'wx' })
    await writeFile(path.join(input, `${id}.reading.json`), JSON.stringify(reading), { flag: 'wx' })
  }
  const aliases = await readSnapshotData(input, 'legacy-routes.json')
  const routes = new Set(manuals.flatMap(m => m.chapters.map(c => c.route)))
  for (const {path: alias, route} of aliases) {
    legacyFileParts(alias)
    if (!routes.has(route)) throw Error(`旧地址没有冻结章节：${alias}`)
  }
  process.env.COLLAB_BUILD_INPUT = input
  return { configFile: false, ...(mount ? {site:mount.origin,base,trailingSlash:'always'} : {site:'https://www.ruirobot.cn',base:'/products/docs',trailingSlash:'ignore'}), root: siteSourceRoot, srcDir: path.join(siteSourceRoot, 'snapshot'),
    integrations: [{ name: 'frozen-chapter-aliases', hooks: {
      'astro:build:done': async ({dir: output}) => {
        const out = fileURLToPath(output)
        if (mount?.base === formalMount) for (const {path: alias, source} of catalogAliases) {
          if (alias === `${source}/index.html`) continue
          const target = path.join(out, ...legacyFileParts(alias))
          await copyFile(path.join(out, ...source.split('/'), 'index.html'), target, constants.COPYFILE_EXCL)
        }
        for (const {path: alias, route} of aliases) {
          const target = path.join(out, ...legacyFileParts(alias))
          await mkdir(path.dirname(target), {recursive: true})
          await copyFile(path.join(out, ...snapshotRouteSegments(route, base), 'index.html'), target, constants.COPYFILE_EXCL)
        }
      },
    }}],
    publicDir: path.join(input, 'public'), cacheDir: path.join(dir, 'cache'),
    build: { format: 'directory', concurrency: 1 }, vite: { envDir: dir, cacheDir: path.join(dir, 'vite-cache') }, output: 'static' }
}
