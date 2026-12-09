import { createCase, createCustom, createProject } from './defaults.ts'
import { MAT } from './materials.ts'
import { NO_BAND } from './parts.ts'
import type { Project } from './types.ts'

/** Optional example. Nothing is written until the user asks for it. */
export function sampleProject(): Project {
  const sink = createCase('base', 'Base cabinet')
  sink.params = {
    ...sink.params,
    width: 36,
    height: 34.5,
    depth: 24,
    topStyle: 'stretchers',
    shelves: { count: 1, adjustable: true, thickness: 0.75 },
    doors: { ...sink.params.doors, count: 2, rows: 1 },
    drawers: { ...sink.params.drawers, count: 1, frontHeights: [6] },
  }

  const wall = createCase('wall', 'Wall cabinet')
  wall.params = {
    ...wall.params,
    width: 30,
    height: 36,
    depth: 12,
    shelves: { count: 2, adjustable: true, thickness: 0.75 },
    doors: { ...wall.params.doors, count: 2 },
  }

  const book = createCase('bookshelf', 'Bookcase')
  book.params = {
    ...book.params,
    width: 32,
    height: 72,
    depth: 11.25,
    shelves: { count: 4, adjustable: true, thickness: 0.75 },
  }

  const cleat = createCustom('Cleat')
  cleat.params = {
    length: 34.5,
    width: 1.5,
    thickness: 0.75,
    materialId: MAT.maple,
    qty: 2,
    grainLocked: true,
    band: { ...NO_BAND },
    note: 'Solid stock, cut to length.',
  }

  return createProject('Example project', [sink, wall, book, cleat])
}
