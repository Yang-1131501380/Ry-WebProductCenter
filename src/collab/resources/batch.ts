import { randomUUID } from 'node:crypto'
import type { Hocuspocus } from '@hocuspocus/server'
import type { RowDataPacket } from 'mysql2/promise'
import * as Y from 'yjs'
import { chapters, pool } from '../server/store.ts'
import { checkRoom } from '../server/generation.ts'
import { commitBody } from '../server/durable-body.ts'
import { references, replaceOne, readReference, assertResourceOwner } from './replace.ts'
import { resource } from './storage.ts'
import {
  sameRef,
  type BatchChapter,
  type BatchResult,
  type Ref,
} from './model.ts'

export async function migrateBatches() {
  await pool.query(`CREATE TABLE IF NOT EXISTS collab_resource_batches (
    batch_id CHAR(36) PRIMARY KEY, origin_room VARCHAR(64) NOT NULL, scope_json LONGTEXT NOT NULL,
    replacement CHAR(36), kind VARCHAR(16)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`)
  await pool.query(`CREATE TABLE IF NOT EXISTS collab_resource_batch_done (
    batch_id CHAR(36) NOT NULL, chapter_id CHAR(36) NOT NULL, PRIMARY KEY(batch_id,chapter_id),
    FOREIGN KEY(batch_id) REFERENCES collab_resource_batches(batch_id)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`)
}

async function review(engine: Hocuspocus, origin: string, target: Ref, manualId?: unknown) {
  if (manualId !== undefined && (typeof manualId !== 'string' || !/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(manualId)))
    throw Error('手册标识无效')
  await resource(target.resourceId)
  const scope: BatchChapter[] = []
  for (const row of await chapters(typeof manualId === 'string' ? manualId : undefined)) {
    const draft = new Y.Doc()
    try {
      const room = `${row.chapter_id}:${row.generation}`
      Y.applyUpdate(draft, (await checkRoom(room, true)).body)
      const live = engine.documents.get(room)
      if (live) Y.applyUpdate(draft, Y.encodeStateAsUpdate(live))
      const refs = references(draft)
        .map(readReference)
        .filter((r) => r.resourceId === target.resourceId)
      if (refs.length)
        scope.push({
          chapterId: row.chapter_id,
          room,
          manual: row.manual_title,
          language: row.language,
          title: row.title,
          refs,
        })
    } finally {
      draft.destroy()
    }
  }
  if (
    !scope.some(
      (c) => c.room === origin && c.refs.some((r) => sameRef(r, target)),
    )
  )
    throw Error('当前位置已变化，请重新选择资源')
  const batchId = randomUUID()
  await pool.execute(
    'INSERT INTO collab_resource_batches(batch_id,origin_room,scope_json) VALUES(?,?,?)',
    [batchId, origin, JSON.stringify(scope)],
  )
  return { status: 'review', batchId, scope }
}

async function completedChapters(batchId: string) {
  const [rows] = await pool.execute<RowDataPacket[]>(
    'SELECT chapter_id FROM collab_resource_batch_done WHERE batch_id=?',
    [batchId],
  )
  return new Set(rows.map((row) => row.chapter_id as string))
}

export class UnknownBatch extends Error {}

async function confirmedPlan(batchId: string) {
  const [[plan]] = await pool.execute<RowDataPacket[]>(
    `SELECT scope_json,replacement,kind FROM collab_resource_batches
     WHERE batch_id=? AND replacement IS NOT NULL`,
    [batchId],
  )
  if (!plan) throw new UnknownBatch('批次不存在或尚未确认')
  return {
    scope: JSON.parse(plan.scope_json) as BatchChapter[],
    id: String(plan.replacement),
    kind: plan.kind as Ref['kind'],
  }
}

// Recovery accepts only the persisted batch ID, never replacement data or a new scope.
export async function readBatch(
  engine: Hocuspocus,
  batchId: string,
  retry: boolean,
  author: string,
) {
  const { scope, id, kind } = await confirmedPlan(batchId)
  const verified = await resource(id)
  const completed = await completedChapters(batchId)
  const results: BatchResult[] = []
  for (const chapter of scope) {
    const { chapterId } = chapter
    try {
      if (!completed.has(chapterId)) {
        await checkRoom(chapter.room)
        if (!retry) {
          results.push({ chapterId, done: false, reason: '尚未完成' })
          continue
        }
        const peer = await engine.openDirectConnection(chapter.room)
        try {
          await commitBody(peer.document!, async (draft, db) => {
            const [existing] = await db.execute<RowDataPacket[]>(
              'SELECT chapter_id FROM collab_resource_batch_done WHERE batch_id=? AND chapter_id=?',
              [batchId, chapterId],
            )
            if (existing.length) return
            await assertResourceOwner(db,chapterId,id)
            for (const target of chapter.refs)
              replaceOne(
                draft,
                {
                  requestId: batchId,
                  resourceId: id,
                  kind,
                  target,
                  action: 'replace',
                },
                verified.filename,
              )
            await db.execute(
              'INSERT INTO collab_resource_batch_done VALUES(?,?)',
              [batchId, chapterId],
            )
          }, author)
        } finally {
          await peer.disconnect({ unloadImmediately: false })
        }
      }
      results.push({ chapterId, done: true })
    } catch (error) {
      let reason =
        error instanceof Error && error.message === '上传期间目标已变化'
          ? '清单中的引用已变化'
          : '章节保存失败，可重试'
      try {
        await checkRoom(chapter.room)
      } catch (e) {
        if (
          e instanceof Error &&
          ['章节已删除', '章节不存在', '章节已回滚'].includes(e.message)
        )
          reason = e.message
      }
      results.push({
        chapterId,
        done: false,
        reason,
      })
    }
  }
  // A disconnect or lost commit acknowledgement does not undo a committed chapter.
  const saved = await completedChapters(batchId)
  return {
    status: 'batch-result',
    batchId,
    scope,
    replacement: verified.filename,
    results: results.map((r) =>
      saved.has(r.chapterId) ? { chapterId: r.chapterId, done: true } : r,
    ),
  }
}

async function confirm(
  engine: Hocuspocus,
  origin: string,
  batchId: string,
  id: string,
  kind: Ref['kind'],
  author: string,
) {
  if (!['media', 'attachment'].includes(kind)) throw Error('资源类型无效')
  await resource(id)
  await pool.execute(
    `UPDATE collab_resource_batches SET replacement=?, kind=?
    WHERE batch_id=? AND origin_room=? AND replacement IS NULL`,
    [id, kind, batchId, origin],
  )
  const [[match]] = await pool.execute<RowDataPacket[]>(
    `SELECT batch_id FROM collab_resource_batches
    WHERE batch_id=? AND origin_room=? AND replacement=? AND kind=?`,
    [batchId, origin, id, kind],
  )
  if (!match) throw Error('确认范围与批次不匹配')
  return readBatch(engine, batchId, true, author)
}

export async function batchRequest(
  engine: Hocuspocus,
  origin: string,
  payload: string,
  author: string,
) {
  let requestId = ''
  try {
    const c = JSON.parse(payload)
    requestId = c.requestId
    const result =
      c.action === 'review'
        ? await review(engine, origin, c.target, c.manualId)
        : c.action === 'confirm'
          ? await confirm(engine, origin, c.batchId, c.resourceId, c.kind, author)
          : { status: 'error', message: '未知批次操作' }
    return JSON.stringify({ type: 'resource-result', requestId, ...result })
  } catch {
    return JSON.stringify({
      type: 'resource-result',
      requestId,
      status: 'error',
      message: '无法读取或执行该批次，请检查连接及资源状态。',
    })
  }
}
