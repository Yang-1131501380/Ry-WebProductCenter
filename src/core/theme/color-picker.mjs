// 保留浮点 HSL，避免拖动滑块时反复取整导致颜色跳动。
export function hexToHsl(hex) {
  const [r, g, b] = [1, 3, 5].map(index => parseInt(hex.slice(index, index + 2), 16) / 255)
  const max = Math.max(r, g, b), min = Math.min(r, g, b), delta = max - min
  const l = (max + min) / 2
  let h = 0
  if (delta) {
    h = max === r ? ((g - b) / delta) % 6 : max === g ? (b - r) / delta + 2 : (r - g) / delta + 4
    h = (h * 60 + 360) % 360
  }
  return { h, s: delta ? delta / (1 - Math.abs(2 * l - 1)) * 100 : 0, l: l * 100, a: hex.length === 9 ? parseInt(hex.slice(7, 9), 16) / 255 * 100 : 100 }
}
export function hslToHex({ h, s, l, a = 100 }, alpha = false) {
  s /= 100; l /= 100
  const c = (1 - Math.abs(2 * l - 1)) * s
  const x = c * (1 - Math.abs((h / 60) % 2 - 1)), m = l - c / 2
  const rgb = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x]
  const byte = value => Math.round(value * 255).toString(16).padStart(2, '0')
  return '#' + rgb.map(value => byte(value + m)).join('') + (alpha && a < 100 ? byte(a / 100) : '')
}
