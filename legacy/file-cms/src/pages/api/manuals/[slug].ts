import type { APIRoute } from 'astro'
import { editorRequest } from '../../../../server/server.mjs'
export const GET: APIRoute = ({ request, params }) => editorRequest(request, params.slug)
export const POST: APIRoute = GET
