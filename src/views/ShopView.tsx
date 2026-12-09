import { useState } from 'react'
import { Field, selectClass } from '@/components/fields.tsx'
import { Button } from '@/components/ui/button.tsx'
import { Input } from '@/components/ui/input.tsx'
import { priceField, unitPrice } from '@/domain/materials.ts'
import type { ShopLine, ShoppingResult } from '@/domain/shopping.ts'
import type { Project } from '@/domain/types.ts'
import { money } from '@/domain/units.ts'
import { useStore } from '@/store/Store.tsx'

export function ShopView({ project, shop }: { project: Project; shop: ShoppingResult }) {
  const store = useStore()
  const [extraMaterial, setExtraMaterial] = useState(store.state.materials[0]?.id ?? '')
  const [extraQty, setExtraQty] = useState('1')
  const hardware = store.state.materials.filter((material) => material.category === 'hardware' || material.category === 'edgeband')

  return (
    <div className="space-y-4">
      <section className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-4">
        <Field label="Overage" hint="Extra percent on top of the nested sheets, boards, banding, and hardware. The layouts already include offcuts.">
          <Input
            inputMode="decimal"
            type="number"
            min={0}
            max={100}
            step="1"
            value={String(project.settings.overagePct)}
            onChange={(event) => {
              const overagePct = Math.max(0, Number(event.target.value) || 0)
              store.updateSettings(project.id, { ...project.settings, overagePct })
            }}
          />
        </Field>
      </section>

      <div className="flex items-center justify-between rounded-2xl border border-[var(--line)] bg-[var(--surface)] px-4 py-3">
        <span className="text-sm text-[var(--muted)]">Total</span>
        <span className="font-serif text-3xl">{money(shop.total)}</span>
      </div>

      {shop.lines.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-[var(--line)] px-4 py-8 text-center text-sm text-[var(--muted)]">
          Nothing to buy yet.
        </p>
      ) : (
        <ul className="overflow-hidden rounded-2xl border border-[var(--line)] bg-[var(--surface)]">
          {shop.lines.map((line) => (
            <li key={line.id} className="border-b border-[var(--line)] px-4 py-3 last:border-b-0">
              <ShopRow project={project} line={line} />
            </li>
          ))}
        </ul>
      )}

      <form
        className="space-y-3 rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-4"
        onSubmit={(event) => {
          event.preventDefault()
          const qty = Number(extraQty)
          if (!extraMaterial || !(qty > 0)) return
          store.addExtra(project.id, extraMaterial, qty)
        }}
      >
        <h2 className="font-serif text-xl">Add a line</h2>
        <p className="text-sm text-[var(--muted)]">Screws and slides are estimated. Add anything else you want on the list.</p>
        <Field label="Material">
          <select className={selectClass} value={extraMaterial} onChange={(event) => setExtraMaterial(event.target.value)}>
            {hardware.map((material) => (
              <option key={material.id} value={material.id}>{material.name}</option>
            ))}
          </select>
        </Field>
        <Field label="Quantity">
          <Input inputMode="decimal" value={extraQty} onChange={(event) => setExtraQty(event.target.value)} />
        </Field>
        <Button type="submit" variant="outline" className="w-full">Add to this project</Button>
      </form>
    </div>
  )
}

function ShopRow({ project, line }: { project: Project; line: ShopLine }) {
  const store = useStore()
  const material = store.state.materials.find((entry) => entry.id === line.materialId)
  const overridden = project.shopQty[line.id] != null
  const price = material ? unitPrice(material) : line.unitPrice
  return (
    <div className="space-y-2">
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="font-medium">{line.name}</div>
          <div className="text-sm text-[var(--muted)]">{line.detail}</div>
        </div>
        <div className="text-right font-mono text-sm">{money(line.qty * price)}</div>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <label className="block text-xs text-[var(--muted)]">
          Qty ({line.unit})
          <Input
            className="mt-1"
            inputMode="decimal"
            type="number"
            min={0}
            step="1"
            value={String(line.qty)}
            onChange={(event) => {
              const qty = Number(event.target.value)
              if (Number.isFinite(qty)) store.setShopQty(project.id, line.id, qty)
            }}
          />
        </label>
        <label className="block text-xs text-[var(--muted)]">
          Price
          <Input
            className="mt-1"
            inputMode="decimal"
            type="number"
            min={0}
            step="0.01"
            value={material ? String(price) : '0'}
            onChange={(event) => {
              if (!material) return
              const next = Number(event.target.value)
              if (!Number.isFinite(next)) return
              const field = priceField(material)
              store.updateMaterial({ ...material, [field]: next })
            }}
          />
        </label>
      </div>
      <div className="flex justify-between text-xs text-[var(--muted)]">
        {overridden ? (
          <button type="button" className="min-h-10 underline" onClick={() => store.setShopQty(project.id, line.id, null)}>
            Reset quantity
          </button>
        ) : (
          <span>Calculated {line.autoQty} {pluralUnit(line.autoQty, line.unit)}</span>
        )}
        {line.id.startsWith('extra:') ? (
          <button type="button" className="min-h-10 text-[var(--danger)]" onClick={() => store.removeExtra(project.id, line.id.slice(6))}>
            Remove
          </button>
        ) : null}
      </div>
    </div>
  )
}

function pluralUnit(qty: number, unit: string): string {
  if (unit === 'sheet') return qty === 1 ? 'sheet' : 'sheets'
  if (unit === 'pair') return qty === 1 ? 'pair' : 'pairs'
  return unit
}
