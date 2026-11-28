import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { chmod, mkdir, mkdtemp, rename, rm, stat, writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { projectRoot } from '../../core/filesystem/paths.mjs'

export function localDatabase() {
  const raw = process.env.COLLAB_MARIADB_URL
  if (!raw) throw Error('需要设置 COLLAB_MARIADB_URL')
  const url = new URL(raw)
  if (url.hostname !== '127.0.0.1' && url.hostname !== 'localhost') throw Error('reset-from-content 仅允许本地 MariaDB（127.0.0.1/localhost）')
  const database = decodeURIComponent(url.pathname.slice(1))
  if (!/^[a-zA-Z0-9_]+$/.test(database)) throw Error('COLLAB_MARIADB_URL 需指向本地专用数据库')
  return { url, database }
}

export async function backupDatabase({ url, database }: ReturnType<typeof localDatabase>) {
  const root = resolve(process.env.COLLAB_BACKUP_DIR ?? join(projectRoot, '.cache', 'collab-backups'))
  await mkdir(root, { recursive: true })
  const dir = await mkdtemp(join(root, 'reset-'))
  const config = join(dir, 'client.cnf'), temporary = join(dir, 'dump.partial.sql'), output = join(dir, 'before-reset.sql')
  const binary = process.env.COLLAB_DUMP_BIN || 'mariadb-dump'
  try {
    await chmod(dir, 0o700)
    const password = decodeURIComponent(url.password).replaceAll('\\', '\\\\').replaceAll('"', '\\"')
    if (['\r', '\n', '\0'].some(ch => password.includes(ch))) throw Error('数据库密码不能包含换行符')
    await writeFile(config, `[client]\npassword="${password}"\n[mysqldump]\nloose-column-statistics=0\n`, { mode: 0o600, flag: 'wx' })
    await writeFile(temporary, '', { mode: 0o600, flag: 'wx' })
    const child = spawn(binary, [`--defaults-file=${config}`, '--protocol=TCP', `--host=${url.hostname}`,
      `--port=${url.port || '3306'}`, `--user=${decodeURIComponent(url.username)}`, '--single-transaction', '--quick',
      '--no-tablespaces', '--hex-blob', `--result-file=${temporary}`, database], { stdio: ['ignore', 'ignore', 'inherit'], windowsHide: true })
    const [code] = await once(child, 'close')
    if (code !== 0 || !(await stat(temporary)).size) throw Error('未生成有效 SQL 备份')
    await rename(temporary, output)
    return output
  } catch (error) {
    throw Error(`备份失败：请安装 MariaDB 11.4 客户端或设置 COLLAB_DUMP_BIN 为 mariadb-dump/mysqldump 路径。${error instanceof Error ? error.message : ''}`)
  } finally {
    await rm(config, { force: true })
    await rm(temporary, { force: true })
  }
}
