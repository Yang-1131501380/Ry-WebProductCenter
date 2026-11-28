import { execFile } from 'node:child_process'
import { cp, lstat, mkdir, readFile, readdir, realpath, rename, rm, writeFile } from 'node:fs/promises'
import { isAbsolute, join, parse, relative, resolve, sep } from 'node:path'
import { promisify } from 'node:util'
import { defaultTarget, publicationTarget, readRelease, releaseFilename, runIdPattern } from './links.mjs'

const exec = promisify(execFile)
const managedMarker = '.collab-publisher'

async function plainDirectory(directory: string) {
  const actual = await realpath(directory)
  if (relative(actual, directory) || actual === parse(actual).root || !(await lstat(directory)).isDirectory())
    throw Error(`要求独立的真实目录（不允许软链接或目录联接）：${directory}`)
  return actual
}

function contains(parent: string, child: string) {
  const path = relative(parent, child)
  return !path || (!isAbsolute(path) && path !== '..' && !path.startsWith(`..${sep}`))
}

export async function publicationDirectories(projectRoot: string) {
  const target = await plainDirectory(resolve(publicationTarget()))
  const requested = resolve(process.env.COLLAB_WORK_DIR || '/opt/ry-collab/work')
  const app = await realpath(projectRoot)
  if (contains(requested, target) || contains(target, requested) || contains(target, app) || contains(app, target))
    throw Error('发布目标必须与工作目录和程序目录隔离')
  // On production the OpenResty tree is reserved for the single docs child.
  if (contains('/opt/1panel/apps/openresty/openresty/www/sites', target) && target !== defaultTarget)
    throw Error('只允许同步到生产网站的 products/docs 子目录')
  await mkdir(requested, { recursive: true })
  const work = await plainDirectory(requested)
  const marker = join(work, managedMarker)
  await writeFile(marker, 'collab-v1\n', { flag: 'wx' }).catch((error: NodeJS.ErrnoException) => {
    if (error.code !== 'EEXIST') throw error
  })
  if (!(await lstat(marker)).isFile() || await readFile(marker, 'utf8') !== 'collab-v1\n')
    throw Error('需要独立的协同发布工作目录')
  const versions = join(work, 'versions')
  await mkdir(versions, { recursive: true })
  await plainDirectory(versions)
  return { work, target, versions }
}

export async function discardVersion(versions: string, id: string) {
  if (!runIdPattern.test(id)) throw Error(`无效的发布运行编号：${id}`)
  const directory = join(versions, id)
  const info = await lstat(directory).catch((error: NodeJS.ErrnoException) => {
    if (error.code !== 'ENOENT') throw error
    return undefined
  })
  if (!info?.isDirectory()) return
  await plainDirectory(directory)
  await rm(directory, { recursive: true })
}

export async function pruneVersions(versions: string, active: string) {
  const releases = []
  for (const entry of await readdir(versions, { withFileTypes: true })) {
    if (!entry.isDirectory() || !runIdPattern.test(entry.name)) continue
    const output = join(versions, entry.name, 'public-output')
    const release = await readRelease(output)
    if (release?.id === entry.name) releases.push({ id: entry.name, time: (await lstat(join(output, releaseFilename))).mtimeMs })
    else await discardVersion(versions, entry.name)
  }
  releases.sort((a, b) => b.time - a.time)
  // Normally active is newest. Keep it if timestamps tie or a clock was adjusted.
  const keep = new Set(releases.slice(0, 3).map(release => release.id))
  if (releases.some(release => release.id === active) && !keep.has(active)) {
    keep.delete(releases[2].id)
    keep.add(active)
  }
  for (const { id } of releases) if (!keep.has(id)) await discardVersion(versions, id)
}

export async function syncOutput(output: string, target: string) {
  const source = await plainDirectory(output)
  const destination = await plainDirectory(target)
  if (contains(source, destination) || contains(destination, source)) throw Error('禁止同步重叠目录')
  const release = await readRelease(source)
  if (!release) throw Error('缺少已校验的发布记录')
  const live = join(destination, releaseFilename)
  // Until the transfer succeeds the live tree cannot be used as a fingerprint baseline.
  await rm(live, { force: true })
  if (process.platform === 'linux') {
    await exec('rsync', ['-a', '--delete', '--checksum', '--one-file-system', '--no-owner', '--no-group', '--chmod=D755,F644',
      `--exclude=/${releaseFilename}`, '--', `${source}/`, `${destination}/`])
  } else {
    for (const entry of await readdir(destination, { withFileTypes: true })) {
      const file = join(destination, entry.name)
      if (entry.isDirectory()) await plainDirectory(file)
      await rm(file, { recursive: entry.isDirectory(), force: true })
    }
    await cp(source, destination, { recursive: true, filter: file => file !== join(source, releaseFilename) })
  }
  const next = `${live}.${String(release.id)}.tmp`
  await writeFile(next, JSON.stringify(release) + '\n', { flag: 'wx', mode: 0o644 })
  await rename(next, live)
}
