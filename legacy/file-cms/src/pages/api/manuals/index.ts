import type { APIRoute } from 'astro'
import { editorRequest } from '../../../../server/server.mjs'
export const GET: APIRoute = ({ request }) => editorRequest(request)
