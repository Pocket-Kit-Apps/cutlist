import { describe, expect, it } from 'vitest'
import { boardFeet, packBoards } from './lumber.ts'
import { expandQty, packGuillotine, type NestResult } from './nesting.ts'

function expectPacked(result: NestResult, kerf: number) {
  for (const sheet of result.sheets) {
    for (const part of sheet.placements) {
      expect(part.x).toBeGreaterThanOrEqual(-1e-6)
      expect(part.y).toBeGreaterThanOrEqual(-1e-6)
      expect(part.x + part.w).toBeLessThanOrEqual(sheet.width + 1e-6)
      expect(part.y + part.h).toBeLessThanOrEqual(sheet.height + 1e-6)
    }
    for (let i = 0; i < sheet.placements.length; i++) {
      for (let j = i + 1; j < sheet.placements.length; j++) {
        const a = sheet.placements[i]
        const b = sheet.placements[j]
        if (!a || !b) continue
        const gapX = Math.max(b.x - (a.x + a.w), a.x - (b.x + b.w))
        const gapY = Math.max(b.y - (a.y + a.h), a.y - (b.y + b.h))
        expect(gapX >= kerf - 1e-6 || gapY >= kerf - 1e-6).toBe(true)
      }
    }
  }
}

describe('guillotine sheet packer', () => {
  it('fills one sheet exactly', () => {
    const result = packGuillotine(
      [{ id: 'a', name: 'Panel', grainLength: 96, crossLength: 48, canRotate: false }],
      48,
      96,
      0,
    )
    expect(result.sheets).toHaveLength(1)
    expect(result.unplaced).toHaveLength(0)
    expect(result.wastePercent).toBeCloseTo(0)
    expectPacked(result, 0)
  })

  it('nests four 24 × 48 parts on a 48 × 96 sheet', () => {
    const result = packGuillotine(
      expandQty([{ id: 'q', name: 'Quarter', grainLength: 48, crossLength: 24, canRotate: false, qty: 4 }]),
      48,
      96,
      0,
    )
    expect(result.sheets).toHaveLength(1)
    expect(result.sheets[0]?.placements).toHaveLength(4)
    expect(result.wastePercent).toBeCloseTo(0)
    expectPacked(result, 0)
  })

  it('spends the kerf, so two halves of the sheet do not share it', () => {
    const tight = packGuillotine(
      expandQty([{ id: 'h', name: 'Half', grainLength: 48, crossLength: 48, canRotate: false, qty: 2 }]),
      48,
      96,
      0.125,
    )
    expect(tight.sheets).toHaveLength(2)
    expectPacked(tight, 0.125)

    const loose = packGuillotine(
      expandQty([{ id: 'h', name: 'Half', grainLength: 48, crossLength: 48, canRotate: false, qty: 2 }]),
      48,
      96,
      0,
    )
    expect(loose.sheets).toHaveLength(1)
    expect(loose.wastePercent).toBeCloseTo(0)
  })

  it('keeps a kerf gap on a small sheet', () => {
    const result = packGuillotine(
      expandQty([{ id: 'p', name: 'Strip', grainLength: 5, crossLength: 10, canRotate: false, qty: 2 }]),
      10,
      10,
      1,
    )
    expect(result.sheets).toHaveLength(2)
    expectPacked(result, 1)
    const open = packGuillotine(
      expandQty([{ id: 'p', name: 'Strip', grainLength: 5, crossLength: 10, canRotate: true, qty: 2 }]),
      10,
      10,
      0,
    )
    expect(open.sheets).toHaveLength(1)
  })

  it('refuses to turn grain, and allows it when rotation is on', () => {
    const locked = packGuillotine(
      [{ id: 'g', name: 'Wide', grainLength: 40, crossLength: 80, canRotate: false }],
      48,
      96,
      0,
    )
    expect(locked.sheets).toHaveLength(0)
    expect(locked.unplaced).toHaveLength(1)

    const free = packGuillotine(
      [{ id: 'g', name: 'Wide', grainLength: 40, crossLength: 80, canRotate: true }],
      48,
      96,
      0,
    )
    expect(free.sheets).toHaveLength(1)
    expect(free.sheets[0]?.placements[0]?.rotated).toBe(true)
    expect(free.unplaced).toHaveLength(0)
    expectPacked(free, 0)
  })

  it('reports a part bigger than the sheet', () => {
    const result = packGuillotine(
      [{ id: 'big', name: 'Too big', grainLength: 100, crossLength: 50, canRotate: true }],
      48,
      96,
      0.125,
    )
    expect(result.unplaced.map((part) => part.name)).toEqual(['Too big'])
  })
})

describe('board optimizer', () => {
  it('packs with kerf and prefers the shorter stock', () => {
    const result = packBoards(
      [
        { id: 'a', name: 'A', length: 48 },
        { id: 'b', name: 'B', length: 48 },
        { id: 'c', name: 'C', length: 36 },
      ],
      [96, 120],
      0.125,
    )
    expect(result.unplaced).toHaveLength(0)
    expect(result.boards).toHaveLength(2)
    expect(result.boards.every((board) => board.stockLength === 96)).toBe(true)
    const shared = result.boards.find((board) => board.cuts.length === 2)
    expect(shared?.used).toBeCloseTo(84)
    expect(shared?.offcut).toBeCloseTo(96 - 84 - 0.125)
  })

  it('leaves a part that is longer than every board', () => {
    const result = packBoards([{ id: 'long', name: 'Long', length: 130 }], [96, 120], 0.125)
    expect(result.boards).toHaveLength(0)
    expect(result.unplaced).toHaveLength(1)
  })

  it('calculates board feet from the actual sizes', () => {
    expect(boardFeet(0.75, 3.5, 96)).toBeCloseTo(1.75)
    expect(boardFeet(0.75, 1.5, 96)).toBeCloseTo(0.75)
  })
})
