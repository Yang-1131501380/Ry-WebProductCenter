export type SheetFont = {
  bold?: boolean
  italic?: boolean
  color?: string
  fontName?: string
  fontSize?: number
  underline?: boolean
  strike?: boolean
}
export type SheetCell = SheetFont & {
  text: string
  runs?: (SheetFont & { text: string })[]
  background?: string
  alignment?: 'left' | 'center' | 'right'
  verticalAlignment?: 'top' | 'middle' | 'bottom'
  wrap?: boolean
  borders?: { top?: string; right?: string; bottom?: string; left?: string }
}
export type SheetMerge = { top: number; left: number; bottom: number; right: number }
export type PreviewSheet = {
  name: string
  columns: number[]
  hiddenColumns: boolean[]
  rowHeights: number[]
  hiddenRows: boolean[]
  rows: SheetCell[][]
  merges: SheetMerge[]
  formulaNotice: boolean
}
