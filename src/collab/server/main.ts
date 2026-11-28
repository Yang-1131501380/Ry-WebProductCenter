import { once } from 'node:events'
import { createCollabServer } from './api.ts'
import { bind, port } from './entry.ts'
import { ensureSchema } from './migrate.ts'
import { lockContentRuntime } from './runtime-lock.ts'
import { pool } from './store.ts'

async function start() {
  const release = await lockContentRuntime()
  try {
    await ensureSchema()
    const vite = process.argv.includes('--dev') ? await (await import('vite')).createServer({
      configFile: 'src/collab/vite.config.mjs',
      server: { middlewareMode: true, hmr: false, ws: false },
    }) : undefined
    const server = createCollabServer({ serveDevelopment: vite?.middlewares })
    try { await once(server.listen(port, bind), 'listening') }
    catch (error) { server.close(); await vite?.close(); throw error }
    server.once('close', () => {
      release()
      void Promise.all([pool.end(), vite?.close()]).catch(() => { process.exitCode = 1 })
    })
    for (const signal of ['SIGTERM', 'SIGINT'] as const) process.once(signal, () => { server.close() })
    console.log(`协同工作台监听 http://${bind}:${port}`)
  } catch (error) {
    release()
    throw error
  }
}

try { await start() } catch (error) {
  console.error('协同工作台启动失败', error instanceof Error ? error.message : error)
  await pool.end()
  process.exitCode = 1
}
