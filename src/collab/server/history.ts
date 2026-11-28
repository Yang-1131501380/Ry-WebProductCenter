import * as Y from 'yjs'
import type { PoolConnection, RowDataPacket } from 'mysql2/promise'
import { pool } from './store.ts'

const recent = 'created_at >= UTC_TIMESTAMP(3) - INTERVAL 30 DAY'
const pageSize = 100
const historyDate = "DATE_FORMAT(created_at,'%Y-%m-%dT%H:%i:%s.%fZ')"

type Revision = RowDataPacket & { revision: number; label: string; created_at: string }

export function revisionLabel(label: string) {
  const [event = '', ...authors] = label.split(' · ')
  const author = authors.join('、').trim() || '系统'
  const clean = event.replace(/#\d+|第\s*\d+\s*代/g, '').trim()
  let badge = clean
  if (clean === '协同编辑') badge = ''
  else if (clean === '恢复') badge = '恢复版本'
  else if (clean.includes('重置基线')) badge = '重置基线'
  return { author, badge }
}
export async function migrateHistory() {
  await pool.query(`CREATE TABLE IF NOT EXISTS collab_history (
    revision INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    chapter_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    generation INT UNSIGNED NOT NULL, created_at DATETIME(3) NOT NULL,
    checkpoint BOOLEAN NOT NULL, payload LONGBLOB NOT NULL, label VARCHAR(180) NOT NULL,
    INDEX(chapter_id,revision), INDEX(created_at),
    FOREIGN KEY(chapter_id) REFERENCES collab_chapters(chapter_id) ON DELETE CASCADE
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`)
}
export async function appendVersion(
  db: PoolConnection,
  id: string,
  generation: number,
  body: Buffer,
  label: string,
  before?: Buffer,
) {
  if (before?.equals(body)) return
  const [tail] = await db.execute<RowDataPacket[]>(
    `SELECT checkpoint, generation FROM collab_history
    WHERE chapter_id=? ORDER BY revision DESC LIMIT 32`,
    [id],
  )
  const full =
    !before || !tail.some((r) => r.checkpoint && r.generation === generation)
  const payload = full
    ? body
    : Buffer.from(Y.diffUpdate(body, Y.encodeStateVectorFromUpdate(before!)))
  await db.execute(
    `INSERT INTO collab_history(chapter_id,generation,created_at,checkpoint,payload,label)
    VALUES(?,?,UTC_TIMESTAMP(3),?,?,?)`,
    [id, generation, full, payload, label],
  )
}
export async function versions(id: string, before: number) {
  const [rows] = await pool.execute<(Revision & { generation: number })[]>(
    `SELECT revision,generation,label,${historyDate} AS created_at FROM collab_history
    WHERE chapter_id=? AND ${recent} AND revision<? ORDER BY revision DESC LIMIT ${pageSize + 1}`,
    [id, before],
  )
  return { items: rows.slice(0, pageSize).map(row => ({ ...row, ...revisionLabel(row.label) })), more: rows.length > pageSize }
}

export async function readPreviewVersions(db: PoolConnection, id: string, revision: number) {
  const [rows] = await db.execute<Revision[]>(
    `SELECT revision,label,${historyDate} AS created_at FROM collab_history
    WHERE chapter_id=? AND ${recent} AND revision<=? ORDER BY revision DESC LIMIT 2`,
    [id, revision],
  )
  const [target, previous] = rows
  if (target?.revision !== revision) throw Error('版本已过期，请重新选择')
  return {
    revision,
    created_at: target.created_at,
    author: revisionLabel(target.label).author,
    target: await readVersion(db, id, revision),
    previous: previous ? await readVersion(db, id, previous.revision) : null,
  }
}

export async function readVersion(
  db: PoolConnection,
  id: string,
  revision: number,
) {
  const [parts] = await db.execute<RowDataPacket[]>(
    `SELECT h.payload,h.revision FROM collab_history h
    JOIN collab_history target ON target.chapter_id=h.chapter_id AND target.revision=? AND target.${recent}
    WHERE h.chapter_id=? AND h.revision BETWEEN (SELECT MAX(revision) FROM collab_history
      WHERE chapter_id=? AND checkpoint=1 AND revision<=?) AND target.revision ORDER BY h.revision`,
    [revision, id, id, revision],
  )
  if (!parts.length) throw Error('版本已过期，请重新选择')
  return Buffer.from(Y.mergeUpdates(parts.map((p) => p.payload)))
}
// Promote the first retained delta before deleting its base, even for idle chapters.
export async function pruneHistory() {
  const [ids] = await pool.query<RowDataPacket[]>(
    `SELECT DISTINCT chapter_id FROM collab_history WHERE NOT (${recent})`,
  )
  for (const { chapter_id: id } of ids) {
    const db = await pool.getConnection()
    try {
      await db.beginTransaction()
      await db.execute(
        'SELECT chapter_id FROM collab_chapters WHERE chapter_id=? FOR UPDATE',
        [id],
      )
      const [kept] = await db.execute<RowDataPacket[]>(
        `SELECT revision,checkpoint FROM collab_history WHERE chapter_id=? AND ${recent} ORDER BY revision LIMIT 1`,
        [id],
      )
      const first = kept[0]
      if (first && !first.checkpoint)
        await db.execute(
          'UPDATE collab_history SET checkpoint=1,payload=? WHERE revision=?',
          [await readVersion(db, id, first.revision), first.revision],
        )
      await db.execute(
        'DELETE FROM collab_history WHERE chapter_id=? AND revision<?',
        [id, first?.revision ?? 4294967296],
      )
      await db.commit()
    } catch (e) {
      await db.rollback()
      throw e
    } finally {
      db.release()
    }
  }
}
