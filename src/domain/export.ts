import { formatInches } from './fractions.ts'
import type { Material, Part, Persisted, Project } from './types.ts'
import { materialById } from './materials.ts'

export function cutListCsv(projectName: string, parts: Part[], materials: Material[]): string {
  const header = [
    'Project',
    'Item',
    'Part',
    'Qty',
    'Length (in)',
    'Width (in)',
    'Thickness (in)',
    'Length',
    'Width',
    'Thickness',
    'Material',
    'Grain',
    'Band front',
    'Band back',
    'Band left',
    'Band right',
    'Notes',
  ]
  const rows = parts.map((part) => {
    const material = materialById(materials, part.materialId)
    return [
      projectName,
      part.source,
      part.name,
      part.qty,
      round4(part.length),
      round4(part.width),
      round4(part.thickness),
      formatInches(part.length),
      formatInches(part.width),
      formatInches(part.thickness),
      material?.name ?? part.materialId,
      part.grainLocked ? 'along length' : 'either way',
      part.band.front ? 'yes' : '',
      part.band.back ? 'yes' : '',
      part.band.left ? 'yes' : '',
      part.band.right ? 'yes' : '',
      part.note ?? '',
    ]
  })
  return [header, ...rows].map((row) => row.map(csvCell).join(',')).join('\n')
}

function csvCell(value: string | number): string {
  const text = String(value)
  if (/[",\n]/.test(text)) return `"${text.replace(/"/g, '""')}"`
  return text
}

function round4(value: number): number {
  return Math.round(value * 10000) / 10000
}

export type BackupFile = {
  app: 'cutlist'
  version: 1
  exportedAt: string
  data: Persisted
}

export type ProjectFile = {
  app: 'cutlist'
  version: 1
  kind: 'project'
  project: Project
}

export function serializeBackup(data: Persisted): string {
  const file: BackupFile = {
    app: 'cutlist',
    version: 1,
    exportedAt: new Date().toISOString(),
    data,
  }
  return JSON.stringify(file, null, 2)
}

export function serializeProject(project: Project): string {
  const file: ProjectFile = { app: 'cutlist', version: 1, kind: 'project', project }
  return JSON.stringify(file, null, 2)
}

export function parseBackup(text: string): { ok: true; data: Persisted } | { ok: false; error: string } {
  const parsed = parseJson(text)
  if (!parsed.ok) return parsed
  const value = parsed.value
  if (!isRecord(value) || value.app !== 'cutlist' || value.version !== 1) {
    return { ok: false, error: 'That file is not a Cut List backup.' }
  }
  const data = value.data
  if (!isRecord(data) || !Array.isArray(data.projects) || !Array.isArray(data.materials)) {
    return { ok: false, error: 'The backup is missing projects or materials.' }
  }
  for (const project of data.projects) {
    const checked = checkProject(project)
    if (!checked.ok) return checked
  }
  const persisted: Persisted = {
    version: 1,
    seeded: true,
    settings:
      isRecord(data.settings) && (data.settings.units === 'in' || data.settings.units === 'mm')
        ? {
            units: data.settings.units,
            theme:
              data.settings.theme === 'light' || data.settings.theme === 'dark' || data.settings.theme === 'system'
                ? data.settings.theme
                : 'system',
          }
        : { units: 'in', theme: 'system' },
    materials: data.materials as Persisted['materials'],
    projects: (data.projects as Project[]).map(normalizeProject),
  }
  return { ok: true, data: persisted }
}

export function parseProjectFile(text: string): { ok: true; project: Project } | { ok: false; error: string } {
  const parsed = parseJson(text)
  if (!parsed.ok) return parsed
  const value = parsed.value
  if (!isRecord(value) || value.app !== 'cutlist' || value.version !== 1) {
    return { ok: false, error: 'That file is not a Cut List project.' }
  }
  const project = value.kind === 'project' ? value.project : value
  const checked = checkProject(project)
  if (!checked.ok) return checked
  return { ok: true, project: normalizeProject(project as Project) }
}

function parseJson(text: string): { ok: true; value: unknown } | { ok: false; error: string } {
  try {
    return { ok: true, value: JSON.parse(text) as unknown }
  } catch {
    return { ok: false, error: 'That file is not valid JSON.' }
  }
}

function checkProject(value: unknown): { ok: true } | { ok: false; error: string } {
  if (!isRecord(value) || typeof value.name !== 'string' || !Array.isArray(value.items)) {
    return { ok: false, error: 'A project in that file is missing a name or its items.' }
  }
  for (const item of value.items) {
    if (!isRecord(item) || typeof item.type !== 'string' || !isRecord(item.params)) {
      return { ok: false, error: `“${value.name}” has an item Cut List cannot read.` }
    }
  }
  return { ok: true }
}

export function normalizeProject(project: Project): Project {
  return {
    ...project,
    extras: Array.isArray(project.extras) ? project.extras : [],
    shopQty: project.shopQty ?? {},
    settings: project.settings ?? { kerf: 0.125, respectGrain: true, overagePct: 0 },
    items: project.items.map((item) => ({ ...item, overrides: item.overrides ?? [] })),
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}
