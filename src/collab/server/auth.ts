import { createHash, randomBytes } from 'node:crypto'
import type { ResultSetHeader, RowDataPacket } from 'mysql2/promise'
import { pool } from './store.ts'
import type { FeishuAdapter } from './feishu.ts'
export { createFeishuAdapter } from './feishu.ts'

const hash = (value: string) => createHash('sha256').update(value).digest('hex')
const randomToken = () => randomBytes(32).toString('base64url')
const sevenDays = 7 * 24 * 60 * 60 * 1000
const thirtyDays = 30 * 24 * 60 * 60 * 1000
export type AuthUser = Readonly<{ openId: string; appId: string; name: string; avatarUrl: string }>
export type SessionUser = AuthUser & Readonly<{ sessionId: string; sessionHash: string }>
type Clock = { now?: () => Date }
export async function migrateAuth() {
  await pool.query(`CREATE TABLE IF NOT EXISTS collab_users (
    open_id VARCHAR(128) CHARACTER SET ascii COLLATE ascii_bin PRIMARY KEY,
    app_id VARCHAR(128) NOT NULL, name VARCHAR(255) NOT NULL, avatar_url TEXT NOT NULL,
    updated_at DATETIME(3) NOT NULL
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`)
  await pool.query(`CREATE TABLE IF NOT EXISTS collab_oauth_states (
    state_hash CHAR(64) CHARACTER SET ascii COLLATE ascii_bin PRIMARY KEY,
    expires_at DATETIME(3) NOT NULL, consumed_at DATETIME(3), INDEX idx_oauth_expiry(expires_at)
  ) ENGINE=InnoDB`)
  await pool.query(`CREATE TABLE IF NOT EXISTS collab_sessions (
    session_hash CHAR(64) CHARACTER SET ascii COLLATE ascii_bin PRIMARY KEY,
    open_id VARCHAR(128) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    created_at DATETIME(3) NOT NULL, last_seen_at DATETIME(3) NOT NULL,
    expires_at DATETIME(3) NOT NULL, absolute_expires_at DATETIME(3) NOT NULL,
    revoked_at DATETIME(3), INDEX idx_sessions_user(open_id, revoked_at), INDEX idx_sessions_expiry(expires_at)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`)
}
export async function createOAuthState({ now = () => new Date() }: Clock = {}) {
  const state = randomToken()
  const stateHash = hash(state)
  const expiresAt = new Date(now().getTime() + 600_000)
  await pool.execute('INSERT INTO collab_oauth_states(state_hash,expires_at) VALUES(?,?)', [stateHash, expiresAt])
  return { state, stateHash, expiresAt }
}
export async function consumeOAuthState(state: string, cookieHash: string, { now = () => new Date() }: Clock = {}) {
  if (!/^[\w-]{43}$/.test(state)) return false
  const stateHash = hash(state)
  if (stateHash !== cookieHash) return false
  const at = now()
  const [result] = await pool.execute<ResultSetHeader>(
    'UPDATE collab_oauth_states SET consumed_at=? WHERE state_hash=? AND consumed_at IS NULL AND expires_at>?',
    [at, stateHash, at],
  )
  return result.affectedRows === 1
}
export async function createSession(user: AuthUser, { now = () => new Date() }: Clock = {}) {
  const id = randomToken(), created = now(), absolute = new Date(created.getTime() + thirtyDays)
  await pool.execute('INSERT INTO collab_users(open_id,app_id,name,avatar_url,updated_at) VALUES(?,?,?,?,?) ON DUPLICATE KEY UPDATE app_id=VALUES(app_id),name=VALUES(name),avatar_url=VALUES(avatar_url),updated_at=VALUES(updated_at)', [user.openId, user.appId, user.name, user.avatarUrl, created])
  await pool.execute('INSERT INTO collab_sessions(session_hash,open_id,created_at,last_seen_at,expires_at,absolute_expires_at) VALUES(?,?,?,?,?,?)', [hash(id), user.openId, created, created, new Date(Math.min(created.getTime() + sevenDays, absolute.getTime())), absolute])
  return id
}
export async function authenticateSession(id: string, { now = () => new Date() }: Clock = {}): Promise<SessionUser | null> {
  if (!/^[\w-]{43}$/.test(id)) return null
  const at = now(), digest = hash(id)
  const [result] = await pool.execute<ResultSetHeader>(`UPDATE collab_sessions s JOIN collab_users u ON u.open_id=s.open_id
    SET s.last_seen_at=GREATEST(s.last_seen_at,?), s.expires_at=GREATEST(s.expires_at,LEAST(DATE_ADD(?, INTERVAL 7 DAY),s.absolute_expires_at))
    WHERE s.session_hash=? AND s.revoked_at IS NULL AND s.expires_at>?`, [at, at, digest, at])
  if (result.affectedRows !== 1) return null
  const [rows] = await pool.execute<RowDataPacket[]>('SELECT s.open_id,s.session_hash,u.app_id,u.name,u.avatar_url FROM collab_sessions s JOIN collab_users u ON u.open_id=s.open_id WHERE s.session_hash=? AND s.revoked_at IS NULL', [digest])
  const row = rows[0]
  return row ? Object.freeze({ openId: row.open_id, appId: row.app_id, name: row.name, avatarUrl: row.avatar_url, sessionId: id, sessionHash: digest }) : null
}
export async function revokeSession(id: string, { now = () => new Date() }: Clock = {}) {
  const [result] = await pool.execute<ResultSetHeader>('UPDATE collab_sessions SET revoked_at=? WHERE session_hash=? AND revoked_at IS NULL', [now(), hash(id)])
  return result.affectedRows === 1
}
export async function revokeUser(openId: string, { now = () => new Date() }: Clock = {}) {
  const [result] = await pool.execute<ResultSetHeader>('UPDATE collab_sessions SET revoked_at=? WHERE open_id=? AND revoked_at IS NULL', [now(), openId])
  return result.affectedRows
}
export async function completeFeishuLogin(code: string, appId: string, adapter: FeishuAdapter, options: Clock = {}) {
  if (!code) throw new Error('登录参数无效')
  const token = await adapter.exchangeCode(code)
  const user = await adapter.getUserInfo(token)
  return createSession({ ...user, appId }, options)
}
export const sessionDigest = hash
