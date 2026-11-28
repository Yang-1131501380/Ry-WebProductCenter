import { randomUUID } from 'node:crypto'
import { mkdir, readdir, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { spawn } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { pool } from '../server/store.ts'
import { projectRoot } from '../../core/filesystem/paths.mjs'
import { capture } from './snapshot.ts'
import { auditAssets } from '../admin/diagnostics.ts'
import { prepare } from './prepare.ts'
import { acquirePublishLock } from './lock.ts'
import { readRelease, releaseFilename } from './links.mjs'
import { discardVersion, pruneVersions, publicationDirectories, syncOutput } from './output.ts'

async function build(dir: string) {
  const mb = Number(process.env.COLLAB_BUILD_HEAP_MB ?? 768)
  if (!Number.isInteger(mb) || mb < 128 || mb > 1536) throw Error('构建堆上限必须为 128–1536 MiB')
  const worker = fileURLToPath(new URL('./build.ts', import.meta.url))
  await new Promise<void>((ok, fail) => {
    const child = spawn(process.execPath, [`--max-old-space-size=${mb}`, worker, dir], {
      cwd: dir,
      stdio: ['ignore', 'inherit', 'inherit', 'ipc'],
      env: {
        PATH: process.env.PATH, HOME: process.env.HOME, SystemRoot: process.env.SystemRoot,
        TEMP: process.env.TEMP, TMP: process.env.TMP, TMPDIR: process.env.TMPDIR,
        UV_THREADPOOL_SIZE: '1', RAYON_NUM_THREADS: '1', ASTRO_TELEMETRY_DISABLED: '1',
      },
    })
    child.once('error', fail)
    child.once('close', (code, signal) => code === 0 ? ok() : fail(Error(`Astro 构建或校验未完成：${signal || code}`)))
  })
}

export async function publish(nightly = false) {
  const db = await pool.getConnection(), id = randomUUID()
  let started = false, synced = false, versions: string | undefined
  const finish = async (status: string, error: string | null = null) => {
    await db.execute(
      'UPDATE collab_publish_runs SET status=?,error_text=?,finished_at=CURRENT_TIMESTAMP(3) WHERE run_id=?',
      [status, error, id],
    )
  }
  try {
    if (!(await acquirePublishLock(db))) return { status: 'busy' }
    const dirs = await publicationDirectories(projectRoot)
    versions = dirs.versions
    const live = await readRelease(dirs.target)
    await db.execute(
      `UPDATE collab_publish_runs SET status=IF(run_id=?,'published','failed'),
        error_text=IF(run_id=?,NULL,'发布进程中断'),finished_at=CURRENT_TIMESTAMP(3) WHERE status='running'`,
      [live?.id ?? '', live?.id ?? ''],
    )
    await db.execute(
      "INSERT INTO collab_publish_runs(run_id,status,stage,trigger_kind) VALUES (?,'running','freeze',?)",
      [id, nightly ? 'nightly' : 'on-demand'],
    )
    started = true
    const audit = await auditAssets(db)
    if (!audit.ok) {
      throw Error(
        `发布前资源一致性校验未通过：${audit.keyCollisions.length} 处对象键哈希冲突，${audit.missingReferences.length} 处悬空引用`,
      )
    }
    const { manifest, fingerprint } = await capture(db, true)
    await db.execute('UPDATE collab_publish_runs SET fingerprint=? WHERE run_id=?', [fingerprint, id])
    if (live?.fingerprint === fingerprint) {
      await finish('skipped')
      await pruneVersions(versions, live.id).catch((error: unknown) => console.warn('清理旧构建失败：', error))
      return { id, status: 'skipped', fingerprint }
    }
    const dir = join(versions, id), input = join(dir, 'input'), output = join(dir, 'public-output')
    await mkdir(dir)
    await mkdir(input)
    await prepare(db, input, manifest)
    await db.execute("UPDATE collab_publish_runs SET stage='build' WHERE run_id=?", [id])
    await build(dir)
    for (const entry of await readdir(dir)) if (entry !== 'public-output')
      await rm(join(dir, entry), { recursive: true })
    await writeFile(join(output, releaseFilename), JSON.stringify({ id, fingerprint }) + '\n', { flag: 'wx' })
    await db.execute("UPDATE collab_publish_runs SET stage='sync' WHERE run_id=?", [id])
    await syncOutput(output, dirs.target)
    synced = true
    await finish('published')
    await pruneVersions(versions, id).catch((error: unknown) => console.warn('清理旧构建失败：', error))
    return { id, status: 'published', fingerprint }
  } catch (error) {
    if (!synced) {
      if (versions) await discardVersion(versions, id).catch((cleanup: unknown) => console.warn('清理失败构建失败：', cleanup))
      if (started) await finish('failed', String(error).slice(0, 2000))
    }
    throw Error(`发布运行 ${id}：${String(error)}`, { cause: error })
  } finally {
    db.destroy()
  }
}

if (import.meta.main) try {
  const args = process.argv.slice(2)
  const nightly = args.length === 1 && args[0] === '--nightly'
  if (args.length && !nightly) throw Error('发布参数：--nightly（可选）')
  console.log(JSON.stringify(await publish(nightly)))
} catch (error) {
  console.error(String(error))
  process.exitCode = 1
} finally {
  await pool.end()
}
