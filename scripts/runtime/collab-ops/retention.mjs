// Linux operator CLI: move expired release directories aside; never delete objects.
import { createHash } from 'node:crypto'
import { lstat, mkdir, readFile, readdir, readlink, realpath, rename } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { projectRoot } from '../../../src/core/filesystem/paths.mjs'
import { pool } from '../../../src/collab/server/store.ts'
import { current } from '../../../src/collab/publish/links.mjs'

const uuid = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/
async function run() {
  const [mode, inventory, ...extra] = process.argv.slice(2)
  if (!['--dry-run', '--quarantine'].includes(mode) || extra.length)
    throw Error('usage: retention.mjs --dry-run|--quarantine [inventory-keys.txt]')
  const root = await realpath(resolve(projectRoot, process.env.COLLAB_PUBLISH_ROOT || '.cache/collab-publish'))
  if (await readFile(join(root, '.collab-publisher'), 'utf8') !== 'collab-v1\n' ||
      await realpath(join(root, 'versions')) !== join(root, 'versions') ||
      await readlink(join(root, 'previous')) !== 'current/../prior') throw Error('unexpected publication root')
  const db = await pool.getConnection()
  try {
    const rows = async (q, args = []) => (await db.execute(q, args))[0]
    const [{ name }] = await rows('SELECT DATABASE() name')
    const lock = 'collab-publish:' + createHash('sha256').update(name).digest('hex').slice(0, 40)
    if (!(await rows('SELECT GET_LOCK(?,0) ok', [lock]))[0].ok) throw Error('publisher busy')
    const active = await current(root)
    if (!active || !uuid.test(active) || !(await rows('SELECT 1 FROM collab_publish_runs WHERE run_id=?', [active])).length)
      throw Error('publication pointer and database do not match')
    const keep = new Set([active])
    let prior
    try { prior = await readlink(join(root, 'versions', active, 'prior')) }
    catch (e) { if (e.code !== 'ENOENT') throw e }
    if (prior) {
      const [, id, suffix] = prior.split('/')
      if (!uuid.test(id) || suffix !== 'public-output' || prior !== `../${id}/public-output` ||
          await realpath(join(root, 'previous')) !== join(root, 'versions', id, suffix)) throw Error('invalid recovery pointer')
      keep.add(id)
    }
    const expired = new Set((await rows(`SELECT run_id FROM collab_publish_runs WHERE status IN ('failed','published')
        AND finished_at < CURRENT_TIMESTAMP - INTERVAL 28 DAY`)).map(r => r.run_id))
    const releaseCandidates = (await readdir(join(root, 'versions'), { withFileTypes: true }))
      .filter(e => e.isDirectory() && uuid.test(e.name) && !keep.has(e.name) && expired.has(e.name)).map(e => e.name)
    const [history] = await rows('SELECT COUNT(*) expired FROM collab_history WHERE created_at < UTC_TIMESTAMP(3) - INTERVAL 7 DAY')
    const reviewKeys = []
    if (inventory) {
      // Registry is deliberately a superset of live and historical references. Also protect every retry snapshot.
      const registered = new Set((await rows('SELECT object_key FROM collab_resources')).map(r => r.object_key))
      const frozen = await rows(`SELECT DISTINCT r.object_key FROM collab_publish_snapshots s
        JOIN JSON_TABLE(s.manifest, '$.resources[*]' COLUMNS(object_key VARCHAR(180) PATH '$.object_key' ERROR ON ERROR)) r ON TRUE`)
      for (const row of frozen) registered.add(row.object_key)
      for (const key of new Set((await readFile(inventory, 'utf8')).split(/\r?\n/)))
        if (key.startsWith('collab/') && uuid.test(key.slice(7)) && !registered.has(key)) reviewKeys.push(key)
    }
    console.log(JSON.stringify({ mode, keep: [...keep], releaseCandidates, expiredHistory: history.expired, reviewKeys }))
    if (mode === '--quarantine' && releaseCandidates.length) {
      const q = join(root, 'quarantine')
      await mkdir(q, { recursive: true })
      if (await realpath(q) !== q) throw Error('unexpected quarantine link')
      for (const id of releaseCandidates) {
        try { await lstat(join(q,id)); throw Error(`quarantine conflict: ${id}`) }
        catch (e) { if (e.code !== 'ENOENT') throw e }
        await rename(join(root, 'versions', id), join(q, id))
      }
    }
  } finally { db.destroy() }
}
try { await run() } finally { await pool.end() }
