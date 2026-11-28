import path from 'node:path'
import { build } from 'astro'
import { parseArgs } from 'node:util'
import { buildVerifiedOutput, updateSiteOutput } from '../../../src/site/build/site-output.mjs'
import { acquireLock } from '../../../src/core/filesystem/generation-cache.mjs'

import { cacheRoot, projectRoot } from '../../../src/core/filesystem/paths.mjs'

async function buildSnapshot(directory) {
  const { snapshotPaths, prepareSnapshot } = await import('../../../src/site/build/snapshot-input.mjs')
  const paths = snapshotPaths(directory)
  const unlock = await acquireLock(path.join(cacheRoot, 'output.lock'))
  try {
    await buildVerifiedOutput(projectRoot, paths.outDir, async out => {
      await build({ ...await prepareSnapshot(paths), outDir: out })
      process.send?.({ stage: 'verify' })
    }, paths.dir)
    process.send?.({ peakRssKiB: process.resourceUsage().maxRSS })
  } finally { unlock() }
}

// A bounded publish worker must not outlive the scheduler holding the MariaDB lock.
const orphaned = () => process.exit(1)
if (process.send) process.once('disconnect', orphaned)
try {
  const { values } = parseArgs({ options: { snapshot: { type: 'string' } } })
  if (values.snapshot) await buildSnapshot(values.snapshot)
  else await updateSiteOutput(projectRoot)
} catch (error) { console.error(error); process.send?.({ error: String(error) }); process.exitCode = 1 }
finally { process.off('disconnect', orphaned); process.disconnect?.() }
