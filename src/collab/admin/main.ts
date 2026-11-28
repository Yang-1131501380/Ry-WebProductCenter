export {}

const [command, ...args] = process.argv.slice(2)
const usage = '用法：npm run admin -- doctor | status | audit-assets | reset-from-content | export-content | revoke-user <open_id>'
const validCommands = ['doctor', 'status', 'audit-assets', 'reset-from-content', 'export-content', 'revoke-user']

async function run() {
  if (!validCommands.includes(command) || args.length !== Number(command === 'revoke-user'))
    throw Error(usage)
  if (command === 'doctor') {
    try {
      await (await import('./diagnostics.ts')).runDoctor()
    } finally {
      if (process.env.COLLAB_MARIADB_URL?.trim()) {
        await (await import('../server/store.ts')).pool.end()
      }
    }
    return
  }
  const { pool } = await import('../server/store.ts')
  try {
    switch (command) {
      case 'status': await (await import('./diagnostics.ts')).runStatus(); break
      case 'audit-assets': await (await import('./diagnostics.ts')).runAuditAssets(); break
      case 'reset-from-content': await (await import('./reset.ts')).resetFromContent(); break
      case 'export-content': await (await import('./export.ts')).exportContent(); break
      case 'revoke-user': {
        const { revokeUser } = await import('../server/auth.ts')
        console.log(`已撤销 ${await revokeUser(args[0])} 个会话`)
        break
      }
    }
  } finally { await pool.end() }
}

try { await run() } catch (error) {
  console.error(error instanceof Error ? error.message : error)
  process.exitCode = 1
}
