import { createHash } from 'node:crypto'
import type { PoolConnection, RowDataPacket } from 'mysql2/promise'

export function publishLockName(dbName: string): string {
  return 'collab-publish:' + createHash('sha256').update(dbName).digest('hex').slice(0, 40)
}

export async function acquirePublishLock(db: Pick<PoolConnection, 'query'>): Promise<boolean> {
  const [[{ dbName }]] = await db.query<RowDataPacket[]>('SELECT DATABASE() dbName')
  const [[{ acquired }]] = await db.query<RowDataPacket[]>('SELECT GET_LOCK(?,0) acquired', [publishLockName(String(dbName))])
  return Number(acquired) === 1
}
