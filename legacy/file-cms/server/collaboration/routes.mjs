import { principal, permission } from './auth.mjs'
import { errorResponse, fail } from './state.mjs'

export function collaborationRequest(request, route) {
  try {
    const user = permission(principal())
    if (route !== 'me' || request.method !== 'GET') fail('NOT_FOUND', '接口不存在。', 404)
    return Response.json({ id: user.id, login: user.login, csrf: user.csrf, permissions: user.permissions })
  } catch (error) { return errorResponse(error) }
}
