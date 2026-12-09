import type { UnitSystem } from './units.ts'

export type ThemeChoice = 'system' | 'light' | 'dark'
export type Joinery = 'sides-full-height' | 'horizontals-full-width'
export type TopStyle = 'full' | 'stretchers'
export type SlideType = 'side-mount' | 'undermount'
export type BottomStyle = 'dado' | 'applied'
export type CaseType = 'base' | 'wall' | 'tall' | 'bookshelf'
export type MaterialCategory = 'sheet' | 'board' | 'edgeband' | 'hardware'
export type MaterialRole =
  | 'edgeband'
  | 'hinge'
  | 'slide-side'
  | 'slide-under'
  | 'shelf-pin'
  | 'screw'

export type BackOption =
  | { kind: 'none' }
  | { kind: 'inset'; thickness: number; rabbet: number }

export type BandEdges = {
  /** Edge that runs the length, at the front of the cabinet. */
  front: boolean
  /** Edge that runs the length, at the back. */
  back: boolean
  left: boolean
  right: boolean
}

export type PartHardware = {
  /** Hinges contributed by each piece. */
  hinges?: number
  sidePairs?: number
  underPairs?: number
  pins?: number
  screws?: number
}

export type Part = {
  key: string
  itemId: string
  source: string
  name: string
  qty: number
  /** Inches. This is the grain direction when grain is locked. */
  length: number
  /** Inches, across the grain. */
  width: number
  thickness: number
  materialId: string
  /**
   * When true, sheet nesting keeps `length` on the sheet's long grain.
   * Backs and drawer bottoms are unlocked so they can rotate onto the sheet.
   */
  grainLocked: boolean
  band: BandEdges
  hardware?: PartHardware
  note?: string
}

export type PartOverride = {
  key: string
  name?: string
  qty?: number
  length?: number
  width?: number
  thickness?: number
  materialId?: string
  grainLocked?: boolean
  band?: BandEdges
  exclude?: boolean
}

export type DrawerSettings = {
  count: number
  /** Used when its length matches `count`. Otherwise heights are chosen for you. */
  frontHeights: number[]
  slide: SlideType
  /** Per side, side-mount slides. Default 1/2". */
  sideClearance: number
  /** Blum TANDEM: inside width = opening − 42 mm. */
  blumFormula: boolean
  /** Total deducted from the opening to get the outside box width, if Blum is off. */
  manualDeduction: number
  sideThickness: number
  sideMaterialId: string
  bottomThickness: number
  bottomMaterialId: string
  bottomStyle: BottomStyle
  dadoDepth: number
  /** Null uses a height derived from the front. */
  boxHeight: number | null
  /** Null picks the longest standard slide that fits the interior depth. */
  slideLength: number | null
}

export type CaseParams = {
  width: number
  height: number
  depth: number
  thickness: number
  joinery: Joinery
  toeKick: { enabled: boolean; height: number; setback: number }
  back: BackOption
  shelves: { count: number; adjustable: boolean; thickness: number }
  /** Taken off each end of an adjustable shelf. Default 1/16". */
  shelfClearance: number
  /** Held back from the front edge. */
  frontSetback: number
  topStyle: TopStyle
  stretcherWidth: number
  reveal: number
  doors: { count: number; rows: number; thickness: number; materialId: string }
  drawers: DrawerSettings
  /** Front edges of sides, top, bottom, stretchers, and shelves. */
  bandCaseFronts: boolean
  carcassMaterialId: string
}

export type DrawerParams = {
  qty: number
  openingWidth: number
  openingHeight: number
  interiorDepth: number
  slide: SlideType
  sideClearance: number
  blumFormula: boolean
  manualDeduction: number
  sideThickness: number
  sideMaterialId: string
  bottomThickness: number
  bottomMaterialId: string
  bottomStyle: BottomStyle
  dadoDepth: number
  boxHeight: number | null
  slideLength: number | null
}

export type CustomParams = {
  length: number
  width: number
  thickness: number
  materialId: string
  qty: number
  grainLocked: boolean
  band: BandEdges
  note: string
}

export type CaseItem = {
  id: string
  type: CaseType
  name: string
  params: CaseParams
  overrides: PartOverride[]
}

export type DrawerItem = {
  id: string
  type: 'drawer'
  name: string
  params: DrawerParams
  overrides: PartOverride[]
}

export type CustomItem = {
  id: string
  type: 'custom'
  name: string
  params: CustomParams
  overrides: PartOverride[]
}

export type Item = CaseItem | DrawerItem | CustomItem

export type Material = {
  id: string
  name: string
  category: MaterialCategory
  role?: MaterialRole
  thickness?: number
  sheetWidth?: number
  sheetLength?: number
  pricePerSheet?: number
  boardWidth?: number
  stockLengths?: number[]
  pricePerBoardFoot?: number
  pricePerFoot?: number
  priceEach?: number
}

export type ExtraLine = {
  id: string
  materialId: string
  qty: number
}

export type ProjectSettings = {
  kerf: number
  respectGrain: boolean
  /** Extra percent added on top of the nested quantities. 0 means none. */
  overagePct: number
}

export type Project = {
  id: string
  name: string
  createdAt: number
  updatedAt: number
  settings: ProjectSettings
  items: Item[]
  extras: ExtraLine[]
  /** Purchased quantity overrides, keyed by shopping line id. */
  shopQty: Record<string, number>
}

export type AppSettings = {
  units: UnitSystem
  theme: ThemeChoice
}

export type Persisted = {
  version: 1
  seeded: boolean
  settings: AppSettings
  materials: Material[]
  projects: Project[]
}

export type BuildResult = {
  parts: Part[]
  warnings: string[]
}
