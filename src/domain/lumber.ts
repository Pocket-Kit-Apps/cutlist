/** First-fit decreasing. A kerf is added before every cut after the first on a board. */

const EPS = 1e-6

export type LinearPiece = {
  id: string
  name: string
  length: number
}

export type BoardCut = {
  id: string
  name: string
  length: number
}

export type PackedBoard = {
  stockLength: number
  cuts: BoardCut[]
  /** Length of the parts on this board. */
  used: number
  /** Kerf consumed between cuts. */
  kerfLoss: number
  /** Leftover after parts and kerf. */
  offcut: number
}

export type LinearResult = {
  boards: PackedBoard[]
  unplaced: LinearPiece[]
}

export function boardFeet(thickness: number, width: number, length: number): number {
  return (thickness * width * length) / 144
}

export function packBoards(parts: LinearPiece[], stockLengths: number[], kerf: number): LinearResult {
  const stocks = stockLengths.filter((length) => length > EPS).sort((a, b) => a - b)
  const pieces = [...parts].sort((a, b) => b.length - a.length)
  const boards: PackedBoard[] = []
  const unplaced: LinearPiece[] = []

  for (const part of pieces) {
    if (part.length <= EPS) {
      unplaced.push(part)
      continue
    }
    const fitting = stocks.filter((length) => length + EPS >= part.length)
    if (fitting.length === 0) {
      unplaced.push(part)
      continue
    }
    let placed = false
    for (const board of boards) {
      const need = board.cuts.length === 0 ? part.length : part.length + kerf
      if (need <= board.offcut + EPS) {
        board.cuts.push({ id: part.id, name: part.name, length: part.length })
        board.used += part.length
        if (board.cuts.length > 1) board.kerfLoss += kerf
        board.offcut = board.stockLength - board.used - board.kerfLoss
        placed = true
        break
      }
    }
    if (placed) continue
    const stockLength = fitting[0] ?? 0
    boards.push({
      stockLength,
      cuts: [{ id: part.id, name: part.name, length: part.length }],
      used: part.length,
      kerfLoss: 0,
      offcut: stockLength - part.length,
    })
  }

  return { boards, unplaced }
}
