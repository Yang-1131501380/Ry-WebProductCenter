// ---- 相对资源链接改写 ----
const ASSET_TARGET = /^(?:\.\/)?(?:[Aa]ssets\/|\.\.\/)/

function posixJoin(...parts) {
  return parts.join('/').replace(/\/{2,}/g, '/')
}

function splitSuffix(target) {
  const match = target.match(/^([^?#]*)([\s\S]*)$/)
  return { pathPart: match[1], suffix: match[2] }
}

export function resolveRelative(fromDir, target) {
  const { pathPart, suffix } = splitSuffix(target)
  const joined = posixJoin(fromDir, pathPart)
  const segments = []
  for (const segment of joined.split('/')) {
    if (segment === '' || segment === '.') continue
    if (segment === '..') { if (!segments.length) throw new Error(`资源路径越界：${target}`); segments.pop(); continue }
    segments.push(segment)
  }
  return { path: segments.join('/'), suffix }
}

export function relativeTarget(fromDir, toDir) {
  const from = fromDir.split('/').filter(Boolean)
  const to = splitSuffix(toDir).pathPart.split('/').filter(Boolean)
  let common = 0
  while (common < from.length && common < to.length && from[common] === to[common]) common++
  return [...Array(from.length - common).fill('..'), ...to.slice(common)].join('/') || '.'
}

// 逐行改写行内链接/图片与引用定义；跳过围栏代码与行内代码。
export function rewriteLinks(text, { fromDir, toDir, apply = true }) {
  const lines = text.split(/\r?\n/)
  const replacements = []
  let fence = null
  const rewrite = target => {
    if (!ASSET_TARGET.test(target)) return target
    const { path: sourcePath, suffix } = resolveRelative(fromDir, target)
    const next = `${relativeTarget(toDir, sourcePath)}${suffix}`.replace(/^\.\//, '')
    if (apply) replacements.push({ from: target, to: next, sourcePath })
    return next
  }
  for (let index = 0; index < lines.length; index++) {
    const line = lines[index]
    const fenceMatch = line.match(/^\s*(`{3,}|~{3,})/)
    if (fenceMatch) {
      if (!fence) fence = fenceMatch[1][0]
      else if (fenceMatch[1][0] === fence) fence = null
      continue
    }
    if (fence) continue
    lines[index] = rewriteOutsideCode(line, rewrite)
  }
  const rewritten = lines.join('\n')
  const unique = []
  const seen = new Set()
  for (const entry of replacements) {
    const key = `${entry.from}\0${entry.to}`
    if (seen.has(key)) continue
    seen.add(key)
    unique.push(entry)
  }
  return { text: rewritten, replacements: unique }
}

// 行内代码与引用定义之外才改写。
function rewriteOutsideCode(line, rewrite) {
  const definition = line.match(/^(\s{0,3}\[[^\]]+\]:\s*)(<[^>]*>|\S+)([\s\S]*)$/)
  if (definition && !definition[1].includes('`')) {
    const target = definition[2]
    if (target.startsWith('<')) return `${definition[1]}<${rewrite(target.slice(1, -1))}>${definition[3]}`
    return `${definition[1]}${rewrite(target)}${definition[3]}`
  }
  return applyOutsideCodeSpans(line, segment => rewriteInlineTargets(segment, rewrite))
}

function applyOutsideCodeSpans(line, transform) {
  let result = ''
  let cursor = 0
  while (cursor < line.length) {
    const open = line.indexOf('`', cursor)
    if (open < 0) { result += transform(line.slice(cursor)); break }
    let end = open
    while (line[end] === '`') end++
    const tick = line.slice(open, end)
    const close = line.indexOf(tick, end)
    if (close < 0) { result += transform(line.slice(cursor)); break }
    result += transform(line.slice(cursor, open)) + line.slice(open, close + tick.length)
    cursor = close + tick.length
  }
  return result
}

function rewriteInlineTargets(line, rewrite) {
  let result = ''
  let cursor = 0
  while (cursor < line.length) {
    const open = line.indexOf('](', cursor)
    if (open < 0) { result += line.slice(cursor); break }
    result += line.slice(cursor, open + 2)
    let position = open + 2
    while (line[position] === ' ' || line[position] === '\t') { result += line[position]; position++ }
    let target = ''
    if (line[position] === '<') {
      const end = line.indexOf('>', position + 1)
      if (end < 0) { result += line.slice(position); break }
      target = line.slice(position + 1, end)
      result += '<'
      position = end + 1
    } else {
      const start = position
      while (position < line.length && !/\s/.test(line[position]) && line[position] !== ')') position++
      target = line.slice(start, position)
    }
    result += rewrite(target)
    const close = findClosing(line, position)
    if (close < 0) { result += line.slice(position); break }
    result += line.slice(position, close + 1)
    cursor = close + 1
  }
  return result
}

function findClosing(line, from) {
  let quote = null
  for (let index = from; index < line.length; index++) {
    const char = line[index]
    if (quote) { if (char === quote) quote = null; continue }
    if (char === '"' || char === "'") { quote = char; continue }
    if (char === ')') return index
  }
  return -1
}

// 反向改写：把章节相对路径还原成来源手册的相对路径，用于渲染一致性比较。
export function unrewriteLinks(text, { chapterDir, sourceDir }) {
  return rewriteLinks(text, { fromDir: chapterDir, toDir: sourceDir, apply: false }).text
}

// 收集正文中的图片与链接目标，用于改写前后的一致性校验。
export function collectLinkTargets(md, text) {
  const tokens = md.parse(text, {})
  const targets = []
  const visit = children => {
    for (const token of children) {
      const value = token.type === 'image' ? token.attrGet('src') : token.type === 'link_open' ? token.attrGet('href') : null
      if (value) targets.push(value)
      if (token.children) visit(token.children)
    }
  }
  visit(tokens)
  return targets
}
