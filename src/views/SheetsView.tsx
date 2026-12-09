import { SheetDrawing } from '@/components/SheetDrawing.tsx'
import { MeasureField, Toggle } from '@/components/fields.tsx'
import { formatInches } from '@/domain/fractions.ts'
import type { PackedBoard } from '@/domain/lumber.ts'
import type { Project } from '@/domain/types.ts'
import type { ShoppingResult } from '@/domain/shopping.ts'
import type { UnitSystem } from '@/domain/units.ts'
import { useStore } from '@/store/Store.tsx'

export function SheetsView({ project, shop }: { project: Project; shop: ShoppingResult }) {
  const store = useStore()
  const unit = store.state.settings.units
  const settings = project.settings
  const nothing = shop.sheets.every((plan) => plan.result.sheets.length === 0) && shop.boards.every((plan) => plan.boards.length === 0)

  return (
    <div className="space-y-4">
      <section className="space-y-3 rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-4">
        <Toggle
          label="Respect grain"
          hint="Length stays on the long grain of the sheet. Backs and drawer bottoms may still turn."
          checked={settings.respectGrain}
          onCheckedChange={(respectGrain) => store.updateSettings(project.id, { ...settings, respectGrain })}
        />
        <MeasureField
          label="Saw kerf"
          unit={unit}
          value={settings.kerf}
          onChange={(kerf) => store.updateSettings(project.id, { ...settings, kerf: Math.max(0, kerf) })}
          hint="Left between cuts. 1/8″ is a typical cabinet saw."
        />
      </section>

      {shop.warnings.length > 0 ? (
        <div className="space-y-1 rounded-2xl bg-[var(--warn-bg)] px-4 py-3 text-sm text-[var(--warn)]">
          {shop.warnings.map((warning) => (
            <p key={warning}>{warning}</p>
          ))}
        </div>
      ) : null}

      {nothing ? (
        <p className="rounded-2xl border border-dashed border-[var(--line)] px-4 py-8 text-center text-sm text-[var(--muted)]">
          Nothing to lay out yet. Add a cabinet or a part first.
        </p>
      ) : null}

      {shop.sheets.map((plan) => (
        <section key={plan.materialId} className="space-y-3">
          <div className="flex items-end justify-between gap-3">
            <h2 className="font-serif text-2xl">{plan.materialName}</h2>
            <p className="text-right text-sm text-[var(--muted)]">
              {plan.result.sheets.length} {plan.result.sheets.length === 1 ? 'sheet' : 'sheets'}
              <span className="block font-mono">{Math.round(plan.result.wastePercent * 10) / 10}% offcut</span>
            </p>
          </div>
          <SheetSizeFields materialId={plan.materialId} unit={unit} />
          <p className="text-sm text-[var(--muted)]">
            Guillotine pack, best short side. The long direction of the drawing is the sheet length, where the face grain runs. Swipe a sheet sideways to read the labels.
          </p>
          {plan.result.sheets.map((sheet, index) => (
            <SheetDrawing key={index} sheet={sheet} index={index} total={plan.result.sheets.length} />
          ))}
        </section>
      ))}

      {shop.boards.map((plan) => (
        <section key={plan.materialId} className="space-y-3">
          <div>
            <h2 className="font-serif text-2xl">{plan.materialName}</h2>
            <p className="text-sm text-[var(--muted)]">
              {plan.boards.length} {plan.boards.length === 1 ? 'board' : 'boards'} · net {plan.netBoardFeet.toFixed(2)} bd ft · buy {plan.grossBoardFeet.toFixed(2)} bd ft
            </p>
          </div>
          {plan.boards.map((board, index) => (
            <BoardBar key={`${board.stockLength}-${index}`} board={board} kerf={settings.kerf} />
          ))}
        </section>
      ))}
    </div>
  )
}

function SheetSizeFields({ materialId, unit }: { materialId: string; unit: UnitSystem }) {
  const store = useStore()
  const material = store.state.materials.find((entry) => entry.id === materialId)
  if (!material || material.category !== 'sheet') return null
  return (
    <div className="grid grid-cols-2 gap-3">
      <MeasureField
        label="Sheet width"
        unit={unit}
        value={material.sheetWidth ?? 48}
        onChange={(sheetWidth) => store.updateMaterial({ ...material, sheetWidth })}
      />
      <MeasureField
        label="Sheet length"
        unit={unit}
        value={material.sheetLength ?? 96}
        onChange={(sheetLength) => store.updateMaterial({ ...material, sheetLength })}
      />
    </div>
  )
}

function BoardBar({ board, kerf }: { board: PackedBoard; kerf: number }) {
  const segments: { key: string; label: string; length: number; kind: 'cut' | 'kerf' | 'offcut' }[] = []
  board.cuts.forEach((cut, index) => {
    segments.push({ key: cut.id, label: cut.name.split(' · ').pop() ?? cut.name, length: cut.length, kind: 'cut' })
    if (index < board.cuts.length - 1) segments.push({ key: `${cut.id}-kerf`, label: '', length: kerf, kind: 'kerf' })
  })
  if (board.offcut > 0.01) segments.push({ key: 'off', label: 'offcut', length: board.offcut, kind: 'offcut' })
  return (
    <div className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-3">
      <div className="mb-2 flex justify-between text-sm">
        <span className="font-mono">{formatInches(board.stockLength)} stock</span>
        <span className="text-[var(--muted)]">{formatInches(board.offcut)} offcut</span>
      </div>
      <div className="flex h-14 overflow-hidden rounded-lg bg-[var(--surface-2)]">
        {segments.map((segment) => (
          <div
            key={segment.key}
            style={{ width: `${(segment.length / board.stockLength) * 100}%` }}
            className={
              segment.kind === 'cut'
                ? 'flex items-center justify-center overflow-hidden border-r border-[#3a2a1c]/30 bg-[#e7d3ae] px-1 text-[10px] text-[#2a2118]'
                : segment.kind === 'kerf'
                  ? 'bg-[#c65a2e]'
                  : 'bg-[repeating-linear-gradient(135deg,transparent,transparent_4px,rgba(0,0,0,0.08)_4px,rgba(0,0,0,0.08)_5px)]'
            }
            title={segment.label}
          >
            {segment.kind === 'cut' ? <span className="truncate">{segment.label}</span> : null}
          </div>
        ))}
      </div>
    </div>
  )
}
