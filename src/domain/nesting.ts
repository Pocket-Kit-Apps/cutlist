/**
 * Guillotine packer, best-short-side fit.
 * Sheet height (usually 96") is the face-grain direction. A locked part keeps
 * `grainLength` on that axis. Kerf is the gap after a cut that does not land
 * on the edge of the free rectangle.
 */

const EPS = 1e-6

export type NestPiece = {
  id: string
  name: string
  grainLength: number
  crossLength: number
  canRotate: boolean
}

export type Placement = {
  id: string
  name: string
  x: number
  y: number
  w: number
  h: number
  rotated: boolean
}

export type PackedSheet = {
  width: number
  height: number
  placements: Placement[]
  wastePercent: number
}

export type NestResult = {
  sheets: PackedSheet[]
  unplaced: NestPiece[]
  wastePercent: number
  partArea: number
}

type FreeRect = { x: number; y: number; w: number; h: number }

type OpenSheet = {
  width: number
  height: number
  placements: Placement[]
  free: FreeRect[]
}

type Orient = { w: number; h: number; rotated: boolean }

function orientations(part: NestPiece): Orient[] {
  const straight: Orient = { w: part.crossLength, h: part.grainLength, rotated: false }
  if (!part.canRotate) return [straight]
  if (Math.abs(part.crossLength - part.grainLength) < EPS) return [straight]
  return [straight, { w: part.grainLength, h: part.crossLength, rotated: true }]
}

function cutGap(span: number, used: number, kerf: number): number {
  return span - used > EPS ? kerf : 0
}

function fits(pw: number, ph: number, rect: FreeRect, kerf: number): boolean {
  if (pw <= EPS || ph <= EPS) return false
  if (pw > rect.w + EPS || ph > rect.h + EPS) return false
  return pw + cutGap(rect.w, pw, kerf) <= rect.w + EPS && ph + cutGap(rect.h, ph, kerf) <= rect.h + EPS
}

function split(rect: FreeRect, pw: number, ph: number, kerf: number): FreeRect[] {
  const gapW = cutGap(rect.w, pw, kerf)
  const gapH = cutGap(rect.h, ph, kerf)
  const remW = rect.w - pw - gapW
  const remH = rect.h - ph - gapH
  const leftovers: FreeRect[] = []
  if (remW > remH) {
    if (remW > EPS) leftovers.push({ x: rect.x + pw + gapW, y: rect.y, w: remW, h: rect.h })
    if (remH > EPS) leftovers.push({ x: rect.x, y: rect.y + ph + gapH, w: pw, h: remH })
  } else {
    if (remH > EPS) leftovers.push({ x: rect.x, y: rect.y + ph + gapH, w: rect.w, h: remH })
    if (remW > EPS) leftovers.push({ x: rect.x + pw + gapW, y: rect.y, w: remW, h: ph })
  }
  return leftovers
}

function tryPlace(sheet: OpenSheet, part: NestPiece, kerf: number): boolean {
  let best: { index: number; ori: Orient; short: number; long: number; y: number; x: number } | null = null
  for (let i = 0; i < sheet.free.length; i++) {
    const rect = sheet.free[i]
    if (!rect) continue
    for (const ori of orientations(part)) {
      if (!fits(ori.w, ori.h, rect, kerf)) continue
      const remW = rect.w - ori.w - cutGap(rect.w, ori.w, kerf)
      const remH = rect.h - ori.h - cutGap(rect.h, ori.h, kerf)
      const short = Math.min(Math.max(remW, 0), Math.max(remH, 0))
      const long = Math.max(remW, remH)
      const tighter =
        !best ||
        short < best.short - EPS ||
        (Math.abs(short - best.short) <= EPS && long < best.long - EPS) ||
        (Math.abs(short - best.short) <= EPS &&
          Math.abs(long - best.long) <= EPS &&
          (rect.y < best.y - EPS || (Math.abs(rect.y - best.y) <= EPS && rect.x < best.x)))
      if (tighter) best = { index: i, ori, short, long, y: rect.y, x: rect.x }
    }
  }
  if (!best) return false
  const rect = sheet.free[best.index]
  if (!rect) return false
  sheet.free.splice(best.index, 1)
  sheet.placements.push({
    id: part.id,
    name: part.name,
    x: rect.x,
    y: rect.y,
    w: best.ori.w,
    h: best.ori.h,
    rotated: best.ori.rotated,
  })
  sheet.free.push(...split(rect, best.ori.w, best.ori.h, kerf))
  return true
}

function wastePercent(placements: Placement[], sheetW: number, sheetH: number): number {
  const used = placements.reduce((sum, p) => sum + p.w * p.h, 0)
  const area = sheetW * sheetH
  if (area <= EPS) return 0
  return (1 - used / area) * 100
}

export function packGuillotine(
  parts: NestPiece[],
  sheetWidth: number,
  sheetHeight: number,
  kerf: number,
): NestResult {
  const pieces = [...parts]
  pieces.sort((a, b) => {
    const ma = Math.max(a.grainLength, a.crossLength)
    const mb = Math.max(b.grainLength, b.crossLength)
    if (Math.abs(mb - ma) > EPS) return mb - ma
    return b.grainLength * b.crossLength - a.grainLength * a.crossLength
  })

  const open: OpenSheet[] = []
  const unplaced: NestPiece[] = []

  for (const part of pieces) {
    if (part.grainLength <= EPS || part.crossLength <= EPS || sheetWidth <= EPS || sheetHeight <= EPS) {
      unplaced.push(part)
      continue
    }
    let placed = false
    for (const sheet of open) {
      if (tryPlace(sheet, part, kerf)) {
        placed = true
        break
      }
    }
    if (placed) continue
    const sheet: OpenSheet = {
      width: sheetWidth,
      height: sheetHeight,
      placements: [],
      free: [{ x: 0, y: 0, w: sheetWidth, h: sheetHeight }],
    }
    if (!tryPlace(sheet, part, kerf)) unplaced.push(part)
    else open.push(sheet)
  }

  let partArea = 0
  const sheets: PackedSheet[] = open.map((sheet) => {
    const area = sheet.placements.reduce((sum, p) => sum + p.w * p.h, 0)
    partArea += area
    return {
      width: sheet.width,
      height: sheet.height,
      placements: sheet.placements,
      wastePercent: wastePercent(sheet.placements, sheet.width, sheet.height),
    }
  })
  const total = sheetWidth * sheetHeight * sheets.length
  return {
    sheets,
    unplaced,
    partArea,
    wastePercent: total <= EPS ? 0 : (1 - partArea / total) * 100,
  }
}

export function expandQty(
  parts: { id: string; name: string; grainLength: number; crossLength: number; canRotate: boolean; qty: number }[],
): NestPiece[] {
  const out: NestPiece[] = []
  for (const part of parts) {
    const qty = Math.max(0, Math.round(part.qty))
    for (let i = 0; i < qty; i++) {
      out.push({
        id: `${part.id}#${i + 1}`,
        name: part.name,
        grainLength: part.grainLength,
        crossLength: part.crossLength,
        canRotate: part.canRotate,
      })
    }
  }
  return out
}
