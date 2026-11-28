import type { APIRoute } from 'astro'
import { themeRequest } from '../../../server/theme-settings.mjs'
export const GET: APIRoute = ({ request }) => themeRequest(request)
export const POST: APIRoute = GET
