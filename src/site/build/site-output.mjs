import { execFile } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync } from 'node:fs'
import path from 'node:path'
import { promisify } from 'node:util'
import { acquireLock, renameWithRetry, writeChanged } from '../../core/filesystem/generation-cache.mjs'
import { projectRoot, sitePaths } from '../../core/filesystem/paths.mjs'
import { safePath, slash } from '../../core/filesystem/resource-files.mjs'
import { verifySiteOutput } from './verify-site-output.mjs'
import { docsBase } from './public-url.mjs'
import { staticFiles } from './static-files.mjs'

const run = promisify(execFile)
const statusFile = root => path.join(sitePaths(root).buildCacheRoot, 'output-status.json')
const writeStatus = (root, state) => writeChanged(statusFile(root), JSON.stringify({ state }) + '\n')
const inWorkspace = (root, target) => safePath(root, slash(path.relative(root, target)), { optional: true })

export function isStagedDist(root, directory) {
  const relative = slash(path.relative(sitePaths(root).buildCacheRoot, directory))
  return /^build-[a-zA-Z0-9]{6}\/dist$/.test(relative) && inWorkspace(root, directory) === path.resolve(directory)
}

export class SiteOutputError extends Error {}

export async function buildInChild(root, outDir) {
  try {
    const { stdout, stderr } = await run(process.execPath, [path.join(root, 'scripts/runtime/site/build-legacy.mjs'), outDir], {
      cwd: root, windowsHide: true, timeout: 600000, maxBuffer: 8 * 1024 * 1024
    })
    if (stdout) console.log(stdout.trimEnd())
    if (stderr) console.error(stderr.trimEnd())
  } catch (error) {
    if (error.stdout) console.log(error.stdout.trimEnd())
    if (error.stderr) console.error(error.stderr.trimEnd())
    throw new Error('正式构建未完成（' + (error.killed ? '构建超时' : '请查看完整构建输出') + '）。', { cause: error })
  }
}

export async function buildVerifiedOutput(root, next, build, snapshotDir) {
  await build(next)
  const checked = await verifySiteOutput({ root, outDir: next, snapshotDir })
  console.log(`正式产物校验通过：${checked.htmlPages} 页面，${checked.links} 链接。`)
}

export async function updateSiteOutput(root = projectRoot, apply = () => {}, build = outDir => buildInChild(root, outDir)) {
  const { buildCacheRoot, distRoot } = sitePaths(root)
  let unlock, work, updating = false, retainBackup = false
  try {
    inWorkspace(root, buildCacheRoot)
    inWorkspace(root, distRoot)
    unlock = await acquireLock(path.join(buildCacheRoot, 'output.lock'))
    work = mkdtempSync(path.join(buildCacheRoot, 'build-'))
    const next = path.join(work, 'dist'), previous = path.join(work, 'previous')
    const result = await apply()
    updating = true
    try {
      writeStatus(root, 'updating')
      await buildVerifiedOutput(root, next, build)
      if (!statSync(path.join(next, 'index.html'), { throwIfNoEntry: false })?.isFile()) throw new Error('构建缺少首页。')
      mkdirSync(path.dirname(distRoot), { recursive: true })
      // 两次重命名之间不接受新请求。若切换失败，恢复上次完整产物。
      const hadPrevious = existsSync(distRoot)
      if (hadPrevious) renameWithRetry(inWorkspace(root, distRoot), inWorkspace(root, previous))
      try {
        renameWithRetry(inWorkspace(root, next), distRoot)
        writeStatus(root, 'ready')
      } catch (error) {
        try {
          if (existsSync(distRoot)) renameWithRetry(inWorkspace(root, distRoot), inWorkspace(root, next))
          if (hadPrevious) renameWithRetry(inWorkspace(root, previous), distRoot)
        } catch (restoreError) {
          retainBackup = true
          console.error('恢复上次产物失败，保留构建目录 ' + work, restoreError)
        }
        throw error
      }
    } catch (error) {
      throw new SiteOutputError('资料站同步失败：' + error.message, { cause: error })
    }
    return result
  } catch (error) {
    if (updating) writeStatus(root, 'failed')
    throw error
  } finally {
    try {
      if (work && !retainBackup) rmSync(inWorkspace(root, work), { recursive: true, force: true })
    } catch (error) {
      console.warn('无法清理构建目录 ' + work + '：' + error.message)
    } finally { unlock?.() }
  }
}

export function siteOutputStatus(root = projectRoot) {
  try { return JSON.parse(readFileSync(statusFile(root), 'utf8')).state }
  catch { return 'unavailable' }
}

export function serveSiteOutput(root = projectRoot) {
  const serve = staticFiles(sitePaths(root).distRoot, { mountPath: docsBase, allowLegacyBundles: false })
  return (request, response) => {
    const url = request.url ?? '/'
    const pathname = url.split('?', 1)[0]
    // Preserve existing local preview links from the editor.
    if (pathname === docsBase || (pathname.startsWith('/') && !pathname.startsWith('//') && !pathname.startsWith(docsBase + '/') && /(?:\/|\.html)$/.test(pathname))) {
      const location = (pathname === docsBase ? docsBase + '/' : docsBase + pathname) + url.slice(pathname.length)
      response.writeHead(302, { location }); return response.end()
    }
    const state = siteOutputStatus(root)
    if (state === 'ready') return serve(request, response)
    const message = state === 'updating' ? '资料站正在同步，完成后请刷新。'
      : state === 'failed' ? '资料站同步未完成，旧产物未作为最新版本提供。请查看后台保存状态或构建日志后重试。'
        : '没有可用的已应用产物，请先运行 npm run docs:build。'
    response.writeHead(503, { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store' })
    response.end(message)
  }
}
