import { appendVersion } from './history.ts'
import { chapterRoom, checkRoom } from './generation.ts'
import * as Y from 'yjs'
import type { Document } from '@hocuspocus/server'
import type { RowDataPacket, PoolConnection } from 'mysql2/promise'
import { pool } from './store.ts'

// Frames, checkpoints and server commands share one FIFO per chapter. A frame
// already inside Hocuspocus finishes before a server command inspects its target.
const tails = new Map<string, Promise<void>>()
export async function acquire(id: string) {
  const before = tails.get(id)
  let unlock!: () => void
  const tail = new Promise<void>((r) => {
    unlock = r
  })
  tails.set(id, tail)
  await before
  return () => {
    unlock()
    if (tails.get(id) === tail) tails.delete(id)
  }
}
const releases = new WeakMap<object, () => void>()
export const frameGate = {
  async beforeHandleMessage({
    documentName,
    connection,
  }: {
    documentName: string
    connection: object
  }) {
    const release = await acquire(chapterRoom(documentName).id)
    try {
      await checkRoom(documentName)
      releases.set(connection, release)
    } catch (error) {
      release()
      throw error
    }
  },
  async afterHandleMessage({ connection }: { connection: object }) {
    releases.get(connection)?.()
    releases.delete(connection)
  },
}
// Hooks for server-authored edits: lock SQL row, merge disk + live, run the
// mutation against a detached document, then publish only after COMMIT.
export class ObsoleteRoom extends Error {}
const authors = new WeakMap<Document, Set<string>>()
export function noteAuthor(doc: Document, name: string) {
  const names = authors.get(doc) ?? new Set<string>()
  if (names.size < 10) names.add(name.slice(0, 32))
  authors.set(doc, names)
}
export async function commitBody(
  live: Document,
  edit?: (draft: Y.Doc, db: PoolConnection) => void | Promise<void>,
  author?: string,
) {
  const { id, generation } = chapterRoom(live.name)
  const release = await acquire(id),
    draft = new Y.Doc()
  try {
    const db = await pool.getConnection()
    try {
      await db.beginTransaction()
      const [rows] = await db.execute<RowDataPacket[]>(
        'SELECT body FROM collab_chapters WHERE chapter_id=? AND generation=? FOR UPDATE',
        [id, generation],
      )
      if (!rows.length) throw new ObsoleteRoom('章节不存在或已回滚')
      Y.applyUpdate(draft, rows[0].body)
      Y.applyUpdate(draft, Y.encodeStateAsUpdate(live))
      await edit?.(draft, db)
      const delta = Y.encodeStateAsUpdate(draft, Y.encodeStateVector(live))
      const body = Buffer.from(Y.encodeStateAsUpdate(draft))
      await appendVersion(
        db,
        id,
        generation,
        body,
        [edit ? '资源编辑' : '协同编辑', ...new Set([...(authors.get(live) ?? []), ...(author ? [author.slice(0, 32)] : [])])]
          .join(' · ')
          .slice(0, 170),
        rows[0].body,
      )
      await db.execute(
        'UPDATE collab_chapters SET body=? WHERE chapter_id=? AND generation=?',
        [body, id, generation],
      )
      await db.commit()
      authors.delete(live)
      Y.applyUpdate(live, delta)
      live.broadcastStateless(
        JSON.stringify({
          type: 'committed',
          snapshot: Buffer.from(Y.encodeSnapshot(Y.snapshot(draft))).toString(
            'base64',
          ),
        }),
      )
    } catch (e) {
      await db.rollback()
      throw e
    } finally {
      db.release()
    }
  } finally {
    draft.destroy()
    release()
  }
}
