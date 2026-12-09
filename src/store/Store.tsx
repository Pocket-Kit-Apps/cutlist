import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { createItem, createProject, defaultProjectSettings } from '@/domain/defaults.ts'
import { normalizeProject } from '@/domain/export.ts'
import { uid } from '@/domain/id.ts'
import { defaultMaterials } from '@/domain/materials.ts'
import { sampleProject } from '@/domain/sample.ts'
import { compileProject } from '@/domain/build.ts'
import type {
  ExtraLine,
  Item,
  Material,
  PartOverride,
  Persisted,
  Project,
  ProjectSettings,
  ThemeChoice,
} from '@/domain/types.ts'
import type { UnitSystem } from '@/domain/units.ts'

const KEY = 'cutlist.v1'

function initialState(): Persisted {
  return {
    version: 1,
    seeded: true,
    settings: { units: 'in', theme: 'system' },
    materials: defaultMaterials(),
    projects: [],
  }
}

function blankState(settings: Persisted['settings']): Persisted {
  return {
    version: 1,
    seeded: true,
    settings,
    materials: defaultMaterials(),
    projects: [],
  }
}

export function loadState(): Persisted {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return initialState()
    const parsed = JSON.parse(raw) as Partial<Persisted>
    if (parsed.version !== 1 || !Array.isArray(parsed.projects) || !Array.isArray(parsed.materials)) {
      return initialState()
    }
    const theme = parsed.settings?.theme
    return {
      version: 1,
      seeded: true,
      settings: {
        units: parsed.settings?.units === 'mm' ? 'mm' : 'in',
        theme: theme === 'light' || theme === 'dark' || theme === 'system' ? theme : 'system',
      },
      materials: parsed.materials as Material[],
      projects: (parsed.projects as Project[]).map((project) =>
        normalizeProject({
          ...project,
          settings: project.settings ?? defaultProjectSettings(),
        }),
      ),
    }
  } catch {
    return initialState()
  }
}

export function saveState(state: Persisted): string | null {
  try {
    localStorage.setItem(KEY, JSON.stringify(state))
    return null
  } catch {
    return 'Could not save on this device. Storage may be full or blocked.'
  }
}

function mapProject(state: Persisted, id: string, update: (project: Project) => Project): Persisted {
  return {
    ...state,
    projects: state.projects.map((project) =>
      project.id === id ? { ...update(project), updatedAt: Date.now() } : project,
    ),
  }
}

function materialInUse(state: Persisted, id: string): boolean {
  for (const project of state.projects) {
    if (project.extras.some((extra) => extra.materialId === id)) return true
    if (compileProject(project).parts.some((part) => part.materialId === id)) return true
    for (const item of project.items) {
      if (item.overrides.some((override) => override.materialId === id)) return true
    }
  }
  return false
}

type StoreApi = {
  state: Persisted
  saveError: string | null
  setUnits: (units: UnitSystem) => void
  setTheme: (theme: ThemeChoice) => void
  updateMaterial: (material: Material) => void
  addMaterial: (material: Material) => void
  deleteMaterial: (id: string) => string | null
  createProject: (name: string) => string
  renameProject: (id: string, name: string) => void
  duplicateProject: (id: string) => string | null
  deleteProject: (id: string) => void
  updateSettings: (id: string, settings: ProjectSettings) => void
  addItem: (projectId: string, type: Item['type']) => string
  updateItem: (projectId: string, item: Item) => void
  deleteItem: (projectId: string, itemId: string) => void
  duplicateItem: (projectId: string, itemId: string) => string | null
  setOverride: (projectId: string, itemId: string, override: PartOverride) => void
  clearOverride: (projectId: string, itemId: string, key: string) => void
  clearOverrides: (projectId: string, itemId: string) => void
  setShopQty: (projectId: string, lineId: string, qty: number | null) => void
  addExtra: (projectId: string, materialId: string, qty: number) => void
  removeExtra: (projectId: string, extraId: string) => void
  replaceAll: (data: Persisted) => void
  importProject: (project: Project) => string
  loadSample: () => string
  eraseAll: () => void
}

const Ctx = createContext<StoreApi | null>(null)

export function StoreProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<Persisted>(loadState)
  const [saveError, setSaveError] = useState<string | null>(null)

  useEffect(() => {
    setSaveError(saveState(state))
  }, [state])

  const api = useMemo<StoreApi>(() => {
    return {
      state,
      saveError,
      setUnits: (units) => setState((current) => ({ ...current, settings: { ...current.settings, units } })),
      setTheme: (theme) => setState((current) => ({ ...current, settings: { ...current.settings, theme } })),
      updateMaterial: (material) =>
        setState((current) => ({
          ...current,
          materials: current.materials.map((existing) => (existing.id === material.id ? material : existing)),
        })),
      addMaterial: (material) => setState((current) => ({ ...current, materials: [...current.materials, material] })),
      deleteMaterial: (id) => {
        if (materialInUse(state, id)) return 'That material is used by a project. Change those parts first.'
        setState((current) => ({ ...current, materials: current.materials.filter((material) => material.id !== id) }))
        return null
      },
      createProject: (name) => {
        const project = createProject(name.trim() || 'Untitled project')
        setState((current) => ({ ...current, projects: [project, ...current.projects] }))
        return project.id
      },
      renameProject: (id, name) =>
        setState((current) => mapProject(current, id, (project) => ({ ...project, name: name.trim() || project.name }))),
      duplicateProject: (id) => {
        const source = state.projects.find((project) => project.id === id)
        if (!source) return null
        const copy = structuredClone(source)
        copy.id = uid()
        copy.name = `${source.name} copy`
        copy.createdAt = Date.now()
        copy.updatedAt = copy.createdAt
        copy.items = copy.items.map((item) => ({ ...item, id: uid() }))
        setState((current) => ({ ...current, projects: [copy, ...current.projects] }))
        return copy.id
      },
      deleteProject: (id) =>
        setState((current) => ({ ...current, projects: current.projects.filter((project) => project.id !== id) })),
      updateSettings: (id, settings) =>
        setState((current) => mapProject(current, id, (project) => ({ ...project, settings }))),
      addItem: (projectId, type) => {
        const item = createItem(type)
        setState((current) =>
          mapProject(current, projectId, (project) => ({ ...project, items: [...project.items, item] })),
        )
        return item.id
      },
      updateItem: (projectId, item) =>
        setState((current) =>
          mapProject(current, projectId, (project) => ({
            ...project,
            items: project.items.map((existing) => (existing.id === item.id ? item : existing)),
          })),
        ),
      deleteItem: (projectId, itemId) =>
        setState((current) =>
          mapProject(current, projectId, (project) => ({
            ...project,
            items: project.items.filter((item) => item.id !== itemId),
          })),
        ),
      duplicateItem: (projectId, itemId) => {
        const project = state.projects.find((entry) => entry.id === projectId)
        const source = project?.items.find((item) => item.id === itemId)
        if (!source) return null
        const copy = structuredClone(source)
        copy.id = uid()
        copy.name = `${source.name} copy`
        setState((current) =>
          mapProject(current, projectId, (entry) => ({ ...entry, items: [...entry.items, copy] })),
        )
        return copy.id
      },
      setOverride: (projectId, itemId, override) =>
        setState((current) =>
          mapProject(current, projectId, (project) => ({
            ...project,
            items: project.items.map((item) =>
              item.id === itemId
                ? { ...item, overrides: [...item.overrides.filter((entry) => entry.key !== override.key), override] }
                : item,
            ),
          })),
        ),
      clearOverride: (projectId, itemId, key) =>
        setState((current) =>
          mapProject(current, projectId, (project) => ({
            ...project,
            items: project.items.map((item) =>
              item.id === itemId ? { ...item, overrides: item.overrides.filter((entry) => entry.key !== key) } : item,
            ),
          })),
        ),
      clearOverrides: (projectId, itemId) =>
        setState((current) =>
          mapProject(current, projectId, (project) => ({
            ...project,
            items: project.items.map((item) => (item.id === itemId ? { ...item, overrides: [] } : item)),
          })),
        ),
      setShopQty: (projectId, lineId, qty) =>
        setState((current) =>
          mapProject(current, projectId, (project) => {
            const shopQty = { ...project.shopQty }
            if (qty === null) delete shopQty[lineId]
            else shopQty[lineId] = qty
            return { ...project, shopQty }
          }),
        ),
      addExtra: (projectId, materialId, qty) => {
        const extra: ExtraLine = { id: uid(), materialId, qty }
        setState((current) =>
          mapProject(current, projectId, (project) => ({ ...project, extras: [...project.extras, extra] })),
        )
      },
      removeExtra: (projectId, extraId) =>
        setState((current) =>
          mapProject(current, projectId, (project) => ({
            ...project,
            extras: project.extras.filter((extra) => extra.id !== extraId),
          })),
        ),
      replaceAll: (data) => setState({ ...data, version: 1, seeded: true }),
      importProject: (project) => {
        const copy = normalizeProject(structuredClone(project))
        copy.id = uid()
        copy.createdAt = Date.now()
        copy.updatedAt = copy.createdAt
        copy.items = copy.items.map((item) => ({ ...item, id: uid() }))
        setState((current) => ({ ...current, projects: [copy, ...current.projects] }))
        return copy.id
      },
      loadSample: () => {
        const project = sampleProject()
        setState((current) => ({ ...current, projects: [project, ...current.projects] }))
        return project.id
      },
      eraseAll: () => setState((current) => blankState(current.settings)),
    }
  }, [state, saveError])

  return <Ctx.Provider value={api}>{children}</Ctx.Provider>
}

export function useStore(): StoreApi {
  const value = useContext(Ctx)
  if (!value) throw new Error('useStore must be used inside StoreProvider')
  return value
}
