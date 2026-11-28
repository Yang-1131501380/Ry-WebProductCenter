// The address input accepts a URL/path, while the editor adds Markdown syntax.
// Inspect only the outer syntax: parentheses and spaces inside filenames are valid.
export function linkAddressError(value) {
  const address = String(value ?? '').trim()
  let readable = address
  try { readable = decodeURIComponent(address) } catch { /* Local-path validation reports invalid escaping. */ }
  if (/^!?\[[\s\S]*\]\([\s\S]*\)$/.test(readable) || /^(?:\.\/)?\(\s*(?:\.\/)?(?:[Aa]ssets\/|\.\.\/)/i.test(readable) || /^<\s*(?:\.\/)?(?:[Aa]ssets\/|\.\.\/)/i.test(readable)) {
    return '链接地址只填写路径或 URL，请去掉 Markdown 写法和外围括号。'
  }
  return null
}
