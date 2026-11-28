import { appendVersion } from './history.ts'
import { randomUUID } from 'node:crypto'
import * as Y from 'yjs'
import type { RowDataPacket } from 'mysql2/promise'
import { pool } from './store.ts'

export class TreeError extends Error {}
const uuid = (v: unknown): v is string =>
  typeof v === 'string' &&
  /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(v)
type Node = RowDataPacket & {
  chapter_id: string
  parent_id: string | null
  position: number
}

function destinationParent(value: unknown, nodes: Map<string, Node>): string | null {
  if (value === null) return null
  if (!uuid(value) || !nodes.has(value)) throw new TreeError('目标父章节不存在')
  return value
}

// Positions are zero-based among siblings. A move names an anchor by immutable ID,
// never a stale index. All structure writers take the manual lock before reading.
export async function changeTree(input: Record<string, unknown>, author: string) {
  if (!input || !uuid(input.manual_id)) throw new TreeError('手册无效')
  const { manual_id, action, chapter_id, parent_id, before_id } = input
  const title = typeof input.title === 'string' ? input.title.trim() : ''
  if (
    (action === 'add' || action === 'rename') &&
    (!title || [...title].length > 255)
  )
    throw new TreeError('请输入 1–255 字的标题')
  const db = await pool.getConnection()
  try {
    await db.beginTransaction()
    const [manual] = await db.execute<RowDataPacket[]>(
      'SELECT manual_id FROM collab_manuals WHERE manual_id=? FOR UPDATE',
      [manual_id],
    )
    if (!manual.length) throw new TreeError('手册不存在')
    const [nodes] = await db.execute<Node[]>(
      'SELECT chapter_id,parent_id,position FROM collab_chapters WHERE manual_id=? ORDER BY position,chapter_id',
      [manual_id],
    )
    const byId = new Map(nodes.map((n) => [n.chapter_id, n]))
    const node = uuid(chapter_id) ? byId.get(chapter_id) : undefined
    if (action !== 'add' && !node) throw new TreeError('章节不存在，请刷新目录')
    const siblings = (parent: string | null) =>
      nodes.filter((n) => n.parent_id === parent && n !== node)
    async function renumber(list: Node[]) {
      for (const [i, n] of list.entries())
        if (n.position !== i)
          await db.execute(
            'UPDATE collab_chapters SET position=? WHERE chapter_id=?',
            [i, n.chapter_id],
          )
    }
    let resultId = node?.chapter_id ?? ''
    if (action === 'rename') {
      await db.execute(
        'UPDATE collab_chapters SET title=? WHERE chapter_id=?',
        [title, resultId],
      )
    } else if (action === 'delete') {
      if (nodes.some((n) => n.parent_id === resultId))
        throw new TreeError('请先移走或删除子章节')
      await db.execute(
        'INSERT INTO collab_deleted_chapters (chapter_id) VALUES (?)',
        [resultId],
      )
      await db.execute('DELETE FROM collab_chapters WHERE chapter_id=?', [
        resultId,
      ])
      await renumber(siblings(node!.parent_id))
    } else if (action === 'move' || action === 'add') {
      const parent = destinationParent(parent_id, byId)
      if (node && action === 'add')
        throw new TreeError('新章节由服务端分配标识')
      for (let p = parent; p; p = byId.get(p)!.parent_id)
        if (p === resultId) throw new TreeError('不能移入自身或后代')
      const dest = siblings(parent)
      const index =
        before_id == null
          ? dest.length
          : dest.findIndex((n) => n.chapter_id === before_id)
      if (index < 0) throw new TreeError('目标顺序已变更，请重新选择')
      if (action === 'add') {
        resultId = randomUUID()
        const [used] = await db.execute<RowDataPacket[]>(
          'SELECT chapter_id FROM collab_deleted_chapters WHERE chapter_id=?',
          [resultId],
        )
        if (used.length) throw new TreeError('章节标识冲突，请重试')
        const doc = new Y.Doc()
        const body = Buffer.from(Y.encodeStateAsUpdate(doc))
        doc.destroy()
        await db.execute(
          'INSERT INTO collab_chapters (chapter_id,manual_id,title,parent_id,position,body) VALUES (?,?,?,?,?,?)',
          [resultId, manual_id, title, parent, index, body],
        )
        await appendVersion(db, resultId, 1, body, `新建章节 · ${author.slice(0, 32)}`)
      } else {
        await db.execute(
          'UPDATE collab_chapters SET parent_id=?,position=? WHERE chapter_id=?',
          [parent, index, resultId],
        )
        if (node!.parent_id !== parent)
          await renumber(siblings(node!.parent_id))
      }
      // The inserted/moved row already has its final position.
      dest.splice(index, 0, { chapter_id: resultId, position: index } as Node)
      await renumber(dest)
    } else throw new TreeError('未知目录操作')
    await db.commit()
    return resultId
  } catch (e) {
    await db.rollback()
    throw e
  } finally {
    db.release()
  }
}
