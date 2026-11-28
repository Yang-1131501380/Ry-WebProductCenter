import { randomBytes } from 'node:crypto'
import { existsSync } from 'node:fs'
import { networkInterfaces } from 'node:os'
import path from 'node:path'
import { projectRoot } from '../shared/filesystem/paths.mjs'
import { desktopAccessToken } from './server/desktop/runtime.mjs'

process.chdir(projectRoot)
process.env.ADMIN_WORKSPACE ??= projectRoot
if (path.resolve(process.env.ADMIN_WORKSPACE) !== path.resolve(projectRoot)) throw new Error('生产后台必须从其构建对应的工作区启动。')
process.env.HOST ??= '0.0.0.0'
process.env.PORT ??= '4321'
if (!existsSync(path.join(projectRoot, 'src/admin/dist/server/entry.mjs'))) throw new Error('请先运行 npm run admin:build。')
process.env.ADMIN_DESKTOP_TOKEN = randomBytes(32).toString('hex')
process.env.ADMIN_DESKTOP_ORIGIN = `http://127.0.0.1:${process.env.PORT}`
const access = desktopAccessToken(process.env.ADMIN_DESKTOP_TOKEN)
await import('./dist/server/entry.mjs')
const hosts = ['127.0.0.1', ...Object.values(networkInterfaces()).flat().filter(item => item?.family === 'IPv4' && !item.internal).map(item => item.address)]
for (const host of hosts) console.log(`LAN 访问链接（仅分享给可信成员）：http://${host}:${process.env.PORT}/desktop/enter?access=${access}`)
