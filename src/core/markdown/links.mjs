const cleanUrl = (value) => value.replace(/\\|%5c/gi, '')
const isExternal = (value) => /^(?:https?:)?\/\//i.test(value)

function linkTitle(value, english = false) {
  let url
  try { url = new URL(value, 'https://site.local') } catch { return null }
  if (/(?:^|\.)(?:taobao\.com|tmall\.com)$/i.test(url.hostname)) return english ? 'Taobao purchase link' : '淘宝购买链接'
  if (url.hostname === 'github.com') {
    const repository = url.pathname.match(/^\/[^/]+\/([^/]+?)(?:\.git)?\/?$/)?.[1]
    if (repository) return english ? `${repository} driver source` : `${repository} 驱动源码`
  }
  return null
}

// 正文外链和附件预览共享打开方式；地址路由由各自的模块决定。
export function newTabLink(token, label) {
  token.attrSet('target', '_blank')
  token.attrSet('rel', 'noopener noreferrer')
  if (label) token.attrSet('aria-label', label)
}

export function markdownLinks(md) {
  md.core.ruler.push('external-links', (state) => {
    const english = state.env.locale === 'en'
    const visit = (tokens) => {
      for (const [index, token] of tokens.entries()) {
        if (token.children) visit(token.children)
        if (token.type !== 'link_open') continue
        const label = tokens[index + 1]
        let href = token.attrGet('href') ?? ''
        let repaired = false

        // 自动链接可能将转义域名分成链接与后续文字；修复只作用于真实链接。
        if (/^https?:\/\/github$/i.test(href) && label?.type === 'text' && tokens[index + 2]?.type === 'link_close') {
          const suffix = tokens[index + 3]
          const match = suffix?.type === 'text' && suffix.content.match(/^\\?(\.com\/[^\s<>]+)/i)
          if (match) {
            href += match[1]
            suffix.content = suffix.content.slice(match[0].length)
            repaired = true
          }
        }
        if (/^(?:|\.?\/\.html|\.html)$/.test(href)) {
          href = label?.type === 'text' ? label.content.trim() : ''
          repaired = true
        }
        href = cleanUrl(href)
        if (!isExternal(href)) continue
        const title = linkTitle(href, english)
        token.attrSet('href', href)
        newTabLink(token, title ?? (english ? 'External link, opens in a new tab' : '外部链接，新标签页打开'))
        if (label?.type === 'text' && (repaired || isExternal(label.content)) && title) label.content = title
      }
    }
    visit(state.tokens)
  })
}
