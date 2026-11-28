import { chapterRoom } from '../server/generation.ts'
import { randomUUID } from 'node:crypto'
import * as Y from 'yjs'
import type { Document, Connection } from '@hocuspocus/server'
import type { RowDataPacket } from 'mysql2'
import { commitBody } from '../server/durable-body.ts'
import { resourceNodeName, inlineResourceName, sameRef, type Ref, type Command } from './model.ts'

export function references(doc: Y.Doc) {
  const matches: Y.XmlElement[] = []
  for (const node of doc.getXmlFragment('body').createTreeWalker(() => true))
    if (node instanceof Y.XmlElement && [resourceNodeName, inlineResourceName].includes(node.nodeName))
      matches.push(node)
  return matches
}
export function readReference(node: Y.XmlElement): Ref {
  const attrs = node.getAttributes() as Ref
  return node.nodeName===inlineResourceName ? {...attrs,kind:'media'} : attrs
}
export async function assertResourceOwner(db, chapterId: string, resourceId: string) {
  const [[row]] = await db.execute(`SELECT r.filename,r.owner_manual_id,c.manual_id FROM collab_resources r
    JOIN collab_chapters c ON c.chapter_id=? WHERE r.resource_id=?`,[chapterId,resourceId])
  if (!row || (row.owner_manual_id && row.owner_manual_id!==row.manual_id)) throw Error('资源未经核验或不属于当前手册')
  return row.filename
}
class Conflict extends Error {
  current: Ref | null
  constructor(current: Ref | null) {
    super('上传期间目标已变化')
    this.current = current
  }
}
export function replaceOne(doc: Y.Doc, c: Command, filename: string) {
  const matches = c.target
    ? references(doc).filter(
        (n) => n.getAttribute('blockId') === c.target!.blockId,
      )
    : []
  if (matches.length > 1 && c.action !== 'insert')
    throw Error('块标识重复，请作为新块插入')
  let node = matches[0]
  if (c.action === 'replace') {
    if (!c.target) throw Error('缺少目标块')
    const current = node ? readReference(node) : null
    if (!sameRef(current, c.expected === undefined ? c.target : c.expected))
      throw new Conflict(current)
  }
  if (c.action === 'insert' || !node) {
    node = new Y.XmlElement(resourceNodeName)
    const body = doc.getXmlFragment('body')
    body.insert(body.length, [node])
    node.setAttribute(
      'blockId',
      c.action === 'replace' ? c.target!.blockId : randomUUID(),
    )
  }
  node.setAttribute('resourceId', c.resourceId)
  node.setAttribute('filename', filename)
  if (node.nodeName===inlineResourceName && c.kind!=='media') throw Error('行内图片只能替换为图片')
  if (node.nodeName===resourceNodeName) node.setAttribute('kind', c.kind)
}
export async function handleReplacement(
  document: Document,
  connection: Pick<Connection, 'sendStateless'>,
  payload: string,
  author: string,
) {
  let requestId = ''
  const reply = (data: object) =>
    connection.sendStateless(
      JSON.stringify({ type: 'resource-result', requestId, ...data }),
    )
  try {
    const c: Command = JSON.parse(payload)
    requestId = c.requestId
    if (
      !/^[0-9a-f-]{36}$/.test(requestId) ||
      !['replace', 'insert'].includes(c.action) ||
      !['media', 'attachment'].includes(c.kind)
    )
      throw Error('无效的替换请求')
    const { id } = chapterRoom(document.name)
    await commitBody(document, async (draft, db) => {
      const [done] = await db.execute<RowDataPacket[]>(
        'SELECT request_id FROM collab_resource_commands WHERE chapter_id=? AND request_id=?',
        [id, requestId],
      )
      if (done.length) return
      replaceOne(draft,c,await assertResourceOwner(db,id,c.resourceId))
      await db.execute('INSERT INTO collab_resource_commands VALUES (?,?)', [
        id,
        requestId,
      ])
    }, author)
    reply({ status: 'ok' })
  } catch (e) {
    if (e instanceof Conflict) reply({ status: 'conflict', current: e.current })
    else
      reply({
        status: 'error',
        message: '资源未应用，请检查连接与已核验资源。',
      })
  }
}
