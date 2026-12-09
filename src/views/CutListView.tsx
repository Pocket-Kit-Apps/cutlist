import { useMemo, useState } from 'react'
import { Field, MeasureField, Stepper, Toggle, selectClass } from '@/components/fields.tsx'
import { Button } from '@/components/ui/button.tsx'
import { Input } from '@/components/ui/input.tsx'
import { Modal } from '@/components/ui/dialog.tsx'
import { buildItem } from '@/domain/build.ts'
import { materialById } from '@/domain/materials.ts'
import { isOverridden } from '@/domain/parts.ts'
import type { BandEdges, Material, Part, PartOverride, Project } from '@/domain/types.ts'
import { formatMeasureSuffix, type UnitSystem } from '@/domain/units.ts'
import { useStore } from '@/store/Store.tsx'

export function CutListView({ project, parts }: { project: Project; parts: Part[] }) {
  const store = useStore()
  const unit = store.state.settings.units
  const [editing, setEditing] = useState<Part | null>(null)
  const groups = useMemo(() => groupParts(parts, store.state.materials), [parts, store.state.materials])

  return (
    <div className="space-y-4">
      {parts.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-[var(--line)] px-4 py-8 text-center text-sm text-[var(--muted)]">
          This project has no parts yet. Add a cabinet from the Items tab.
        </p>
      ) : null}
      {groups.map((group) => (
        <section key={group.id} className="overflow-hidden rounded-2xl border border-[var(--line)] bg-[var(--surface)]">
          <h2 className="border-b border-[var(--line)] px-4 py-3 font-serif text-lg">{group.title}</h2>
          <ul>
            {group.parts.map((part) => {
              const item = project.items.find((entry) => entry.id === part.itemId)
              const edited = item ? isOverridden(item.overrides, part.key) : false
              return (
                <li key={`${part.itemId}:${part.key}`} className="border-b border-[var(--line)] last:border-b-0">
                  <button type="button" onClick={() => setEditing(part)} className="flex w-full min-h-16 items-center gap-3 px-4 py-3 text-left">
                    <span className="min-w-0 flex-1">
                      <span className="block text-xs text-[var(--muted)]">{part.source}</span>
                      <span className="block truncate font-medium">
                        {shortName(part)}
                        {edited ? <span className="ml-2 text-xs font-normal text-[var(--accent)]">Edited</span> : null}
                      </span>
                      <span className="block text-sm text-[var(--muted)]">{bandLabel(part.band)} · {part.grainLocked ? 'grain along length' : 'grain either way'}</span>
                    </span>
                    <span className="text-right font-mono text-sm leading-5">
                      <span className="block">×{part.qty}</span>
                      <span className="block">{formatMeasureSuffix(part.length, unit)}</span>
                      <span className="block text-[var(--muted)]">{formatMeasureSuffix(part.width, unit)} × {formatMeasureSuffix(part.thickness, unit)}</span>
                    </span>
                  </button>
                </li>
              )
            })}
          </ul>
        </section>
      ))}
      {editing ? (
        <PartDialog
          project={project}
          part={editing}
          unit={unit}
          onClose={() => setEditing(null)}
        />
      ) : null}
    </div>
  )
}

function PartDialog({ project, part, unit, onClose }: { project: Project; part: Part; unit: UnitSystem; onClose: () => void }) {
  const store = useStore()
  const item = project.items.find((entry) => entry.id === part.itemId)
  const generated = item ? buildItem(item).parts.find((candidate) => candidate.key === part.key) : undefined
  const [draft, setDraft] = useState<Part>(part)
  const materials = store.state.materials.filter((material) => material.category === 'sheet' || material.category === 'board')

  if (!item || !generated) return null

  function save(next: Part) {
    const override = diffOverride(generated!, next)
    if (override) store.setOverride(project.id, item!.id, override)
    else store.clearOverride(project.id, item!.id, next.key)
    onClose()
  }

  return (
    <Modal open onOpenChange={(open) => !open && onClose()} title={shortName(draft)} description={draft.source}>
      <div className="space-y-3">
        <Field label="Name">
          <Input value={draft.name} onChange={(event) => setDraft({ ...draft, name: event.target.value })} />
        </Field>
        <Stepper label="Quantity" value={draft.qty} min={1} max={99} onChange={(qty) => setDraft({ ...draft, qty })} />
        <div className="grid grid-cols-2 gap-3">
          <MeasureField label="Length (grain)" unit={unit} value={draft.length} onChange={(length) => setDraft({ ...draft, length })} />
          <MeasureField label="Width" unit={unit} value={draft.width} onChange={(width) => setDraft({ ...draft, width })} />
        </div>
        <MeasureField label="Thickness" unit={unit} value={draft.thickness} onChange={(thickness) => setDraft({ ...draft, thickness })} />
        <Button variant="outline" className="w-full" onClick={() => setDraft({ ...draft, length: draft.width, width: draft.length })}>
          Turn grain
        </Button>
        <Field label="Material">
          <select className={selectClass} value={draft.materialId} onChange={(event) => setDraft({ ...draft, materialId: event.target.value })}>
            {materials.map((material) => (
              <option key={material.id} value={material.id}>{material.name}</option>
            ))}
          </select>
        </Field>
        <Toggle label="Grain must follow the length" checked={draft.grainLocked} onCheckedChange={(grainLocked) => setDraft({ ...draft, grainLocked })} />
        <div className="grid grid-cols-2 gap-2">
          <Toggle label="Band front" checked={draft.band.front} onCheckedChange={(front) => setDraft({ ...draft, band: { ...draft.band, front } })} />
          <Toggle label="Band back" checked={draft.band.back} onCheckedChange={(back) => setDraft({ ...draft, band: { ...draft.band, back } })} />
          <Toggle label="Band left" checked={draft.band.left} onCheckedChange={(left) => setDraft({ ...draft, band: { ...draft.band, left } })} />
          <Toggle label="Band right" checked={draft.band.right} onCheckedChange={(right) => setDraft({ ...draft, band: { ...draft.band, right } })} />
        </div>
        {draft.note ? <p className="text-sm leading-relaxed text-[var(--muted)]">{draft.note}</p> : null}
        <Button className="w-full" onClick={() => save(draft)}>Save part</Button>
        <Button variant="outline" className="w-full" onClick={() => { store.clearOverride(project.id, item.id, part.key); onClose() }}>
          Reset to the template
        </Button>
        <Button
          variant="danger"
          className="w-full"
          onClick={() => {
            store.setOverride(project.id, item.id, { key: part.key, exclude: true })
            onClose()
          }}
        >
          Remove from this cut list
        </Button>
      </div>
    </Modal>
  )
}

function diffOverride(generated: Part, edited: Part): PartOverride | null {
  const override: PartOverride = { key: generated.key }
  let changed = false
  if (edited.name !== generated.name) {
    override.name = edited.name
    changed = true
  }
  if (edited.qty !== generated.qty) {
    override.qty = edited.qty
    changed = true
  }
  if (Math.abs(edited.length - generated.length) > 1e-6) {
    override.length = edited.length
    changed = true
  }
  if (Math.abs(edited.width - generated.width) > 1e-6) {
    override.width = edited.width
    changed = true
  }
  if (Math.abs(edited.thickness - generated.thickness) > 1e-6) {
    override.thickness = edited.thickness
    changed = true
  }
  if (edited.materialId !== generated.materialId) {
    override.materialId = edited.materialId
    changed = true
  }
  if (edited.grainLocked !== generated.grainLocked) {
    override.grainLocked = edited.grainLocked
    changed = true
  }
  if (JSON.stringify(edited.band) !== JSON.stringify(generated.band)) {
    override.band = edited.band
    changed = true
  }
  return changed ? override : null
}

function groupParts(parts: Part[], materials: Material[]) {
  const groups = new Map<string, { id: string; title: string; thickness: number; parts: Part[] }>()
  for (const part of parts) {
    const material = materialById(materials, part.materialId)
    const title = material?.name ?? 'Unknown material'
    const existing = groups.get(part.materialId)
    if (existing) existing.parts.push(part)
    else groups.set(part.materialId, { id: part.materialId, title, thickness: part.thickness, parts: [part] })
  }
  return [...groups.values()].sort((a, b) => b.thickness - a.thickness || a.title.localeCompare(b.title))
}

function shortName(part: Part): string {
  const prefix = `${part.source} · `
  return part.name.startsWith(prefix) ? part.name.slice(prefix.length) : part.name
}

function bandLabel(band: BandEdges): string {
  const edges = [band.front && 'front', band.back && 'back', band.left && 'left', band.right && 'right'].filter(Boolean)
  if (edges.length === 0) return 'no edge band'
  if (edges.length === 4) return 'banded all edges'
  return `band ${edges.join(', ')}`
}
