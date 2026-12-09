/**
 * Frameless case parts.
 *
 * Outside width, height, and depth are the finished carcass, before doors.
 *
 * Sides full height (default): side blanks are the full height and depth.
 * Top, bottom, stretchers, and fixed shelves sit between the sides
 * (length = width − 2×thickness). A toe kick is a notch in that full-size
 * side blank, plus a separate rail. The bottom is raised by the toe-kick
 * height and shortened in depth by the setback.
 *
 * Full-width top and bottom: those panels are the full width. Sides sit
 * between them and stop above the toe kick
 * (height = cabinet height − toe kick − 2×thickness).
 *
 * An inset back is rabbeted into the sides, top, and bottom and finishes
 * flush. The rabbet is machining, so those blanks stay full size. The back
 * blank is the interior opening plus the rabbet on each edge it enters.
 * Shelves stop at the inside face of the back.
 *
 * Drawer boxes: sides run the full depth, front and back sit between them.
 * Side-mount slides default to 1/2" clearance each side. Undermount defaults
 * to Blum TANDEM (inside width = opening − 42 mm).
 */

import { formatInches } from './fractions.ts'
import { sheetForThickness } from './materials.ts'
import {
  ALL_BAND,
  BLUM_HEIGHT_CLEARANCE_MM,
  FRONT_BAND,
  NO_BAND,
  applyOverrides,
  blumOutsideWidth,
  drawerOutsideWidth,
  hingesForDoor,
} from './parts.ts'
import type {
  BuildResult,
  CaseItem,
  CustomItem,
  DrawerItem,
  DrawerParams,
  Item,
  Part,
  Project,
  SlideType,
} from './types.ts'

export const SIDE_MOUNT_LENGTHS = [10, 12, 14, 16, 18, 20, 22, 24]
export const UNDERMOUNT_LENGTHS = [9, 12, 15, 18, 21]

const EPS = 1e-6

export function suggestSlide(slide: SlideType, interiorDepth: number): { length: number; fits: boolean } {
  const options = slide === 'undermount' ? UNDERMOUNT_LENGTHS : SIDE_MOUNT_LENGTHS
  const fits = options.filter((length) => length <= interiorDepth + EPS)
  const longest = fits.length > 0 ? Math.max(...fits) : options[0] ?? 0
  return { length: longest, fits: fits.length > 0 }
}

export function compileProject(project: Project): {
  parts: Part[]
  warnings: { itemId: string; itemName: string; messages: string[] }[]
} {
  const parts: Part[] = []
  const warnings: { itemId: string; itemName: string; messages: string[] }[] = []
  for (const item of project.items) {
    const built = buildItem(item)
    if (built.warnings.length > 0) {
      warnings.push({ itemId: item.id, itemName: item.name, messages: built.warnings })
    }
    parts.push(...applyOverrides(built.parts, item.overrides))
  }
  return { parts, warnings }
}

export function buildItem(item: Item): BuildResult {
  if (item.type === 'drawer') return buildDrawerItem(item)
  if (item.type === 'custom') return buildCustom(item)
  return buildCase(item)
}

function add(parts: Part[], warnings: string[], part: Part) {
  if (!(part.length > EPS) || !(part.width > EPS) || !(part.thickness > EPS) || !(part.qty > 0)) {
    warnings.push(
      `${part.name} came out ${formatInches(part.length)} × ${formatInches(part.width)}. That size is not cuttable — check the inputs.`,
    )
    return
  }
  parts.push(part)
}

function buildCase(item: CaseItem): BuildResult {
  const params = item.params
  const warnings: string[] = []
  const parts: Part[] = []
  if (
    !(params.width > 0) ||
    !(params.height > 0) ||
    !(params.depth > 0) ||
    !(params.thickness > 0)
  ) {
    return {
      parts,
      warnings: ['Width, height, depth, and thickness all need to be greater than zero.'],
    }
  }

  const reveal = params.reveal >= 0 ? params.reveal : 0
  if (params.reveal < 0) warnings.push('Reveal was negative, so it was treated as zero.')
  const clearance = params.shelfClearance >= 0 ? params.shelfClearance : 0
  if (params.shelfClearance < 0) warnings.push('Shelf clearance was negative, so it was treated as zero.')
  const frontSetback = params.frontSetback >= 0 ? params.frontSetback : 0

  const toeOn = item.type !== 'wall' && params.toeKick.enabled && params.toeKick.height > 0
  const toeH = toeOn ? params.toeKick.height : 0
  const toeSetback = toeOn ? Math.max(0, params.toeKick.setback) : 0
  if (toeOn && toeH >= params.height) {
    warnings.push('The toe kick is as tall as the cabinet.')
  }

  const back = params.back.kind === 'inset' && params.back.thickness > 0 ? params.back : null
  const backOn = back !== null
  const backT = back ? back.thickness : 0
  const rabbet = back ? Math.max(0, back.rabbet) : 0
  const between = params.joinery === 'sides-full-height'
  const horizLen = between ? params.width - 2 * params.thickness : params.width
  const sideH = between ? params.height : params.height - toeH - 2 * params.thickness
  const interiorWidth = params.width - 2 * params.thickness
  const interiorHeight = params.height - toeH - 2 * params.thickness
  const topStyle = item.type === 'bookshelf' ? 'full' : params.topStyle
  const band = params.bandCaseFronts ? FRONT_BAND : NO_BAND
  const carcass = params.carcassMaterialId

  if (interiorWidth <= EPS) {
    warnings.push('The cabinet is narrower than two side thicknesses, so there is no interior.')
  }

  const sideNotes: string[] = []
  if (between && toeOn) {
    sideNotes.push(
      `Notch the front bottom ${formatInches(toeH)} high × ${formatInches(toeSetback)} deep. The blank stays full size.`,
    )
  }
  if (backOn) sideNotes.push(`Rabbet the inside back edge ${formatInches(rabbet)} deep.`)

  add(parts, warnings, {
    key: 'side',
    itemId: item.id,
    source: item.name,
    name: `${item.name} · Side`,
    qty: 2,
    length: sideH,
    width: params.depth,
    thickness: params.thickness,
    materialId: carcass,
    grainLocked: true,
    band,
    note: sideNotes.join(' ') || undefined,
  })

  const bottomNotes = [
    toeOn ? `Raised ${formatInches(toeH)}. Depth stops at the ${formatInches(toeSetback)} toe-kick setback.` : '',
    backOn ? `Rabbet the inside back edge ${formatInches(rabbet)} deep.` : '',
  ]
    .filter(Boolean)
    .join(' ')

  add(parts, warnings, {
    key: 'bottom',
    itemId: item.id,
    source: item.name,
    name: `${item.name} · Bottom`,
    qty: 1,
    length: horizLen,
    width: params.depth - toeSetback,
    thickness: params.thickness,
    materialId: carcass,
    grainLocked: true,
    band,
    hardware: { screws: 8 },
    note: bottomNotes || (between ? 'Sits between the sides.' : 'Full width. Sides sit under it.'),
  })

  if (topStyle === 'full') {
    add(parts, warnings, {
      key: 'top',
      itemId: item.id,
      source: item.name,
      name: `${item.name} · Top`,
      qty: 1,
      length: horizLen,
      width: params.depth,
      thickness: params.thickness,
      materialId: carcass,
      grainLocked: true,
      band,
      hardware: { screws: 8 },
      note: backOn
        ? `Rabbet the inside back edge ${formatInches(rabbet)} deep.`
        : between
          ? 'Sits between the sides.'
          : 'Full width. Sides sit under it.',
    })
  } else {
    add(parts, warnings, {
      key: 'stretcher-front',
      itemId: item.id,
      source: item.name,
      name: `${item.name} · Front stretcher`,
      qty: 1,
      length: horizLen,
      width: params.stretcherWidth,
      thickness: params.thickness,
      materialId: carcass,
      grainLocked: true,
      band,
      hardware: { screws: 8 },
      note: 'At the front, in place of a full top.',
    })
    add(parts, warnings, {
      key: 'stretcher-back',
      itemId: item.id,
      source: item.name,
      name: `${item.name} · Back stretcher`,
      qty: 1,
      length: horizLen,
      width: params.stretcherWidth,
      thickness: params.thickness,
      materialId: carcass,
      grainLocked: true,
      band: NO_BAND,
      hardware: { screws: 8 },
      note: backOn
        ? `At the back. Rabbet the inside back edge ${formatInches(rabbet)} deep.`
        : 'At the back, in place of a full top.',
    })
  }

  if (toeOn) {
    add(parts, warnings, {
      key: 'toe-kick',
      itemId: item.id,
      source: item.name,
      name: `${item.name} · Toe kick`,
      qty: 1,
      length: horizLen,
      width: toeH,
      thickness: params.thickness,
      materialId: carcass,
      grainLocked: true,
      band: NO_BAND,
      hardware: { screws: 4 },
      note: between
        ? 'Between the sides, at the front of the notch.'
        : `Under the bottom, inset ${formatInches(toeSetback)} from the front.`,
    })
  }

  if (backOn && params.back.kind === 'inset') {
    add(parts, warnings, {
      key: 'back',
      itemId: item.id,
      source: item.name,
      name: `${item.name} · Back`,
      qty: 1,
      length: interiorHeight + 2 * rabbet,
      width: interiorWidth + 2 * rabbet,
      thickness: backT,
      materialId: sheetForThickness(backT, carcass),
      grainLocked: false,
      band: NO_BAND,
      note: `Rabbeted in and flush. The blank includes ${formatInches(rabbet)} of tongue on each edge. Grain can run either way.`,
    })
  }

  const shelfCount = Math.max(0, Math.round(params.shelves.count))
  if (shelfCount > 0) {
    const shelfLen = params.shelves.adjustable ? interiorWidth - 2 * clearance : interiorWidth
    const shelfDepth = params.depth - backT - frontSetback
    add(parts, warnings, {
      key: 'shelf',
      itemId: item.id,
      source: item.name,
      name: `${item.name} · Shelf`,
      qty: shelfCount,
      length: shelfLen,
      width: shelfDepth,
      thickness: params.shelves.thickness,
      materialId: sheetForThickness(params.shelves.thickness, carcass),
      grainLocked: true,
      band,
      hardware: params.shelves.adjustable ? { pins: 4 } : { screws: 8 },
      note: params.shelves.adjustable
        ? `${formatInches(clearance)} clearance each side.${frontSetback > 0 ? ` Held back ${formatInches(frontSetback)} at the front.` : ''}`
        : 'Fixed, housed between the sides.',
    })
  }

  if (item.type !== 'bookshelf') {
    const faceH = params.height - toeH
    const doorRows = params.doors.count > 0 ? Math.min(2, Math.max(1, Math.round(params.doors.rows))) : 0
    const drawerCount = Math.max(0, Math.round(params.drawers.count))
    const rowCount = drawerCount + doorRows
    if (rowCount > 0) {
      const gaps = (rowCount + 1) * reveal
      const available = faceH - gaps
      if (available <= EPS) {
        warnings.push('The reveals use up the whole face. Widen the reveal setting or the cabinet.')
      }
      const specified =
        params.drawers.frontHeights.length === drawerCount && drawerCount > 0
          ? params.drawers.frontHeights
          : null
      let drawerHeights: number[] = []
      if (drawerCount > 0) {
        if (specified) drawerHeights = specified
        else if (doorRows > 0) drawerHeights = Array.from({ length: drawerCount }, () => 6)
        else drawerHeights = Array.from({ length: drawerCount }, () => available / drawerCount)
      }
      const usedByDrawers = drawerHeights.reduce((sum, height) => sum + height, 0)
      const doorHeight = doorRows > 0 ? (available - usedByDrawers) / doorRows : 0
      if (drawerHeights.some((height) => height <= EPS)) {
        warnings.push('A drawer front is zero or negative. Set the heights again.')
      }
      if (doorRows > 0 && doorHeight <= EPS) {
        warnings.push('The drawer fronts use the whole opening, so the doors have no height.')
      }

      const doorW =
        params.doors.count > 0
          ? (params.width - (params.doors.count + 1) * reveal) / params.doors.count
          : 0
      const drawerW = params.width - 2 * reveal

      drawerHeights.forEach((height, index) => {
        const n = index + 1
        add(parts, warnings, {
          key: `drawer-${n}-front`,
          itemId: item.id,
          source: item.name,
          name: `${item.name} · Drawer ${n} front`,
          qty: 1,
          length: height,
          width: drawerW,
          thickness: params.doors.thickness,
          materialId: params.doors.materialId,
          grainLocked: true,
          band: ALL_BAND,
          note: `Full overlay, ${formatInches(reveal)} reveal. Grain runs vertically.`,
        })
      })

      if (doorRows > 0 && params.doors.count > 0) {
        for (let row = 0; row < doorRows; row++) {
          const label = doorRows === 1 ? 'Door' : row === 0 ? 'Upper door' : 'Lower door'
          add(parts, warnings, {
            key: doorRows === 1 ? 'door' : `door-${row + 1}`,
            itemId: item.id,
            source: item.name,
            name: `${item.name} · ${label}`,
            qty: params.doors.count,
            length: doorHeight,
            width: doorW,
            thickness: params.doors.thickness,
            materialId: params.doors.materialId,
            grainLocked: true,
            band: ALL_BAND,
            hardware: { hinges: hingesForDoor(doorHeight) },
            note: `Full overlay, ${formatInches(reveal)} reveal. ${hingesForDoor(doorHeight)} hinges each.`,
          })
        }
        if (doorRows >= 2) {
          add(parts, warnings, {
            key: 'mid-rail',
            itemId: item.id,
            source: item.name,
            name: `${item.name} · Mid rail`,
            qty: 1,
            length: horizLen,
            width: params.stretcherWidth,
            thickness: params.thickness,
            materialId: carcass,
            grainLocked: true,
            band,
            hardware: { screws: 8 },
            note: 'Behind the gap between the upper and lower doors.',
          })
        }
      }

      if (drawerCount > 0) {
        const interiorDepth = params.depth - backT
        drawerHeights.forEach((frontHeight, index) => {
          const box = boxForDrawer(params.drawers, frontHeight, interiorDepth, warnings, item.name, index + 1)
          const built = buildDrawerBox({
            itemId: item.id,
            source: item.name,
            keyPrefix: `drawer-${index + 1}`,
            namePrefix: `${item.name} · Drawer ${index + 1}`,
            openingWidth: interiorWidth,
            boxHeight: box.height,
            slideLength: box.slide,
            qty: 1,
            settings: params.drawers,
          })
          warnings.push(...built.warnings)
          parts.push(...built.parts)
        })
      }
    }
  }

  return { parts, warnings }
}

function boxForDrawer(
  settings: CaseItem['params']['drawers'],
  frontHeight: number,
  interiorDepth: number,
  warnings: string[],
  itemName: string,
  index: number,
): { height: number; slide: number } {
  const height =
    settings.boxHeight != null && settings.boxHeight > 0
      ? settings.boxHeight
      : settings.slide === 'undermount'
        ? Math.max(2, frontHeight - BLUM_HEIGHT_CLEARANCE_MM / 25.4)
        : Math.max(2, frontHeight - 1)
  let slide = settings.slideLength ?? 0
  if (!(settings.slideLength != null && settings.slideLength > 0)) {
    const suggested = suggestSlide(settings.slide, interiorDepth)
    slide = suggested.length
    if (!suggested.fits) {
      warnings.push(
        `${itemName} drawer ${index}: no ${settings.slide === 'undermount' ? 'undermount' : 'side-mount'} slide fits in ${formatInches(interiorDepth)} of interior depth.`,
      )
    }
  } else if (slide > interiorDepth + EPS) {
    warnings.push(
      `${itemName} drawer ${index}: the ${formatInches(slide)} slide is longer than the ${formatInches(interiorDepth)} interior.`,
    )
  }
  if (settings.slide === 'undermount' && height > frontHeight - BLUM_HEIGHT_CLEARANCE_MM / 25.4 + 0.02) {
    warnings.push(
      `${itemName} drawer ${index}: Blum's maximum box height is the front opening minus 13/16".`,
    )
  }
  return { height, slide }
}

type BoxRequest = {
  itemId: string
  source: string
  keyPrefix: string
  namePrefix: string
  openingWidth: number
  boxHeight: number
  slideLength: number
  qty: number
  settings: {
    slide: SlideType
    sideClearance: number
    blumFormula: boolean
    manualDeduction: number
    sideThickness: number
    sideMaterialId: string
    bottomThickness: number
    bottomMaterialId: string
    bottomStyle: 'dado' | 'applied'
    dadoDepth: number
  }
}

export function buildDrawerBox(request: BoxRequest): BuildResult {
  const warnings: string[] = []
  const parts: Part[] = []
  const settings = request.settings
  const boxWidth = drawerOutsideWidth({
    openingWidth: request.openingWidth,
    slide: settings.slide,
    sideClearance: settings.sideClearance,
    blumFormula: settings.blumFormula,
    manualDeduction: settings.manualDeduction,
    sideThickness: settings.sideThickness,
  })
  const sideT = settings.sideThickness
  const qty = Math.max(1, Math.round(request.qty))
  if (settings.slide === 'undermount' && settings.blumFormula && sideT > 16 / 25.4 + 0.001) {
    warnings.push('Blum TANDEM sides are 5/8" maximum. These sides are thicker, so check the slide spec.')
  }
  if (settings.bottomStyle === 'dado' && settings.dadoDepth > sideT / 2 + EPS) {
    warnings.push(`The bottom groove is deeper than half the ${formatInches(sideT)} side.`)
  }

  const slideNote =
    settings.slide === 'side-mount'
      ? `Outside width allows ${formatInches(settings.sideClearance)} each side for the slides.`
      : settings.blumFormula
        ? `Blum TANDEM: inside width is the opening minus 42 mm. Outside width is ${formatInches(boxWidth)}.`
        : `Outside width is the opening minus ${formatInches(settings.manualDeduction)}.`

  const groove =
    settings.bottomStyle === 'dado'
      ? ` Groove ${formatInches(settings.bottomThickness)} wide × ${formatInches(settings.dadoDepth)} deep for the bottom.`
      : ''

  add(parts, warnings, {
    key: `${request.keyPrefix}-side`,
    itemId: request.itemId,
    source: request.source,
    name: `${request.namePrefix} · Side`,
    qty: 2 * qty,
    length: request.slideLength,
    width: request.boxHeight,
    thickness: sideT,
    materialId: settings.sideMaterialId,
    grainLocked: true,
    band: NO_BAND,
    note: `${slideNote}${groove}`,
  })

  const endLen = boxWidth - 2 * sideT
  add(parts, warnings, {
    key: `${request.keyPrefix}-end`,
    itemId: request.itemId,
    source: request.source,
    name: `${request.namePrefix} · Box front/back`,
    qty: 2 * qty,
    length: endLen,
    width: request.boxHeight,
    thickness: sideT,
    materialId: settings.sideMaterialId,
    grainLocked: true,
    band: NO_BAND,
    note: `Between the sides.${groove}`,
  })

  const bottom =
    settings.bottomStyle === 'dado'
      ? {
          length: endLen + 2 * Math.max(0, settings.dadoDepth),
          width: request.slideLength - 2 * sideT + 2 * Math.max(0, settings.dadoDepth),
          note: `Captured in a ${formatInches(settings.dadoDepth)} groove on all four sides.`,
        }
      : {
          length: boxWidth,
          width: request.slideLength,
          note: 'Screwed on under the box. This adds the bottom thickness below the sides.',
        }

  add(parts, warnings, {
    key: `${request.keyPrefix}-bottom`,
    itemId: request.itemId,
    source: request.source,
    name: `${request.namePrefix} · Bottom`,
    qty,
    length: bottom.length,
    width: bottom.width,
    thickness: settings.bottomThickness,
    materialId: settings.bottomMaterialId,
    grainLocked: false,
    band: NO_BAND,
    hardware: settings.slide === 'undermount' ? { underPairs: 1 } : { sidePairs: 1 },
    note: bottom.note,
  })

  return { parts, warnings }
}

function buildDrawerItem(item: DrawerItem): BuildResult {
  const params: DrawerParams = item.params
  const warnings: string[] = []
  if (!(params.openingWidth > 0) || !(params.openingHeight > 0) || !(params.interiorDepth > 0)) {
    return { parts: [], warnings: ['Opening width, height, and depth all need to be greater than zero.'] }
  }
  const height =
    params.boxHeight != null && params.boxHeight > 0
      ? params.boxHeight
      : params.slide === 'undermount'
        ? Math.max(2, params.openingHeight - BLUM_HEIGHT_CLEARANCE_MM / 25.4)
        : Math.max(2, params.openingHeight - 1)
  let slide = params.slideLength ?? 0
  if (!(params.slideLength != null && params.slideLength > 0)) {
    const suggested = suggestSlide(params.slide, params.interiorDepth)
    slide = suggested.length
    if (!suggested.fits) {
      warnings.push(
        `No standard slide fits in ${formatInches(params.interiorDepth)} of depth. The shortest one is listed anyway.`,
      )
    }
  } else if (slide > params.interiorDepth + EPS) {
    warnings.push(
      `The ${formatInches(slide)} slide is longer than the ${formatInches(params.interiorDepth)} interior.`,
    )
  }
  const built = buildDrawerBox({
    itemId: item.id,
    source: item.name,
    keyPrefix: 'box',
    namePrefix: item.name,
    openingWidth: params.openingWidth,
    boxHeight: height,
    slideLength: slide,
    qty: Math.max(1, Math.round(params.qty)),
    settings: params,
  })
  return { parts: built.parts, warnings: [...warnings, ...built.warnings] }
}

function buildCustom(item: CustomItem): BuildResult {
  const params = item.params
  const part: Part = {
    key: 'part',
    itemId: item.id,
    source: item.name,
    name: item.name,
    qty: params.qty,
    length: params.length,
    width: params.width,
    thickness: params.thickness,
    materialId: params.materialId,
    grainLocked: params.grainLocked,
    band: params.band,
    note: params.note.trim() || undefined,
  }
  const parts: Part[] = []
  const warnings: string[] = []
  add(parts, warnings, part)
  return { parts, warnings }
}

export function effectiveFrontHeights(item: CaseItem): number[] {
  if (item.type === 'bookshelf') return []
  const built = buildCase(item)
  return built.parts
    .filter((part) => part.key.startsWith('drawer-') && part.key.endsWith('-front'))
    .map((part) => part.length)
}

/** Outside box width for a cabinet drawer, from the interior opening. */
export function caseDrawerWidth(item: CaseItem): number {
  return drawerOutsideWidth({
    openingWidth: item.params.width - 2 * item.params.thickness,
    slide: item.params.drawers.slide,
    sideClearance: item.params.drawers.sideClearance,
    blumFormula: item.params.drawers.blumFormula,
    manualDeduction: item.params.drawers.manualDeduction,
    sideThickness: item.params.drawers.sideThickness,
  })
}

export { blumOutsideWidth }
