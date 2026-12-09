import type { Material } from './types.ts'

export const MAT = {
  ply34: 'ply-3-4',
  ply12: 'ply-1-2',
  ply14: 'ply-1-4',
  band: 'edge-band',
  hinge: 'euro-hinge',
  slideSide: 'slide-side',
  slideUnder: 'slide-under',
  pin: 'shelf-pin',
  screw: 'screw',
  maple: 'maple-4-4',
} as const

/** Starter prices so the first shopping list is readable. Edit them. */
export function defaultMaterials(): Material[] {
  return [
    {
      id: MAT.ply34,
      name: '3/4" birch plywood',
      category: 'sheet',
      thickness: 0.75,
      sheetWidth: 48,
      sheetLength: 96,
      pricePerSheet: 89,
    },
    {
      id: MAT.ply12,
      name: '1/2" birch plywood',
      category: 'sheet',
      thickness: 0.5,
      sheetWidth: 48,
      sheetLength: 96,
      pricePerSheet: 65,
    },
    {
      id: MAT.ply14,
      name: '1/4" birch plywood',
      category: 'sheet',
      thickness: 0.25,
      sheetWidth: 48,
      sheetLength: 96,
      pricePerSheet: 45,
    },
    {
      id: MAT.maple,
      name: '3/4" × 1-1/2" maple',
      category: 'board',
      thickness: 0.75,
      boardWidth: 1.5,
      stockLengths: [96, 120],
      pricePerBoardFoot: 8.5,
    },
    {
      id: MAT.band,
      name: 'Edge banding',
      category: 'edgeband',
      role: 'edgeband',
      pricePerFoot: 0.4,
    },
    {
      id: MAT.hinge,
      name: 'European hinge, full overlay',
      category: 'hardware',
      role: 'hinge',
      priceEach: 3.5,
    },
    {
      id: MAT.slideSide,
      name: 'Side-mount slide pair',
      category: 'hardware',
      role: 'slide-side',
      priceEach: 12,
    },
    {
      id: MAT.slideUnder,
      name: 'Undermount slide pair',
      category: 'hardware',
      role: 'slide-under',
      priceEach: 28,
    },
    {
      id: MAT.pin,
      name: 'Shelf pin',
      category: 'hardware',
      role: 'shelf-pin',
      priceEach: 0.15,
    },
    {
      id: MAT.screw,
      name: 'Assembly screw',
      category: 'hardware',
      role: 'screw',
      priceEach: 0.08,
    },
  ]
}

export function materialById(materials: Material[], id: string): Material | undefined {
  return materials.find((m) => m.id === id)
}

export function materialByRole(materials: Material[], role: NonNullable<Material['role']>): Material | undefined {
  return materials.find((m) => m.role === role)
}

/** Map a nominal thickness onto a preset sheet, when one matches. */
export function sheetForThickness(thickness: number, fallback: string): string {
  if (Math.abs(thickness - 0.25) < 1e-6) return MAT.ply14
  if (Math.abs(thickness - 0.5) < 1e-6) return MAT.ply12
  if (Math.abs(thickness - 0.75) < 1e-6) return MAT.ply34
  return fallback
}

export function unitPrice(material: Material): number {
  switch (material.category) {
    case 'sheet':
      return material.pricePerSheet ?? 0
    case 'board':
      return material.pricePerBoardFoot ?? 0
    case 'edgeband':
      return material.pricePerFoot ?? 0
    case 'hardware':
      return material.priceEach ?? 0
  }
}

export function priceField(material: Material): 'pricePerSheet' | 'pricePerBoardFoot' | 'pricePerFoot' | 'priceEach' {
  switch (material.category) {
    case 'sheet':
      return 'pricePerSheet'
    case 'board':
      return 'pricePerBoardFoot'
    case 'edgeband':
      return 'pricePerFoot'
    case 'hardware':
      return 'priceEach'
  }
}
