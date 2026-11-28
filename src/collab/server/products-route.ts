import type { IncomingMessage, ServerResponse } from 'node:http'
import { json, readRequestBody } from './entry.ts'
import { pool } from './store.ts'
import { ProductInputError, productOptions, readProductInput, saveProduct, validProductId, withProductTransaction } from './products.ts'

function handleProductError(res: ServerResponse, error: unknown) {
  if (error instanceof SyntaxError) return json(res, 400, { error: '产品资料不是有效的 JSON' })
  if (error instanceof ProductInputError) return json(res, error.status, { error: error.message })
  if (error && typeof error === 'object' && 'code' in error && error.code === 'ER_DUP_ENTRY')
    return json(res, 409, { error: '稳定型号标识已存在' })
  throw error
}

export async function productRequest(req: IncomingMessage, res: ServerResponse, route: string) {
  const collection = route === '/api/products'
  if (collection && req.method === 'GET') return json(res, 200, await withProductTransaction(pool, productOptions))
  const id = /^\/api\/products\/([^/]+)$/.exec(route)?.[1]
  const create = collection && req.method === 'POST'
  if (!create && !(id && req.method === 'PUT')) return res.writeHead(405).end()
  if (id && !validProductId(id)) return json(res, 400, { error: '稳定型号标识无效' })
  try {
    const body = await readRequestBody(req, 192 * 1024)
    if (body === null) return res.writeHead(413).end()
    const product = readProductInput(JSON.parse(body.toString('utf8')), id)
    const saved = await withProductTransaction(pool, db => saveProduct(db, product, create))
    return json(res, create ? 201 : 200, saved)
  } catch (error) {
    return handleProductError(res, error)
  }
}
