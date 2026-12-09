import { useState } from 'react'
import { Header, Page } from '@/components/Header.tsx'
import { Field, MeasureField, selectClass } from '@/components/fields.tsx'
import { Button } from '@/components/ui/button.tsx'
import { Input } from '@/components/ui/input.tsx'
import { uid } from '@/domain/id.ts'
import { priceField, unitPrice } from '@/domain/materials.ts'
import type { Material, MaterialCategory } from '@/domain/types.ts'
import { formatMeasure, parseToInches, type UnitSystem } from '@/domain/units.ts'
import { useStore } from '@/store/Store.tsx'

export function MaterialsView({ onBack }: { onBack: () => void }) {
  const store = useStore()
  const unit = store.state.settings.units
  const [adding, setAdding] = useState(false)
  const [draft, setDraft] = useState<Material>(() => blankMaterial())
  const [error, setError] = useState<string | null>(null)

  return (
    <>
      <Header onBack={onBack} backLabel="Back">
        <h1 className="font-serif text-2xl">Materials</h1>
        <p className="text-sm text-[var(--muted)]">Starter prices. Change them to your supplier.</p>
      </Header>
      <Page className="space-y-3 pb-16">
        {error ? <p className="rounded-xl bg-[var(--warn-bg)] px-3 py-2 text-sm text-[var(--warn)]">{error}</p> : null}
        {store.state.materials.map((material) => (
          <MaterialCard
            key={material.id}
            material={material}
            unit={unit}
            onChange={(next) => store.updateMaterial(next)}
            onDelete={() => {
              const message = store.deleteMaterial(material.id)
              setError(message)
            }}
          />
        ))}
        {adding ? (
          <form
            className="space-y-3 rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-4"
            onSubmit={(event) => {
              event.preventDefault()
              if (!draft.name.trim()) return
              store.addMaterial({ ...draft, name: draft.name.trim() })
              setDraft(blankMaterial())
              setAdding(false)
            }}
          >
            <Field label="Name">
              <Input value={draft.name} onChange={(event) => setDraft({ ...draft, name: event.target.value })} required />
            </Field>
            <Field label="Kind">
              <select
                className={selectClass}
                value={draft.category}
                onChange={(event) => setDraft(blankMaterial(event.target.value as MaterialCategory, draft.name))}
              >
                <option value="sheet">Sheet good</option>
                <option value="board">Solid board</option>
                <option value="edgeband">Edge banding</option>
                <option value="hardware">Hardware</option>
              </select>
            </Field>
            {draft.category === 'sheet' ? (
              <>
                <MeasureField label="Thickness" unit={unit} value={draft.thickness ?? 0.75} onChange={(thickness) => setDraft({ ...draft, thickness })} />
                <div className="grid grid-cols-2 gap-3">
                  <MeasureField label="Sheet width" unit={unit} value={draft.sheetWidth ?? 48} onChange={(sheetWidth) => setDraft({ ...draft, sheetWidth })} />
                  <MeasureField label="Sheet length" unit={unit} value={draft.sheetLength ?? 96} onChange={(sheetLength) => setDraft({ ...draft, sheetLength })} />
                </div>
              </>
            ) : null}
            {draft.category === 'board' ? (
              <>
                <div className="grid grid-cols-2 gap-3">
                  <MeasureField label="Thickness" unit={unit} value={draft.thickness ?? 0.75} onChange={(thickness) => setDraft({ ...draft, thickness })} />
                  <MeasureField label="Face width" unit={unit} value={draft.boardWidth ?? 1.5} onChange={(boardWidth) => setDraft({ ...draft, boardWidth })} />
                </div>
                <Field label="Stock lengths" hint="Separate with commas. Example: 96, 120">
                  <Input
                    defaultValue={(draft.stockLengths ?? [96]).map((length) => formatMeasure(length, unit)).join(', ')}
                    onBlur={(event) => {
                      const stockLengths = event.target.value
                        .split(/[,]+/)
                        .map((token) => parseToInches(token.trim(), unit))
                        .filter((length): length is number => length !== null && length > 0)
                      setDraft({ ...draft, stockLengths: stockLengths.length > 0 ? stockLengths : [96] })
                    }}
                  />
                </Field>
              </>
            ) : null}
            <PriceField material={draft} onChange={(price) => setDraft(withPrice(draft, price))} />
            <div className="grid grid-cols-2 gap-2">
              <Button type="submit">Add</Button>
              <Button type="button" variant="outline" onClick={() => setAdding(false)}>Cancel</Button>
            </div>
          </form>
        ) : (
          <Button className="w-full" variant="outline" onClick={() => setAdding(true)}>Add a material</Button>
        )}
      </Page>
    </>
  )
}

function MaterialCard({
  material,
  unit,
  onChange,
  onDelete,
}: {
  material: Material
  unit: UnitSystem
  onChange: (material: Material) => void
  onDelete: () => void
}) {
  return (
    <article className="space-y-3 rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="font-medium">{material.name}</h2>
          <p className="text-sm text-[var(--muted)]">
            {labelFor(material)}
            {material.role ? ' · used by the shopping list' : ''}
          </p>
        </div>
        <button type="button" className="min-h-10 px-2 text-sm text-[var(--danger)]" onClick={onDelete}>
          Delete
        </button>
      </div>
      <Field label="Name">
        <Input value={material.name} onChange={(event) => onChange({ ...material, name: event.target.value })} />
      </Field>
      {material.category === 'sheet' ? (
        <div className="grid grid-cols-2 gap-3">
          <MeasureField label="Width" unit={unit} value={material.sheetWidth ?? 48} onChange={(sheetWidth) => onChange({ ...material, sheetWidth })} />
          <MeasureField label="Length" unit={unit} value={material.sheetLength ?? 96} onChange={(sheetLength) => onChange({ ...material, sheetLength })} />
        </div>
      ) : null}
      {material.category === 'board' ? (
        <Field label="Stock lengths" hint="Separate with commas.">
          <Input
            key={(material.stockLengths ?? []).join(',')}
            defaultValue={(material.stockLengths ?? []).map((length) => formatMeasure(length, unit)).join(', ')}
            onBlur={(event) => {
              const stockLengths = event.target.value
                .split(/[,]+/)
                .map((token) => parseToInches(token.trim(), unit))
                .filter((length): length is number => length !== null && length > 0)
              if (stockLengths.length > 0) onChange({ ...material, stockLengths })
            }}
          />
        </Field>
      ) : null}
      <PriceField material={material} onChange={(price) => onChange(withPrice(material, price))} />
    </article>
  )
}

function PriceField({ material, onChange }: { material: Material; onChange: (price: number) => void }) {
  const price = unitPrice(material)
  return (
    <Field label={priceLabel(material)}>
      <Input
        inputMode="decimal"
        type="number"
        min={0}
        step="0.01"
        value={Number.isFinite(price) ? String(price) : ''}
        onChange={(event) => onChange(event.target.value === '' ? 0 : Number(event.target.value))}
      />
    </Field>
  )
}

function withPrice(material: Material, price: number): Material {
  const field = priceField(material)
  return { ...material, [field]: price }
}

function priceLabel(material: Material): string {
  switch (material.category) {
    case 'sheet':
      return 'Price per sheet'
    case 'board':
      return 'Price per board foot'
    case 'edgeband':
      return 'Price per foot'
    case 'hardware':
      return 'Price each'
  }
}

function labelFor(material: Material): string {
  switch (material.category) {
    case 'sheet':
      return 'Sheet good'
    case 'board':
      return 'Solid board'
    case 'edgeband':
      return 'Edge banding'
    case 'hardware':
      return 'Hardware'
  }
}

function blankMaterial(category: MaterialCategory = 'sheet', name = ''): Material {
  const id = uid()
  if (category === 'board') {
    return { id, name, category, thickness: 0.75, boardWidth: 1.5, stockLengths: [96], pricePerBoardFoot: 0 }
  }
  if (category === 'edgeband') return { id, name, category, pricePerFoot: 0 }
  if (category === 'hardware') return { id, name, category, priceEach: 0 }
  return { id, name, category: 'sheet', thickness: 0.75, sheetWidth: 48, sheetLength: 96, pricePerSheet: 0 }
}
