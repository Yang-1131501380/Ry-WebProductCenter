import type { IncomingMessage, ServerResponse } from 'node:http'
import { changeTree, TreeError } from './tree.ts'
import { origin } from './entry.ts'

export async function treeRequest(req: IncomingMessage, res: ServerResponse, author: string) {
  if (req.headers.origin !== origin.origin) return res.writeHead(403).end()
  if (req.headers['content-type']?.split(';')[0] !== 'application/json')
    return res.writeHead(415).end()
  const chunks: Buffer[] = []
  let size = 0
  for await (const chunk of req) {
    size += chunk.length
    if (size > 8192) return res.writeHead(413).end()
    chunks.push(chunk)
  }
  try {
    const id = await changeTree(JSON.parse(Buffer.concat(chunks).toString()), author)
    res
      .writeHead(200, { 'Content-Type': 'application/json' })
      .end(JSON.stringify({ chapter_id: id }))
  } catch (e) {
    if (e instanceof SyntaxError) return res.writeHead(400).end('JSON 无效')
    if (e instanceof TreeError)
      return res
        .writeHead(409, { 'Content-Type': 'text/plain; charset=utf-8' })
        .end(e.message)
    throw e
  }
}
