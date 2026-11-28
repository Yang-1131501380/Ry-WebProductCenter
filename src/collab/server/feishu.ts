export type FeishuAdapter = {
  exchangeCode(code: string): Promise<string>
  getUserInfo(userAccessToken: string): Promise<{ openId: string; name: string; avatarUrl: string }>
}
export function createFeishuAdapter(config: { appId: string; appSecret: string; redirectUri?: string; fetch?: typeof fetch }): FeishuAdapter {
  const request = config.fetch ?? fetch
  return {
    async exchangeCode(code) {
      const response = await request('https://open.feishu.cn/open-apis/authen/v2/oauth/token', {
        method: 'POST', redirect: 'error', signal: AbortSignal.timeout(10000), headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ grant_type: 'authorization_code', client_id: config.appId, client_secret: config.appSecret, code, redirect_uri: config.redirectUri }),
      })
      if (!response.ok) throw new Error('飞书身份验证失败')
      const data = await response.json() as { code?: number; access_token?: string }
      if (data.code !== 0 || !data.access_token) throw new Error('飞书身份验证失败')
      return data.access_token
    },
    async getUserInfo(token) {
      const response = await request('https://open.feishu.cn/open-apis/authen/v1/user_info', { redirect: 'error', signal: AbortSignal.timeout(10000), headers: { Authorization: `Bearer ${token}` } })
      if (!response.ok) throw new Error('飞书身份验证失败')
      const data = await response.json() as { code?: number; data?: { open_id?: string; name?: string; avatar_url?: string } }
      const user = data.data
      if (data.code !== 0 || !user?.open_id) throw new Error('飞书身份验证失败')
      return { openId: user.open_id, name: user.name || '飞书用户', avatarUrl: user.avatar_url || '' }
    },
  }
}
