import { describe, expect, it } from 'vitest'
import { buildDrawerBox, buildItem, suggestSlide } from './build.ts'
import { createCase, createCustom, defaultCase, defaultDrawer } from './defaults.ts'
import { MAT } from './materials.ts'
import { applyOverrides, bandInches, blumOutsideWidth } from './parts.ts'
import type { Part } from './types.ts'

function find(parts: Part[], key: string): Part {
  const part = parts.find((candidate) => candidate.key === key)
  if (!part) throw new Error(`missing part ${key}`)
  return part
}

function baseCabinet(tweak: (params: ReturnType<typeof defaultCase>) => void) {
  const item = createCase('base', 'Base')
  item.params = defaultCase('base')
  item.params.doors.count = 0
  item.params.drawers.count = 0
  item.params.topStyle = 'full'
  tweak(item.params)
  return item
}

describe('frameless case parts', () => {
  it('sizes a 24 × 34 1/2 base with sides full height', () => {
    const item = baseCabinet((params) => {
      params.width = 24
      params.height = 34.5
      params.depth = 24
      params.thickness = 0.75
      params.toeKick = { enabled: true, height: 4, setback: 3 }
      params.back = { kind: 'inset', thickness: 0.25, rabbet: 0.25 }
      params.shelves = { count: 1, adjustable: true, thickness: 0.75 }
      params.shelfClearance = 1 / 16
    })
    const { parts, warnings } = buildItem(item)
    expect(warnings).toEqual([])

    const side = find(parts, 'side')
    expect(side.qty).toBe(2)
    expect(side.length).toBeCloseTo(34.5)
    expect(side.width).toBeCloseTo(24)
    expect(side.note).toContain('Notch')

    const bottom = find(parts, 'bottom')
    expect(bottom.length).toBeCloseTo(22.5)
    expect(bottom.width).toBeCloseTo(21)

    const top = find(parts, 'top')
    expect(top.length).toBeCloseTo(22.5)
    expect(top.width).toBeCloseTo(24)

    const shelf = find(parts, 'shelf')
    expect(shelf.length).toBeCloseTo(22.375)
    expect(shelf.width).toBeCloseTo(23.75)
    expect(shelf.hardware?.pins).toBe(4)

    const back = find(parts, 'back')
    expect(back.length).toBeCloseTo(29.5)
    expect(back.width).toBeCloseTo(23)
    expect(back.thickness).toBeCloseTo(0.25)
    expect(back.grainLocked).toBe(false)

    const toe = find(parts, 'toe-kick')
    expect(toe.length).toBeCloseTo(22.5)
    expect(toe.width).toBeCloseTo(4)

    const band = parts.reduce((sum, part) => sum + bandInches(part), 0)
    expect(band).toBeCloseTo(136.375)
    const screws = parts.reduce((sum, part) => sum + (part.hardware?.screws ?? 0) * part.qty, 0)
    expect(screws).toBe(20)
  })

  it('puts the top and bottom full width and shortens the sides', () => {
    const item = baseCabinet((params) => {
      params.joinery = 'horizontals-full-width'
      params.width = 24
      params.height = 34.5
      params.depth = 24
    })
    const { parts } = buildItem(item)
    expect(find(parts, 'side').length).toBeCloseTo(29)
    expect(find(parts, 'side').note ?? '').not.toContain('Notch')
    expect(find(parts, 'top').length).toBeCloseTo(24)
    expect(find(parts, 'bottom').length).toBeCloseTo(24)
    expect(find(parts, 'bottom').width).toBeCloseTo(21)
    expect(find(parts, 'shelf').length).toBeCloseTo(22.375)
    expect(find(parts, 'back').length).toBeCloseTo(29.5)
  })

  it('sizes a wall cabinet, its doors, and two hinges each', () => {
    const item = createCase('wall', 'Wall')
    item.params = {
      ...defaultCase('wall'),
      width: 30,
      height: 30,
      depth: 12,
      thickness: 0.75,
      topStyle: 'full',
      shelves: { count: 1, adjustable: true, thickness: 0.75 },
      shelfClearance: 1 / 16,
      reveal: 0.125,
      doors: { count: 2, rows: 1, thickness: 0.75, materialId: MAT.ply34 },
      back: { kind: 'inset', thickness: 0.25, rabbet: 0.25 },
    }
    const { parts } = buildItem(item)
    expect(find(parts, 'side').length).toBeCloseTo(30)
    expect(find(parts, 'bottom').length).toBeCloseTo(28.5)
    expect(find(parts, 'bottom').width).toBeCloseTo(12)
    expect(find(parts, 'shelf').length).toBeCloseTo(28.375)
    expect(find(parts, 'shelf').width).toBeCloseTo(11.75)
    expect(find(parts, 'back').length).toBeCloseTo(29)
    expect(find(parts, 'back').width).toBeCloseTo(29)
    const door = find(parts, 'door')
    expect(door.qty).toBe(2)
    expect(door.length).toBeCloseTo(29.75)
    expect(door.width).toBeCloseTo(14.8125)
    expect(door.hardware?.hinges).toBe(2)
    expect(parts.some((part) => part.key === 'toe-kick')).toBe(false)
  })

  it('uses 2 hinges at 40 inches and 3 above that', () => {
    const at40 = createCase('wall', 'At 40')
    at40.params = {
      ...defaultCase('wall'),
      height: 40.25,
      doors: { count: 1, rows: 1, thickness: 0.75, materialId: MAT.ply34 },
      shelves: { count: 0, adjustable: true, thickness: 0.75 },
    }
    expect(find(buildItem(at40).parts, 'door').hardware?.hinges).toBe(2)

    const over = createCase('wall', 'Over 40')
    over.params = {
      ...at40.params,
      height: 40.3125,
    }
    expect(find(buildItem(over).parts, 'door').length).toBeCloseTo(40.0625)
    expect(find(buildItem(over).parts, 'door').hardware?.hinges).toBe(3)
  })

  it('stacks a drawer over two doors and builds the box', () => {
    const item = createCase('base', 'Sink')
    item.params = {
      ...defaultCase('base'),
      width: 36,
      height: 34.5,
      depth: 24,
      topStyle: 'stretchers',
      doors: { count: 2, rows: 1, thickness: 0.75, materialId: MAT.ply34 },
      drawers: { ...defaultCase('base').drawers, count: 1, frontHeights: [6], slide: 'side-mount' },
      shelves: { count: 0, adjustable: true, thickness: 0.75 },
    }
    const { parts, warnings } = buildItem(item)
    expect(warnings).toEqual([])
    const front = find(parts, 'drawer-1-front')
    expect(front.length).toBeCloseTo(6)
    expect(front.width).toBeCloseTo(35.75)
    const door = find(parts, 'door')
    expect(door.length).toBeCloseTo(24.125)
    expect(door.width).toBeCloseTo(17.8125)
    expect(find(parts, 'drawer-1-side').length).toBeCloseTo(22)
    expect(find(parts, 'drawer-1-side').width).toBeCloseTo(5)
    expect(find(parts, 'drawer-1-side').qty).toBe(2)
    expect(find(parts, 'drawer-1-end').length).toBeCloseTo(32.5)
    const bottom = find(parts, 'drawer-1-bottom')
    expect(bottom.length).toBeCloseTo(33)
    expect(bottom.width).toBeCloseTo(21.5)
    expect(bottom.hardware?.sidePairs).toBe(1)
    expect(find(parts, 'stretcher-front').width).toBeCloseTo(4)
    expect(parts.some((part) => part.key === 'top')).toBe(false)
  })

  it('keeps fixed shelves at the full interior width', () => {
    const item = createCase('bookshelf', 'Books')
    item.params = {
      ...defaultCase('bookshelf'),
      width: 30,
      height: 48,
      depth: 12,
      back: { kind: 'none' },
      shelves: { count: 3, adjustable: false, thickness: 0.75 },
      doors: { count: 2, rows: 1, thickness: 0.75, materialId: MAT.ply34 },
    }
    const { parts } = buildItem(item)
    const shelf = find(parts, 'shelf')
    expect(shelf.qty).toBe(3)
    expect(shelf.length).toBeCloseTo(28.5)
    expect(shelf.width).toBeCloseTo(12)
    expect(shelf.hardware?.pins).toBeUndefined()
    expect(shelf.hardware?.screws).toBe(8)
    expect(parts.some((part) => part.key === 'door')).toBe(false)
  })

  it('warns when the box is narrower than the sides', () => {
    const item = baseCabinet((params) => {
      params.width = 1
    })
    const { parts, warnings } = buildItem(item)
    expect(warnings.some((warning) => warning.includes('narrower'))).toBe(true)
    expect(parts.some((part) => part.key === 'bottom')).toBe(false)
  })
})

describe('drawer boxes', () => {
  it('deducts 1/2 inch per side for side-mount slides and sizes a dado bottom', () => {
    const { parts } = buildDrawerBox({
      itemId: 'd',
      source: 'Drawer',
      keyPrefix: 'box',
      namePrefix: 'Drawer',
      openingWidth: 18,
      boxHeight: 4,
      slideLength: 16,
      qty: 1,
      settings: { ...defaultDrawer(), slide: 'side-mount', sideClearance: 0.5 },
    })
    expect(find(parts, 'box-side').length).toBeCloseTo(16)
    expect(find(parts, 'box-side').qty).toBe(2)
    expect(find(parts, 'box-end').length).toBeCloseTo(16)
    const bottom = find(parts, 'box-bottom')
    expect(bottom.length).toBeCloseTo(16.5)
    expect(bottom.width).toBeCloseTo(15.5)
  })

  it('uses the Blum inside-width rule for undermount drawers', () => {
    expect(blumOutsideWidth(21, 0.5)).toBeCloseTo(21 - 42 / 25.4 + 1, 8)
    const { parts } = buildDrawerBox({
      itemId: 'd',
      source: 'Drawer',
      keyPrefix: 'box',
      namePrefix: 'Drawer',
      openingWidth: 21,
      boxHeight: 4,
      slideLength: 18,
      qty: 2,
      settings: {
        ...defaultDrawer(),
        slide: 'undermount',
        blumFormula: true,
        bottomStyle: 'applied',
      },
    })
    const side = find(parts, 'box-side')
    expect(side.qty).toBe(4)
    const end = find(parts, 'box-end')
    expect(end.length).toBeCloseTo(blumOutsideWidth(21, 0.5) - 1, 8)
    const bottom = find(parts, 'box-bottom')
    expect(bottom.qty).toBe(2)
    expect(bottom.length).toBeCloseTo(blumOutsideWidth(21, 0.5), 8)
    expect(bottom.width).toBeCloseTo(18)
    expect(bottom.hardware?.underPairs).toBe(1)
  })

  it('honors a manual undermount deduction', () => {
    const { parts } = buildDrawerBox({
      itemId: 'd',
      source: 'Drawer',
      keyPrefix: 'box',
      namePrefix: 'Drawer',
      openingWidth: 20,
      boxHeight: 4,
      slideLength: 15,
      qty: 1,
      settings: { ...defaultDrawer(), slide: 'undermount', blumFormula: false, manualDeduction: 0.75 },
    })
    expect(find(parts, 'box-end').length).toBeCloseTo(20 - 0.75 - 1)
  })

  it('picks the longest slide that fits', () => {
    expect(suggestSlide('side-mount', 23.75).length).toBe(22)
    expect(suggestSlide('undermount', 21).length).toBe(21)
    expect(suggestSlide('undermount', 20.9).length).toBe(18)
    expect(suggestSlide('side-mount', 8).fits).toBe(false)
  })
})

describe('overrides', () => {
  it('replaces fields and can drop a part', () => {
    const item = baseCabinet(() => {})
    const built = buildItem(item)
    const edited = applyOverrides(built.parts, [
      { key: 'shelf', length: 20, qty: 3 },
      { key: 'back', exclude: true },
    ])
    expect(find(edited, 'shelf').length).toBe(20)
    expect(find(edited, 'shelf').qty).toBe(3)
    expect(find(edited, 'shelf').width).toBeCloseTo(23.75)
    expect(edited.some((part) => part.key === 'back')).toBe(false)
  })
})

describe('custom parts', () => {
  it('keeps the size the user typed', () => {
    const item = createCustom('Cleat')
    item.params = { ...item.params, length: 34.5, width: 1.5, thickness: 0.75, qty: 2 }
    const { parts } = buildItem(item)
    expect(parts[0]?.qty).toBe(2)
    expect(parts[0]?.length).toBeCloseTo(34.5)
  })
})
