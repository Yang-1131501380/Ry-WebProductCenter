import type { APIRoute } from 'astro'
import { editorRequest } from '../../../../server/editor/api.mjs'

const handler: APIRoute = async ({ request, params }) => {
  const route = (params as Record<string, string>).route ?? ''
  return (await editorRequest(request, route))!
}
export const GET = handler
export const POST = handler
export const PATCH = handler
export const DELETE = handler
