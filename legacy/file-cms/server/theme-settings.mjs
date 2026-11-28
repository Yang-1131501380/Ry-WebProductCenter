import { principal, permission } from './collaboration/auth.mjs'
import { closeSync, existsSync, mkdirSync, openSync, renameSync, unlinkSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { randomUUID } from 'node:crypto'
import { safePath } from '../../shared/filesystem/resource-files.mjs'
import { validateColors } from '../../shared/theme/colors.mjs'
import { validateAppearance } from '../../shared/theme/appearance.mjs'
import { MODEL_THEME_FILE, readThemeSettings } from '../../shared/theme/read.mjs'
export { readThemeSettings } from '../../shared/theme/read.mjs'
import { workspaceRoot } from './manuals.mjs'

class ThemeError extends Error {
  constructor(message, status = 400) { super(message); this.status = status }
}
const configPath = root => safePath(root, 'content/model/legacy/colors.json', { optional: true })
export function saveThemeSettings(root, data) {
  if (existsSync(safePath(root, MODEL_THEME_FILE, { optional: true }))) throw new ThemeError('正式主题由 content/model/site.json 管理，兼容主题入口只提供读取。', 409)
  if (!data || typeof data.version !== 'string') throw new ThemeError('保存请求缺少设置版本，请重新载入。')
  if (Object.keys(data).some(key => !['colors', 'appearance', 'version'].includes(key))) throw new ThemeError('主题设置包含未知字段。')
  const colors = validateColors(data.colors)
  const submittedAppearance = Object.hasOwn(data, 'appearance') ? validateAppearance(data.appearance) : null
  const filename = configPath(root)
  mkdirSync(path.dirname(filename), { recursive: true })
  const lockfile = safePath(root, 'content/model/legacy/colors.json.lock', { optional: true })
  let lock
  try { lock = openSync(lockfile, 'wx') }
  catch (error) { if (error.code === 'EEXIST') throw new ThemeError('主题设置正在保存，请稍后重试。', 409); throw error }
  const temporary = path.join(path.dirname(filename), `.colors-${randomUUID()}.tmp`)
  try {
    const current = readThemeSettings(root)
    if (current.version !== data.version) throw new ThemeError('主题设置已在其他地方修改。请保留当前修改，再重新载入。', 409)
    const settings = { schemaVersion: 2, colors, appearance: submittedAppearance ?? current.appearance }
    writeFileSync(temporary, JSON.stringify(settings, null, 2) + '\n', { flag: 'wx' })
    renameSync(temporary, filename)
    return readThemeSettings(root)
  } finally {
    if (existsSync(temporary)) unlinkSync(temporary)
    closeSync(lock)
    unlinkSync(lockfile)
  }
}
export async function themeRequest(request) {
  try {
    const user = principal()
    if(user) permission(user, request.method === 'POST' ? 'admin' : 'read')
    const root = workspaceRoot()
    if (request.method === 'GET') return Response.json(readThemeSettings(root), { headers: { 'cache-control': 'no-store' } })
    throw new ThemeError('兼容主题入口只提供读取。', 405)
  } catch (error) {
    return Response.json({ error: error instanceof Error ? error.message : '主题设置操作失败。' }, { status: error.status ?? 400 })
  }
}
