import { build, type AstroInlineConfig } from 'astro'
import { mkdir, symlink } from 'node:fs/promises'
import { join } from 'node:path'
import { projectRoot } from '../../core/filesystem/paths.mjs'
import { prepareSnapshot, snapshotPaths } from '../../site/build/snapshot-input.mjs'
import { buildVerifiedOutput } from '../../site/build/site-output.mjs'
import { formalMount } from './routes.mjs'

// The worker must not outlive the parent holding the MariaDB publish lock.
const orphaned = () => process.exit(1)
if (process.connected) process.once('disconnect', orphaned)
try {
  const paths = snapshotPaths(process.argv[2])
  const root = join(paths.dir, 'astro')
  await mkdir(root)
  // Astro resolves its internal entrypoints from the writable build workspace.
  await symlink(join(projectRoot, 'node_modules'), join(paths.dir, 'node_modules'), 'junction')
  // Keep Astro's route paths relative even when Windows work and app are on different drives.
  await symlink(join(projectRoot, 'src'), join(root, 'src'), 'junction')
  await buildVerifiedOutput(projectRoot, paths.outDir, async outDir => {
    const config = await prepareSnapshot(paths) as AstroInlineConfig
    await build({ ...config, root, srcDir: join(root, 'src', 'site', 'snapshot'), outDir, base: formalMount.slice(0, -1) })
  }, paths.dir)
} finally {
  process.off('disconnect', orphaned)
  if (process.connected) process.disconnect?.()
}
