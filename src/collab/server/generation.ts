import { appendVersion } from './history.ts'
import type { RowDataPacket, ResultSetHeader } from 'mysql2'
import type { PoolConnection } from 'mysql2/promise'
import { pool } from './store.ts'

export function chapterRoom(name: string) {
  const match =
    /^([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}):([1-9]\d*)$/.exec(name)
  if (!match || !Number.isSafeInteger(Number(match[2])))
    throw new Error('无效的章节代际')
  return { id: match[1], generation: Number(match[2]) }
}

export async function checkRoom(name: string, withBody = false) {
  const { id, generation } = chapterRoom(name)
  const [rows] = await pool.execute<RowDataPacket[]>(
    `SELECT generation${withBody ? ', body' : ''} FROM collab_chapters WHERE chapter_id=?`,
    [id],
  )
  if (!rows.length) {
    const [deleted] = await pool.execute<RowDataPacket[]>(
      'SELECT chapter_id FROM collab_deleted_chapters WHERE chapter_id=?',
      [id],
    )
    if (deleted.length)
      throw Object.assign(new Error('章节已删除'), {
        reason: 'chapter-deleted',
      })
    throw new Error('章节不存在')
  }
  if (rows[0].generation !== generation)
    throw Object.assign(new Error('章节已回滚'), {
      reason: `stale-generation:${rows[0].generation}`,
    })
  return rows[0]
}

// Ticket 07 calls this inside its history transaction; publish notices only after commit.
export async function replaceChapterGeneration(
  db: PoolConnection,
  id: string,
  expected: number,
  body: Buffer,
  label = '恢复章节',
) {
  const [result] = await db.execute<ResultSetHeader>(
    'UPDATE collab_chapters SET body=?, generation=generation+1 WHERE chapter_id=? AND generation=?',
    [body, id, expected],
  )
  if (!result.affectedRows) throw new Error('章节代际已变化')
  await appendVersion(db, id, expected + 1, body, label)
  return expected + 1
}
