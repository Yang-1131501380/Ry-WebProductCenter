import type { APIRoute } from 'astro'
import { collaborationRequest } from '../../../../server/collaboration/routes.mjs'
export const GET: APIRoute = async ({request,params}) => (await collaborationRequest(request,params.route ?? ''))!
export const POST = GET
