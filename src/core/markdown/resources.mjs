import { newTabLink } from './links.mjs'
import { resourceSource, resourceUnavailable, resourceDownloadUrl, resourceStatusMessage, resourcePlaceholder, resourceDeliveryForPage } from '../content/resource-state.mjs'

// 只负责附件路由与预览：视频留在手册内，其他可预览文件新开标签页。
export function productMarkdown(md, filesByProduct) {
  md.core.ruler.push('product-files', (state) => {
    const slug = state.env.frontmatter?.manualSlug
    const available = new Map((filesByProduct[slug] ?? []).flatMap((file) => (file.links ?? [file.path]).map((link) => [link, file])))
    const seenVideos = new Set()
    const pendingVideos = []
    const output = []
    let depth = 0
    let imageIndex = 0
    const visit = (tokens) => {
      for (const token of tokens) {
        const firstImage = token.type === 'image' && imageIndex++ === 0
        const attr = token.type === 'image' ? 'src' : token.type === 'link_open' ? 'href' : null
        const value = attr && token.attrGet(attr)
        if (slug && value && /^(?:\.\/)?(?:[Aa]ssets\/|\.\.\/)/.test(value)) {
          const encoded = value.replace(/^\.\//, '').split(/[?#]/, 1)[0]
          let relative
          try { relative = decodeURIComponent(encoded) } catch { throw new Error(`${state.env.relativePath}: 资源路径编码无效：${value}`) }
          let file = available.get(relative)
          if (!file) throw new Error(`${state.env.relativePath}: 找不到源附件 ${relative}`)
          file = { ...file, resourceDelivery: resourceDeliveryForPage(file.resourceDelivery, state.env) }
          const unavailable = resourceUnavailable(file.resourceDelivery)
          token.attrSet('data-resource-source', resourceSource(file.source))
          if (file.resourceDelivery) token.attrSet('data-resource-verification', file.resourceDelivery.verification)
          if (token.type === 'image') {
            token.attrSet('src', unavailable ? resourcePlaceholder(file.resourceDelivery, state.env.locale) : resourceDownloadUrl(file) + '?preview=1')
            if (unavailable) {
              token.attrSet('data-resource-unavailable', 'true')
              token.attrSet('title', resourceStatusMessage(file.resourceDelivery, state.env.locale))
            }
            if (file.image) {
              token.attrSet('loading', firstImage ? 'eager' : 'lazy')
              token.attrSet('decoding', 'async')
              token.meta = { ...token.meta, image: file.image }
            }
          } else if (unavailable && !file.preview) {
            token.attrs = (token.attrs ?? []).filter(([name]) => name !== 'href')
            token.attrSet('role', 'link')
            token.attrSet('aria-disabled', 'true')
            token.attrSet('title', resourceStatusMessage(file.resourceDelivery, state.env.locale))
          } else if (file.kind === 'image') {
            token.attrSet('href', resourceDownloadUrl(file) + '?preview=1')
            newTabLink(token)
          } else if (file.kind === 'video') {
            token.attrSet('href', `#video-${file.id}`)
            if (!seenVideos.has(file.id)) { seenVideos.add(file.id); pendingVideos.push({ ...file, url: resourceDownloadUrl(file) }) }
          } else if (file.preview) {
            token.attrSet('href', file.preview)
            newTabLink(token, `${file.filename}，新标签页预览`)
            token.attrSet('title', '预览（新标签页打开）')
          } else {
            token.attrSet('href', resourceDownloadUrl(file))
            newTabLink(token, `${file.filename}，新标签页打开`)
          }
        }
        if (token.children) visit(token.children)
      }
    }
    // 播放器位于当前段落/列表/表格之后，不插入 <p> 或 <a> 内部。
    for (const token of state.tokens) {
      if (token.children) visit(token.children)
      output.push(token)
      depth += token.nesting
      if (depth === 0 && pendingVideos.length) {
        for (const file of pendingVideos.splice(0)) {
          const component = new state.Token('html_block', '', 0)
          component.content = `<div data-manual-video="${md.utils.escapeHtml(JSON.stringify(file))}"></div>\n`
          output.push(component)
        }
      }
    }
    state.tokens = output
  })
  const originalImage = md.renderer.rules.image
  md.renderer.rules.image = (tokens, index, options, env, self) => {
    const token = tokens[index]
    if (token.meta?.image) {
      const { width, height } = token.meta.image
      if (!token.attrGet('width')) {
        token.attrSet('width', String(width))
        token.attrSet('data-intrinsic-size', 'true')
        token.attrJoin('style', `--manual-image-natural-width:${width}px`)
      }
      if (!token.attrGet('height')) token.attrSet('height', String(height))
    }
    if (token.attrGet('src')?.startsWith('/attachments/')) {
      tokens[index].attrSet('alt', self.renderInlineAsText(tokens[index].children ?? [], options, env))
      return self.renderToken(tokens, index, options)
    }
    return originalImage(tokens, index, options, env, self)
  }
}
