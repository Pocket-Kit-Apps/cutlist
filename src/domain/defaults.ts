import { MAT } from './materials.ts'
import type {
  CaseItem,
  CaseParams,
  CaseType,
  CustomItem,
  CustomParams,
  DrawerItem,
  DrawerParams,
  DrawerSettings,
  Item,
  Project,
  ProjectSettings,
} from './types.ts'
import { uid } from './id.ts'
import { NO_BAND } from './parts.ts'

export function defaultProjectSettings(): ProjectSettings {
  return { kerf: 0.125, respectGrain: true, overagePct: 0 }
}

export function defaultDrawerSettings(): DrawerSettings {
  return {
    count: 0,
    frontHeights: [],
    slide: 'side-mount',
    sideClearance: 0.5,
    blumFormula: true,
    manualDeduction: 0.625,
    sideThickness: 0.5,
    sideMaterialId: MAT.ply12,
    bottomThickness: 0.25,
    bottomMaterialId: MAT.ply14,
    bottomStyle: 'dado',
    dadoDepth: 0.25,
    boxHeight: null,
    slideLength: null,
  }
}

export function defaultCase(type: CaseType): CaseParams {
  const drawers = defaultDrawerSettings()
  const base: CaseParams = {
    width: 24,
    height: 34.5,
    depth: 24,
    thickness: 0.75,
    joinery: 'sides-full-height',
    toeKick: { enabled: true, height: 4, setback: 3 },
    back: { kind: 'inset', thickness: 0.25, rabbet: 0.25 },
    shelves: { count: 1, adjustable: true, thickness: 0.75 },
    shelfClearance: 1 / 16,
    frontSetback: 0,
    topStyle: 'stretchers',
    stretcherWidth: 4,
    reveal: 1 / 8,
    doors: { count: 1, rows: 1, thickness: 0.75, materialId: MAT.ply34 },
    drawers,
    bandCaseFronts: true,
    carcassMaterialId: MAT.ply34,
  }
  if (type === 'wall') {
    return {
      ...base,
      width: 30,
      height: 30,
      depth: 12,
      toeKick: { enabled: false, height: 4, setback: 3 },
      shelves: { count: 2, adjustable: true, thickness: 0.75 },
      topStyle: 'full',
      doors: { ...base.doors, count: 2 },
    }
  }
  if (type === 'tall') {
    return {
      ...base,
      width: 24,
      height: 84,
      depth: 24,
      topStyle: 'full',
      shelves: { count: 3, adjustable: true, thickness: 0.75 },
      doors: { ...base.doors, count: 2, rows: 1 },
    }
  }
  if (type === 'bookshelf') {
    return {
      ...base,
      width: 36,
      height: 72,
      depth: 11.25,
      toeKick: { enabled: false, height: 4, setback: 3 },
      shelves: { count: 4, adjustable: true, thickness: 0.75 },
      topStyle: 'full',
      doors: { ...base.doors, count: 0 },
      drawers: { ...drawers, count: 0 },
    }
  }
  return base
}

export function defaultDrawer(): DrawerParams {
  const drawers = defaultDrawerSettings()
  return {
    qty: 1,
    openingWidth: 18,
    openingHeight: 6,
    interiorDepth: 21,
    slide: drawers.slide,
    sideClearance: drawers.sideClearance,
    blumFormula: drawers.blumFormula,
    manualDeduction: drawers.manualDeduction,
    sideThickness: drawers.sideThickness,
    sideMaterialId: drawers.sideMaterialId,
    bottomThickness: drawers.bottomThickness,
    bottomMaterialId: drawers.bottomMaterialId,
    bottomStyle: drawers.bottomStyle,
    dadoDepth: drawers.dadoDepth,
    boxHeight: null,
    slideLength: null,
  }
}

export function defaultCustom(): CustomParams {
  return {
    length: 24,
    width: 12,
    thickness: 0.75,
    materialId: MAT.ply34,
    qty: 1,
    grainLocked: true,
    band: { ...NO_BAND },
    note: '',
  }
}

const CASE_NAMES: Record<CaseType, string> = {
  base: 'Base cabinet',
  wall: 'Wall cabinet',
  tall: 'Tall cabinet',
  bookshelf: 'Bookshelf',
}

export function createCase(type: CaseType, name = CASE_NAMES[type]): CaseItem {
  return { id: uid(), type, name, params: defaultCase(type), overrides: [] }
}

export function createDrawer(name = 'Drawer box'): DrawerItem {
  return { id: uid(), type: 'drawer', name, params: defaultDrawer(), overrides: [] }
}

export function createCustom(name = 'Custom part'): CustomItem {
  return { id: uid(), type: 'custom', name, params: defaultCustom(), overrides: [] }
}

export function createItem(type: Item['type']): Item {
  if (type === 'drawer') return createDrawer()
  if (type === 'custom') return createCustom()
  return createCase(type)
}

export function createProject(name: string, items: Item[] = []): Project {
  const now = Date.now()
  return {
    id: uid(),
    name,
    createdAt: now,
    updatedAt: now,
    settings: defaultProjectSettings(),
    items,
    extras: [],
    shopQty: {},
  }
}
