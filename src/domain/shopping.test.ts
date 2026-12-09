import { describe, expect, it } from 'vitest'
import { buildItem } from './build.ts'
import { createCase, defaultCase } from './defaults.ts'
import { cutListCsv, parseBackup } from './export.ts'
import { defaultMaterials, MAT } from './materials.ts'
import { bandInches } from './parts.ts'
import { buildShoppingList, withOverage } from './shopping.ts'
import type { Part } from './types.ts'

function panel(partial: Partial<Part> & Pick<Part, 'key' | 'length' | 'width'>): Part {
  return {
    itemId: 'i',
    source: 'Item',
    name: partial.name ?? partial.key,
    qty: 1,
    thickness: 0.75,
    materialId: MAT.ply34,
    grainLocked: true,
    band: { front: false, back: false, left: false, right: false },
    ...partial,
  }
}

describe('shopping quantities', () => {
  it('rounds sheets, banding, and hinges up after overage', () => {
    expect(withOverage(2, 0)).toBe(2)
    expect(withOverage(2, 10)).toBe(3)
    expect(withOverage(0, 10)).toBe(0)
    expect(withOverage(11.2, 0)).toBe(12)
  })

  it('buys two sheets for two full panels, and three with 10% overage', () => {
    const parts = [
      panel({ key: 'a', name: 'A', length: 96, width: 48 }),
      panel({ key: 'b', name: 'B', length: 96, width: 48 }),
    ]
    const plain = buildShoppingList({
      parts,
      materials: defaultMaterials(),
      settings: { kerf: 0.125, respectGrain: true, overagePct: 0 },
    })
    const sheets = plain.lines.find((line) => line.id === `sheet:${MAT.ply34}`)
    expect(sheets?.autoQty).toBe(2)
    expect(plain.sheets[0]?.result.wastePercent).toBeCloseTo(0)

    const padded = buildShoppingList({
      parts,
      materials: defaultMaterials(),
      settings: { kerf: 0.125, respectGrain: true, overagePct: 10 },
    })
    expect(padded.lines.find((line) => line.id === `sheet:${MAT.ply34}`)?.qty).toBe(3)
  })

  it('counts hinges, pins, slides, screws, and banding for a base cabinet', () => {
    const item = createCase('base', 'Base')
    item.params = {
      ...defaultCase('base'),
      width: 24,
      height: 34.5,
      depth: 24,
      topStyle: 'full',
      doors: { count: 1, rows: 1, thickness: 0.75, materialId: MAT.ply34 },
      drawers: { ...defaultCase('base').drawers, count: 1, frontHeights: [6], slide: 'side-mount' },
      shelves: { count: 1, adjustable: true, thickness: 0.75 },
    }
    const { parts } = buildItem(item)
    const bandFeet = parts.reduce((sum, part) => sum + bandInches(part), 0) / 12
    const shop = buildShoppingList({
      parts,
      materials: defaultMaterials(),
      settings: { kerf: 0.125, respectGrain: true, overagePct: 0 },
    })
    expect(shop.lines.find((line) => line.id === 'hinge')?.qty).toBe(2)
    expect(shop.lines.find((line) => line.id === 'pin')?.qty).toBe(4)
    expect(shop.lines.find((line) => line.id === 'slide-side')?.qty).toBe(1)
    expect(shop.lines.find((line) => line.id === 'slide-under')).toBeUndefined()
    expect(shop.lines.find((line) => line.id === 'screw')?.qty).toBeGreaterThan(0)
    expect(shop.lines.find((line) => line.id === 'edgeband')?.qty).toBe(Math.ceil(bandFeet - 1e-9))
    expect(shop.total).toBeGreaterThan(0)
    const ply = shop.lines.find((line) => line.materialId === MAT.ply34)
    expect(ply?.unit).toBe('sheet')
    expect(ply?.qty).toBeGreaterThanOrEqual(1)
  })

  it('lets a wide back rotate onto the sheet', () => {
    const back = panel({
      key: 'back',
      name: 'Back',
      length: 30,
      width: 60,
      thickness: 0.25,
      materialId: MAT.ply14,
      grainLocked: false,
    })
    const locked = buildShoppingList({
      parts: [{ ...back, grainLocked: true }],
      materials: defaultMaterials(),
      settings: { kerf: 0, respectGrain: true, overagePct: 0 },
    })
    expect(locked.warnings.some((warning) => warning.includes('does not fit'))).toBe(true)

    const free = buildShoppingList({
      parts: [back],
      materials: defaultMaterials(),
      settings: { kerf: 0, respectGrain: true, overagePct: 0 },
    })
    expect(free.sheets[0]?.result.sheets).toHaveLength(1)
    expect(free.sheets[0]?.result.unplaced).toHaveLength(0)
  })
})

describe('csv and backup', () => {
  it('quotes commas and writes a header', () => {
    const csv = cutListCsv('Example, project', [
      panel({ key: 'side', name: 'Side, left', length: 34.5, width: 24, note: 'Notch 4" high' }),
    ], defaultMaterials())
    expect(csv.startsWith('Project,Item,Part,Qty')).toBe(true)
    expect(csv).toContain('"Example, project"')
    expect(csv).toContain('"Side, left"')
    expect(csv).toContain('34 1/2')
  })

  it('rejects a file that is not a backup', () => {
    expect(parseBackup('nope').ok).toBe(false)
    expect(parseBackup(JSON.stringify({ app: 'other', version: 1 })).ok).toBe(false)
  })
})
