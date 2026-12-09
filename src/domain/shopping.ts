import { formatInches } from './fractions.ts'
import { boardFeet, packBoards, type PackedBoard } from './lumber.ts'
import { materialById, materialByRole, unitPrice } from './materials.ts'
import { expandQty, packGuillotine, type NestResult } from './nesting.ts'
import { bandInches } from './parts.ts'
import type { ExtraLine, Material, Part, ProjectSettings } from './types.ts'

export type ShopGroup = 'sheet' | 'board' | 'edgeband' | 'hardware'

export type ShopLine = {
  id: string
  materialId: string
  name: string
  group: ShopGroup
  /** Quantity to buy, after overage and any override. */
  qty: number
  autoQty: number
  unit: string
  unitPrice: number
  detail: string
}

export type SheetPlan = {
  materialId: string
  materialName: string
  sheetWidth: number
  sheetHeight: number
  result: NestResult
}

export type BoardPlan = {
  materialId: string
  materialName: string
  thickness: number
  boardWidth: number
  boards: PackedBoard[]
  unplaced: { name: string; length: number }[]
  tooWide: { name: string; width: number }[]
  netBoardFeet: number
  grossBoardFeet: number
}

export type ShoppingResult = {
  lines: ShopLine[]
  sheets: SheetPlan[]
  boards: BoardPlan[]
  warnings: string[]
  total: number
}

/** Whole units after an optional percent contingency. Sheets, hinges, feet of banding. */
export function withOverage(count: number, pct: number): number {
  if (!(count > 0)) return 0
  const scaled = count * (pct > 0 ? 1 + pct / 100 : 1)
  return Math.ceil(scaled - 1e-9)
}

export function shopTotal(lines: ShopLine[]): number {
  return lines.reduce((sum, line) => sum + line.qty * line.unitPrice, 0)
}

export function buildShoppingList(input: {
  parts: Part[]
  materials: Material[]
  settings: ProjectSettings
  extras?: ExtraLine[]
  qtyOverrides?: Record<string, number>
}): ShoppingResult {
  const { parts, materials, settings } = input
  const warnings: string[] = []
  const sheets: SheetPlan[] = []
  const boards: BoardPlan[] = []
  const lines: ShopLine[] = []
  const byMaterial = new Map<string, Part[]>()

  for (const part of parts) {
    if (!(part.qty > 0)) continue
    const list = byMaterial.get(part.materialId) ?? []
    list.push(part)
    byMaterial.set(part.materialId, list)
  }

  for (const [materialId, group] of byMaterial) {
    const material = materialById(materials, materialId)
    if (!material) {
      warnings.push(`A part points at a missing material (${materialId}).`)
      continue
    }
    if (material.category === 'sheet') {
      const sheetWidth = material.sheetWidth && material.sheetWidth > 0 ? material.sheetWidth : 48
      const sheetHeight = material.sheetLength && material.sheetLength > 0 ? material.sheetLength : 96
      const pieces = expandQty(
        group.map((part) => ({
          id: `${part.itemId}:${part.key}`,
          name: part.name,
          grainLength: part.length,
          crossLength: part.width,
          canRotate: !settings.respectGrain || !part.grainLocked,
          qty: part.qty,
        })),
      )
      const result = packGuillotine(pieces, sheetWidth, sheetHeight, settings.kerf)
      sheets.push({
        materialId,
        materialName: material.name,
        sheetWidth,
        sheetHeight,
        result,
      })
      for (const missed of result.unplaced) {
        warnings.push(
          `${missed.name} (${formatInches(missed.crossLength)} × ${formatInches(missed.grainLength)}) does not fit on a ${formatInches(sheetWidth)} × ${formatInches(sheetHeight)} ${material.name} sheet.`,
        )
      }
      const autoQty = withOverage(result.sheets.length, settings.overagePct)
      if (autoQty > 0) {
        lines.push({
          id: `sheet:${materialId}`,
          materialId,
          name: material.name,
          group: 'sheet',
          autoQty,
          qty: autoQty,
          unit: 'sheet',
          unitPrice: unitPrice(material),
          detail: `${formatInches(sheetWidth)} × ${formatInches(sheetHeight)} · ${result.sheets.length} nested · ${formatWaste(result.wastePercent)} offcut`,
        })
      }
    } else if (material.category === 'board') {
      const thickness = material.thickness ?? 0
      const boardWidth = material.boardWidth ?? 0
      const stocks = material.stockLengths && material.stockLengths.length > 0 ? material.stockLengths : [96]
      const tooWide: { name: string; width: number }[] = []
      const linear: { id: string; name: string; length: number }[] = []
      let net = 0
      if (!(boardWidth > 0) || !(thickness > 0)) {
        warnings.push(`Set a thickness and face width on ${material.name} before it can be optimized.`)
      }
      for (const part of group) {
        const copies = Math.max(0, Math.round(part.qty))
        if (part.width > boardWidth + 1e-6) {
          tooWide.push({ name: part.name, width: part.width })
          warnings.push(
            `${part.name} is ${formatInches(part.width)} wide and ${material.name} is only ${formatInches(boardWidth)}.`,
          )
          continue
        }
        for (let i = 0; i < copies; i++) {
          linear.push({ id: `${part.itemId}:${part.key}#${i + 1}`, name: part.name, length: part.length })
        }
        net += boardFeet(thickness, part.width, part.length) * copies
      }
      const packed = packBoards(linear, stocks, settings.kerf)
      for (const missed of packed.unplaced) {
        warnings.push(
          `${missed.name} at ${formatInches(missed.length)} is longer than every ${material.name} board.`,
        )
      }
      const counts = new Map<number, number>()
      for (const board of packed.boards) {
        counts.set(board.stockLength, (counts.get(board.stockLength) ?? 0) + 1)
      }
      let gross = 0
      const detailParts: string[] = []
      for (const [length, count] of [...counts.entries()].sort((a, b) => a[0] - b[0])) {
        const buy = withOverage(count, settings.overagePct)
        gross += boardFeet(thickness, boardWidth, length) * buy
        detailParts.push(`${buy} × ${formatInches(length)}`)
      }
      boards.push({
        materialId,
        materialName: material.name,
        thickness,
        boardWidth,
        boards: packed.boards,
        unplaced: packed.unplaced.map((part) => ({ name: part.name, length: part.length })),
        tooWide,
        netBoardFeet: net,
        grossBoardFeet: gross,
      })
      if (gross > 0) {
        lines.push({
          id: `board:${materialId}`,
          materialId,
          name: material.name,
          group: 'board',
          autoQty: round3(gross),
          qty: round3(gross),
          unit: 'bd ft',
          unitPrice: unitPrice(material),
          detail: `${detailParts.join(', ')} · net ${round3(net)} bd ft`,
        })
      }
    }
  }

  const bandFeet = parts.reduce((sum, part) => sum + bandInches(part), 0) / 12
  const bandBuy = withOverage(bandFeet, settings.overagePct)
  const band = materialByRole(materials, 'edgeband')
  if (bandBuy > 0) {
    lines.push({
      id: 'edgeband',
      materialId: band?.id ?? 'edgeband',
      name: band?.name ?? 'Edge banding',
      group: 'edgeband',
      autoQty: bandBuy,
      qty: bandBuy,
      unit: 'ft',
      unitPrice: band ? unitPrice(band) : 0,
      detail: `${round3(bandFeet)} ft of banded edges`,
    })
  }

  let hinges = 0
  let sidePairs = 0
  let underPairs = 0
  let pins = 0
  let screws = 0
  for (const part of parts) {
    const hardware = part.hardware
    if (!hardware) continue
    hinges += (hardware.hinges ?? 0) * part.qty
    sidePairs += (hardware.sidePairs ?? 0) * part.qty
    underPairs += (hardware.underPairs ?? 0) * part.qty
    pins += (hardware.pins ?? 0) * part.qty
    screws += (hardware.screws ?? 0) * part.qty
  }

  pushHardware(lines, materials, 'hinge', 'hinge', hinges, settings.overagePct, '2 per door up to 40", 3 above that')
  pushHardware(lines, materials, 'slide-side', 'slide-side', sidePairs, settings.overagePct, 'One pair per drawer')
  pushHardware(lines, materials, 'slide-under', 'slide-under', underPairs, settings.overagePct, 'One pair per drawer')
  pushHardware(lines, materials, 'shelf-pin', 'pin', pins, settings.overagePct, '4 per adjustable shelf')
  pushHardware(lines, materials, 'screw', 'screw', screws, settings.overagePct, 'Estimate: 4 screws in each end of a panel')

  for (const extra of input.extras ?? []) {
    const material = materialById(materials, extra.materialId)
    if (!material || !(extra.qty > 0)) continue
    lines.push({
      id: `extra:${extra.id}`,
      materialId: material.id,
      name: material.name,
      group: material.category === 'sheet' || material.category === 'board' || material.category === 'edgeband'
        ? material.category
        : 'hardware',
      autoQty: extra.qty,
      qty: extra.qty,
      unit: unitFor(material),
      unitPrice: unitPrice(material),
      detail: 'Added by you',
    })
  }

  const overrides = input.qtyOverrides ?? {}
  for (const line of lines) {
    const override = overrides[line.id]
    if (override != null && Number.isFinite(override) && override >= 0) line.qty = override
  }

  lines.sort((a, b) => {
    const group = groupRank(a.group) - groupRank(b.group)
    if (group !== 0) return group
    if (a.group === 'sheet' && b.group === 'sheet') {
      const thickA = materialById(materials, a.materialId)?.thickness ?? 0
      const thickB = materialById(materials, b.materialId)?.thickness ?? 0
      if (Math.abs(thickB - thickA) > 1e-9) return thickB - thickA
    }
    return a.name.localeCompare(b.name)
  })

  return { lines, sheets, boards, warnings, total: shopTotal(lines) }
}

function pushHardware(
  lines: ShopLine[],
  materials: Material[],
  role: NonNullable<Material['role']>,
  id: string,
  count: number,
  overage: number,
  detail: string,
) {
  const autoQty = withOverage(count, overage)
  if (!(autoQty > 0)) return
  const material = materialByRole(materials, role)
  lines.push({
    id,
    materialId: material?.id ?? id,
    name: material?.name ?? id,
    group: 'hardware',
    autoQty,
    qty: autoQty,
    unit: role === 'slide-side' || role === 'slide-under' ? 'pair' : 'each',
    unitPrice: material ? unitPrice(material) : 0,
    detail,
  })
}

function unitFor(material: Material): string {
  switch (material.category) {
    case 'sheet':
      return 'sheet'
    case 'board':
      return 'bd ft'
    case 'edgeband':
      return 'ft'
    case 'hardware':
      return 'each'
  }
}

function groupRank(group: ShopGroup): number {
  switch (group) {
    case 'sheet':
      return 0
    case 'board':
      return 1
    case 'edgeband':
      return 2
    case 'hardware':
      return 3
  }
}

function formatWaste(percent: number): string {
  const rounded = Math.round(percent * 10) / 10
  return `${rounded}%`
}

function round3(value: number): number {
  return Math.round(value * 1000) / 1000
}
