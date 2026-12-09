import type { BandEdges, Part, PartOverride } from './types.ts'

export const NO_BAND: BandEdges = { front: false, back: false, left: false, right: false }
export const FRONT_BAND: BandEdges = { front: true, back: false, left: false, right: false }
export const ALL_BAND: BandEdges = { front: true, back: true, left: true, right: true }

export function bandInches(part: Part): number {
  let per = 0
  if (part.band.front) per += part.length
  if (part.band.back) per += part.length
  if (part.band.left) per += part.width
  if (part.band.right) per += part.width
  return per * part.qty
}

export function applyOverrides(parts: Part[], overrides: PartOverride[]): Part[] {
  const map = new Map(overrides.map((override) => [override.key, override]))
  const out: Part[] = []
  for (const part of parts) {
    const override = map.get(part.key)
    if (!override) {
      out.push(part)
      continue
    }
    if (override.exclude) continue
    out.push({
      ...part,
      name: override.name ?? part.name,
      qty: override.qty ?? part.qty,
      length: override.length ?? part.length,
      width: override.width ?? part.width,
      thickness: override.thickness ?? part.thickness,
      materialId: override.materialId ?? part.materialId,
      grainLocked: override.grainLocked ?? part.grainLocked,
      band: override.band ?? part.band,
    })
  }
  return out
}

export function isOverridden(overrides: PartOverride[], key: string): boolean {
  return overrides.some((override) => override.key === key)
}

export function hingesForDoor(height: number): number {
  return height <= 40 ? 2 : 3
}

/** Blum TANDEM: inside width is the opening minus 42 mm. Outside width adds both sides. */
export const BLUM_INSIDE_DEDUCTION_MM = 42
export const BLUM_HEIGHT_CLEARANCE_MM = 21

export function blumOutsideWidth(openingWidth: number, sideThickness: number): number {
  return openingWidth - BLUM_INSIDE_DEDUCTION_MM / 25.4 + 2 * sideThickness
}

export function drawerOutsideWidth(input: {
  openingWidth: number
  slide: 'side-mount' | 'undermount'
  sideClearance: number
  blumFormula: boolean
  manualDeduction: number
  sideThickness: number
}): number {
  if (input.slide === 'side-mount') return input.openingWidth - 2 * input.sideClearance
  if (input.blumFormula) return blumOutsideWidth(input.openingWidth, input.sideThickness)
  return input.openingWidth - input.manualDeduction
}
