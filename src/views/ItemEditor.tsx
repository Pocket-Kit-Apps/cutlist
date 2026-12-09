import { Header, Page } from '@/components/Header.tsx'
import { CaseDiagram } from '@/components/Diagram.tsx'
import { Choice, Field, MeasureField, Stepper, Toggle, selectClass } from '@/components/fields.tsx'
import { Button } from '@/components/ui/button.tsx'
import { Input } from '@/components/ui/input.tsx'
import { buildItem, effectiveFrontHeights, SIDE_MOUNT_LENGTHS, UNDERMOUNT_LENGTHS } from '@/domain/build.ts'
import { formatMeasureSuffix } from '@/domain/units.ts'
import type { CaseItem, CaseParams, CustomItem, DrawerItem, Item, MaterialCategory } from '@/domain/types.ts'
import { useStore } from '@/store/Store.tsx'
import { useMemo, useState } from 'react'

const TYPE_LABEL: Record<Item['type'], string> = {
  base: 'Base cabinet',
  wall: 'Wall cabinet',
  tall: 'Tall cabinet',
  bookshelf: 'Bookshelf',
  drawer: 'Drawer box',
  custom: 'Custom part',
}

export function ItemEditor({
  projectId,
  item,
  onBack,
}: {
  projectId: string
  item: Item
  onBack: () => void
}) {
  const store = useStore()
  const [confirmDelete, setConfirmDelete] = useState(false)

  function commit(next: Item) {
    store.updateItem(projectId, next)
  }

  return (
    <>
      <Header onBack={onBack} backLabel="Items">
        <p className="text-xs uppercase tracking-wide text-[var(--muted)]">{TYPE_LABEL[item.type]}</p>
        <input
          aria-label="Item name"
          value={item.name}
          onChange={(event) => commit({ ...item, name: event.target.value })}
          className="w-full bg-transparent font-serif text-2xl outline-none"
        />
      </Header>
      <Page className="space-y-4 pb-16">
        {item.type === 'custom' ? (
          <CustomForm item={item} onChange={commit} />
        ) : item.type === 'drawer' ? (
          <DrawerForm item={item} onChange={commit} />
        ) : (
          <CaseForm item={item} onChange={commit} />
        )}
        <div className="grid gap-2">
          {item.overrides.length > 0 ? (
            <Button variant="outline" onClick={() => store.clearOverrides(projectId, item.id)}>
              Reset cut-list edits
            </Button>
          ) : null}
          <Button variant="outline" onClick={() => { const id = store.duplicateItem(projectId, item.id); if (id) onBack() }}>
            Duplicate
          </Button>
          <Button variant="danger" onClick={() => setConfirmDelete(true)}>
            Delete
          </Button>
        </div>
      </Page>
      {confirmDelete ? (
        <div className="fixed inset-0 z-50 grid place-items-end bg-black/50 p-4 sm:place-items-center">
          <div className="w-full max-w-sm rounded-3xl bg-[var(--surface)] p-4">
            <h2 className="font-serif text-2xl">Delete {item.name}?</h2>
            <p className="mt-2 text-sm text-[var(--muted)]">Its parts leave the cut list. This stays on this device only.</p>
            <div className="mt-4 grid gap-2">
              <Button variant="danger" onClick={() => { store.deleteItem(projectId, item.id); onBack() }}>Delete</Button>
              <Button variant="outline" onClick={() => setConfirmDelete(false)}>Cancel</Button>
            </div>
          </div>
        </div>
      ) : null}
    </>
  )
}

function CaseForm({ item, onChange }: { item: CaseItem; onChange: (item: CaseItem) => void }) {
  const store = useStore()
  const unit = store.state.settings.units
  const params = item.params
  const set = (partial: Partial<CaseParams>) => onChange({ ...item, params: { ...params, ...partial } })
  const built = useMemo(() => buildItem(item), [item])
  const heights = effectiveFrontHeights(item)
  const showToe = item.type !== 'wall'
  const showFronts = item.type !== 'bookshelf'

  return (
    <>
      <section className="space-y-3 rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-4">
        <h2 className="font-serif text-xl">Outside size</h2>
        <div className="grid grid-cols-3 gap-2">
          <MeasureField label="Width" unit={unit} value={params.width} onChange={(width) => set({ width })} />
          <MeasureField label="Height" unit={unit} value={params.height} onChange={(height) => set({ height })} />
          <MeasureField label="Depth" unit={unit} value={params.depth} onChange={(depth) => set({ depth })} />
        </div>
        <MaterialPick
          label="Carcass"
          value={params.carcassMaterialId}
          categories={['sheet', 'board']}
          onChange={(carcassMaterialId) => {
            const material = store.state.materials.find((entry) => entry.id === carcassMaterialId)
            set({
              carcassMaterialId,
              thickness: material?.thickness && material.thickness > 0 ? material.thickness : params.thickness,
            })
          }}
        />
        <MeasureField
          label="Thickness"
          unit={unit}
          value={params.thickness}
          hint="This is the thickness used in the joinery math."
          onChange={(thickness) => set({ thickness })}
        />
      </section>

      <section className="space-y-3 rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-4">
        <h2 className="font-serif text-xl">Joinery</h2>
        <Choice
          value={params.joinery}
          onChange={(joinery) => set({ joinery })}
          options={[
            { value: 'sides-full-height', label: 'Sides full height', hint: 'Top and bottom sit between the sides' },
            { value: 'horizontals-full-width', label: 'Full-width top & bottom', hint: 'Sides sit between them' },
          ]}
        />
        <CaseDiagram joinery={params.joinery} toe={showToe && params.toeKick.enabled} back={params.back.kind === 'inset'} />
        <details className="rounded-xl bg-[var(--surface-2)] p-3 text-sm leading-relaxed">
          <summary className="cursor-pointer font-medium">How these parts are sized</summary>
          <div className="mt-2 space-y-2 text-[var(--muted)]">
            <p>Width, height, and depth are the finished carcass, before the doors.</p>
            <p>With sides full height, the side blank is the full height and depth. Top, bottom, stretchers, and fixed shelves are cut to sit between the sides. A toe kick is a notch in that blank — the blank does not get smaller — plus a separate rail. The bottom is raised by the toe-kick height and shortened by the setback.</p>
            <p>With full-width top and bottom, those panels span the width. The sides sit between them and stop above the toe kick.</p>
            <p>An inset back sits in a rabbet and finishes flush. The rabbet is machining, so the side, top, and bottom blanks stay full size. The back blank is the interior opening plus the rabbet on each edge. Shelves stop at the inside face of the back. Adjustable shelves also lose the clearance on each end.</p>
          </div>
        </details>
      </section>

      {showToe ? (
        <section className="space-y-3 rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-4">
          <Toggle label="Toe kick" checked={params.toeKick.enabled} onCheckedChange={(enabled) => set({ toeKick: { ...params.toeKick, enabled } })} />
          {params.toeKick.enabled ? (
            <div className="grid grid-cols-2 gap-3">
              <MeasureField label="Height" unit={unit} value={params.toeKick.height} onChange={(height) => set({ toeKick: { ...params.toeKick, height } })} />
              <MeasureField label="Setback" unit={unit} value={params.toeKick.setback} onChange={(setback) => set({ toeKick: { ...params.toeKick, setback } })} />
            </div>
          ) : null}
        </section>
      ) : null}

      <section className="space-y-3 rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-4">
        <h2 className="font-serif text-xl">Back</h2>
        <Choice
          value={params.back.kind === 'none' ? 'none' : String(params.back.thickness)}
          onChange={(value) => {
            if (value === 'none') set({ back: { kind: 'none' } })
            else set({ back: { kind: 'inset', thickness: Number(value), rabbet: params.back.kind === 'inset' ? params.back.rabbet : 0.25 } })
          }}
          options={[
            { value: 'none', label: 'None' },
            { value: '0.25', label: '1/4″ inset' },
            { value: '0.5', label: '1/2″ inset' },
            { value: '0.75', label: '3/4″ inset' },
          ]}
        />
        {params.back.kind === 'inset' ? (
          <MeasureField
            label="Rabbet depth"
            unit={unit}
            value={params.back.rabbet}
            hint="How far the back tongues into each panel. The blank sizes do not change."
            onChange={(rabbet) => {
              if (params.back.kind !== 'inset') return
              set({ back: { kind: 'inset', thickness: params.back.thickness, rabbet } })
            }}
          />
        ) : null}
      </section>

      {item.type !== 'bookshelf' ? (
        <section className="space-y-3 rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-4">
          <h2 className="font-serif text-xl">Top</h2>
          <Choice
            value={params.topStyle}
            onChange={(topStyle) => set({ topStyle })}
            options={[
              { value: 'full', label: 'Full top' },
              { value: 'stretchers', label: 'Two stretchers' },
            ]}
          />
          {params.topStyle === 'stretchers' ? (
            <MeasureField label="Stretcher width" unit={unit} value={params.stretcherWidth} onChange={(stretcherWidth) => set({ stretcherWidth })} />
          ) : null}
        </section>
      ) : null}

      <section className="space-y-3 rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-4">
        <h2 className="font-serif text-xl">Shelves</h2>
        <Stepper label="Count" value={params.shelves.count} min={0} max={12} onChange={(count) => set({ shelves: { ...params.shelves, count } })} />
        <Choice
          value={params.shelves.adjustable ? 'adjustable' : 'fixed'}
          onChange={(value) => set({ shelves: { ...params.shelves, adjustable: value === 'adjustable' } })}
          options={[
            { value: 'adjustable', label: 'Adjustable', hint: 'Clearance each side, 4 pins' },
            { value: 'fixed', label: 'Fixed', hint: 'Full interior width' },
          ]}
        />
        {params.shelves.adjustable ? (
          <MeasureField label="Clearance each side" unit={unit} value={params.shelfClearance} onChange={(shelfClearance) => set({ shelfClearance })} />
        ) : null}
        <MeasureField label="Front setback" unit={unit} value={params.frontSetback} hint="Hold the shelf back from the front edge." onChange={(frontSetback) => set({ frontSetback })} />
        <MeasureField label="Shelf thickness" unit={unit} value={params.shelves.thickness} hint="1/4, 1/2, and 3/4 use the matching plywood." onChange={(thickness) => set({ shelves: { ...params.shelves, thickness } })} />
      </section>

      {showFronts ? (
        <section className="space-y-3 rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-4">
          <h2 className="font-serif text-xl">Fronts</h2>
          <MeasureField label="Reveal" unit={unit} value={params.reveal} hint="Full overlay. Gap at the edges and between fronts." onChange={(reveal) => set({ reveal })} />
          <Stepper label="Doors across" value={params.doors.count} min={0} max={4} onChange={(count) => set({ doors: { ...params.doors, count } })} />
          {params.doors.count > 0 && item.type !== 'wall' ? (
            <Toggle
              label="Upper and lower doors"
              checked={params.doors.rows >= 2}
              onCheckedChange={(checked) => set({ doors: { ...params.doors, rows: checked ? 2 : 1 } })}
            />
          ) : null}
          {params.doors.count > 0 ? (
            <>
              <MeasureField label="Door thickness" unit={unit} value={params.doors.thickness} onChange={(thickness) => set({ doors: { ...params.doors, thickness } })} />
              <MaterialPick label="Door material" value={params.doors.materialId} categories={['sheet']} onChange={(materialId) => set({ doors: { ...params.doors, materialId } })} />
            </>
          ) : null}
          <Stepper
            label="Drawers"
            value={params.drawers.count}
            min={0}
            max={6}
            onChange={(count) => set({ drawers: { ...params.drawers, count, frontHeights: [] } })}
          />
          {params.drawers.count > 0 ? (
            <>
              <p className="text-sm text-[var(--muted)]">Drawer fronts stack above the doors. Set a height for each, from the top.</p>
              {heights.map((height, index) => (
                <MeasureField
                  key={index}
                  label={`Drawer ${index + 1} front height`}
                  unit={unit}
                  value={height}
                  onChange={(next) => {
                    const frontHeights = heights.slice()
                    frontHeights[index] = next
                    set({ drawers: { ...params.drawers, frontHeights } })
                  }}
                />
              ))}
              <Choice
                label="Slides"
                value={params.drawers.slide}
                onChange={(slide) => set({ drawers: { ...params.drawers, slide } })}
                options={[
                  { value: 'side-mount', label: 'Side mount', hint: '1/2″ clear each side' },
                  { value: 'undermount', label: 'Undermount', hint: 'Blum TANDEM rule' },
                ]}
              />
              <details className="rounded-xl bg-[var(--surface-2)] p-3" open>
                <summary className="cursor-pointer font-medium">Drawer box</summary>
                <div className="mt-3 space-y-3">
                  {params.drawers.slide === 'side-mount' ? (
                    <MeasureField
                      label="Clearance each side"
                      unit={unit}
                      value={params.drawers.sideClearance}
                      onChange={(sideClearance) => set({ drawers: { ...params.drawers, sideClearance } })}
                    />
                  ) : (
                    <>
                      <Toggle
                        label="Blum TANDEM formula"
                        hint="Inside width = opening − 42 mm. Outside width adds both side thicknesses."
                        checked={params.drawers.blumFormula}
                        onCheckedChange={(blumFormula) => set({ drawers: { ...params.drawers, blumFormula } })}
                      />
                      {!params.drawers.blumFormula ? (
                        <MeasureField
                          label="Total width deduction"
                          unit={unit}
                          value={params.drawers.manualDeduction}
                          onChange={(manualDeduction) => set({ drawers: { ...params.drawers, manualDeduction } })}
                        />
                      ) : null}
                    </>
                  )}
                  <Field label="Slide length">
                    <select
                      className={selectClass}
                      value={params.drawers.slideLength ?? 'auto'}
                      onChange={(event) => {
                        const value = event.target.value
                        set({ drawers: { ...params.drawers, slideLength: value === 'auto' ? null : Number(value) } })
                      }}
                    >
                      <option value="auto">Longest that fits</option>
                      {(params.drawers.slide === 'undermount' ? UNDERMOUNT_LENGTHS : SIDE_MOUNT_LENGTHS).map((length) => (
                        <option key={length} value={length}>{formatMeasureSuffix(length, unit)}</option>
                      ))}
                    </select>
                  </Field>
                  <Toggle
                    label="Set box height"
                    hint="Otherwise the box is shorter than the front."
                    checked={params.drawers.boxHeight != null}
                    onCheckedChange={(on) => set({ drawers: { ...params.drawers, boxHeight: on ? (params.drawers.boxHeight ?? 4) : null } })}
                  />
                  {params.drawers.boxHeight != null ? (
                    <MeasureField label="Box height" unit={unit} value={params.drawers.boxHeight} onChange={(boxHeight) => set({ drawers: { ...params.drawers, boxHeight } })} />
                  ) : null}
                  <div className="grid grid-cols-2 gap-3">
                    <MeasureField label="Side thickness" unit={unit} value={params.drawers.sideThickness} onChange={(sideThickness) => set({ drawers: { ...params.drawers, sideThickness } })} />
                    <MeasureField label="Bottom thickness" unit={unit} value={params.drawers.bottomThickness} onChange={(bottomThickness) => set({ drawers: { ...params.drawers, bottomThickness } })} />
                  </div>
                  <MaterialPick label="Box sides" value={params.drawers.sideMaterialId} categories={['sheet']} onChange={(sideMaterialId) => set({ drawers: { ...params.drawers, sideMaterialId } })} />
                  <MaterialPick label="Box bottom" value={params.drawers.bottomMaterialId} categories={['sheet']} onChange={(bottomMaterialId) => set({ drawers: { ...params.drawers, bottomMaterialId } })} />
                  <Choice
                    value={params.drawers.bottomStyle}
                    onChange={(bottomStyle) => set({ drawers: { ...params.drawers, bottomStyle } })}
                    options={[
                      { value: 'dado', label: 'Bottom in a groove' },
                      { value: 'applied', label: 'Bottom applied' },
                    ]}
                  />
                  {params.drawers.bottomStyle === 'dado' ? (
                    <MeasureField label="Groove depth" unit={unit} value={params.drawers.dadoDepth} onChange={(dadoDepth) => set({ drawers: { ...params.drawers, dadoDepth } })} />
                  ) : null}
                </div>
              </details>
            </>
          ) : null}
        </section>
      ) : null}

      <section className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-4">
        <Toggle
          label="Band the front edges"
          hint="Sides, top or front stretcher, bottom, and shelves. Doors and drawer fronts are banded on all four edges."
          checked={params.bandCaseFronts}
          onCheckedChange={(bandCaseFronts) => set({ bandCaseFronts })}
        />
      </section>

      <Preview built={built} unit={unit} />
    </>
  )
}

function DrawerForm({ item, onChange }: { item: DrawerItem; onChange: (item: DrawerItem) => void }) {
  const store = useStore()
  const unit = store.state.settings.units
  const params = item.params
  const set = (partial: Partial<DrawerItem['params']>) => onChange({ ...item, params: { ...params, ...partial } })
  const built = useMemo(() => buildItem(item), [item])
  return (
    <section className="space-y-3 rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-4">
      <h2 className="font-serif text-xl">Opening</h2>
      <p className="text-sm leading-relaxed text-[var(--muted)]">
        Sides run the full depth. Front and back sit between the sides. A 1/4″ bottom in a groove is the default.
      </p>
      <Stepper label="Quantity" value={params.qty} min={1} max={20} onChange={(qty) => set({ qty })} />
      <div className="grid grid-cols-3 gap-2">
        <MeasureField label="Width" unit={unit} value={params.openingWidth} onChange={(openingWidth) => set({ openingWidth })} />
        <MeasureField label="Height" unit={unit} value={params.openingHeight} onChange={(openingHeight) => set({ openingHeight })} />
        <MeasureField label="Depth" unit={unit} value={params.interiorDepth} onChange={(interiorDepth) => set({ interiorDepth })} />
      </div>
      <Choice
        value={params.slide}
        onChange={(slide) => set({ slide })}
        options={[
          { value: 'side-mount', label: 'Side mount', hint: '1/2″ each side' },
          { value: 'undermount', label: 'Undermount', hint: 'Opening − 42 mm inside' },
        ]}
      />
      {params.slide === 'side-mount' ? (
        <MeasureField label="Clearance each side" unit={unit} value={params.sideClearance} onChange={(sideClearance) => set({ sideClearance })} />
      ) : (
        <>
          <Toggle label="Blum TANDEM formula" checked={params.blumFormula} onCheckedChange={(blumFormula) => set({ blumFormula })} hint="Inside width = opening − 42 mm." />
          {!params.blumFormula ? (
            <MeasureField label="Total width deduction" unit={unit} value={params.manualDeduction} onChange={(manualDeduction) => set({ manualDeduction })} />
          ) : null}
        </>
      )}
      <Field label="Slide length">
        <select
          className={selectClass}
          value={params.slideLength ?? 'auto'}
          onChange={(event) => set({ slideLength: event.target.value === 'auto' ? null : Number(event.target.value) })}
        >
          <option value="auto">Longest that fits</option>
          {(params.slide === 'undermount' ? UNDERMOUNT_LENGTHS : SIDE_MOUNT_LENGTHS).map((length) => (
            <option key={length} value={length}>{formatMeasureSuffix(length, unit)}</option>
          ))}
        </select>
      </Field>
      <Toggle
        label="Set box height"
        checked={params.boxHeight != null}
        onCheckedChange={(on) => set({ boxHeight: on ? (params.boxHeight ?? 4) : null })}
      />
      {params.boxHeight != null ? <MeasureField label="Box height" unit={unit} value={params.boxHeight} onChange={(boxHeight) => set({ boxHeight })} /> : null}
      <div className="grid grid-cols-2 gap-3">
        <MeasureField label="Side thickness" unit={unit} value={params.sideThickness} onChange={(sideThickness) => set({ sideThickness })} />
        <MeasureField label="Bottom thickness" unit={unit} value={params.bottomThickness} onChange={(bottomThickness) => set({ bottomThickness })} />
      </div>
      <MaterialPick label="Sides" value={params.sideMaterialId} categories={['sheet']} onChange={(sideMaterialId) => set({ sideMaterialId })} />
      <MaterialPick label="Bottom" value={params.bottomMaterialId} categories={['sheet']} onChange={(bottomMaterialId) => set({ bottomMaterialId })} />
      <Choice
        value={params.bottomStyle}
        onChange={(bottomStyle) => set({ bottomStyle })}
        options={[
          { value: 'dado', label: 'Groove' },
          { value: 'applied', label: 'Applied' },
        ]}
      />
      {params.bottomStyle === 'dado' ? (
        <MeasureField label="Groove depth" unit={unit} value={params.dadoDepth} onChange={(dadoDepth) => set({ dadoDepth })} />
      ) : null}
      <Preview built={built} unit={unit} />
    </section>
  )
}

function CustomForm({ item, onChange }: { item: CustomItem; onChange: (item: CustomItem) => void }) {
  const unit = useStore().state.settings.units
  const params = item.params
  const set = (partial: Partial<CustomItem['params']>) => onChange({ ...item, params: { ...params, ...partial } })
  return (
    <section className="space-y-3 rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-4">
      <p className="text-sm text-[var(--muted)]">Length is the grain direction.</p>
      <Stepper label="Quantity" value={params.qty} min={1} max={99} onChange={(qty) => set({ qty })} />
      <div className="grid grid-cols-2 gap-3">
        <MeasureField label="Length" unit={unit} value={params.length} onChange={(length) => set({ length })} />
        <MeasureField label="Width" unit={unit} value={params.width} onChange={(width) => set({ width })} />
      </div>
      <MeasureField label="Thickness" unit={unit} value={params.thickness} onChange={(thickness) => set({ thickness })} />
      <MaterialPick label="Material" value={params.materialId} categories={['sheet', 'board']} onChange={(materialId) => set({ materialId })} />
      <Toggle label="Grain must follow the length" checked={params.grainLocked} onCheckedChange={(grainLocked) => set({ grainLocked })} />
      <div className="grid grid-cols-2 gap-2">
        <Toggle label="Band front" checked={params.band.front} onCheckedChange={(front) => set({ band: { ...params.band, front } })} />
        <Toggle label="Band back" checked={params.band.back} onCheckedChange={(back) => set({ band: { ...params.band, back } })} />
        <Toggle label="Band left" checked={params.band.left} onCheckedChange={(left) => set({ band: { ...params.band, left } })} />
        <Toggle label="Band right" checked={params.band.right} onCheckedChange={(right) => set({ band: { ...params.band, right } })} />
      </div>
      <Field label="Note">
        <Input value={params.note} onChange={(event) => set({ note: event.target.value })} />
      </Field>
    </section>
  )
}

function MaterialPick({
  label,
  value,
  categories,
  onChange,
}: {
  label: string
  value: string
  categories: MaterialCategory[]
  onChange: (id: string) => void
}) {
  const materials = useStore().state.materials.filter((material) => categories.includes(material.category))
  return (
    <Field label={label}>
      <select className={selectClass} value={value} onChange={(event) => onChange(event.target.value)}>
        {!materials.some((material) => material.id === value) ? <option value={value}>Missing material</option> : null}
        {materials.map((material) => (
          <option key={material.id} value={material.id}>{material.name}</option>
        ))}
      </select>
    </Field>
  )
}

function Preview({ built, unit }: { built: ReturnType<typeof buildItem>; unit: ReturnType<typeof useStore>['state']['settings']['units'] }) {
  return (
    <section className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-4">
      <h2 className="font-serif text-xl">Parts from these inputs</h2>
      <p className="mt-1 text-sm text-[var(--muted)]">Fine-tune one piece on the Cut list. That edit sticks until you reset it.</p>
      {built.warnings.length > 0 ? (
        <div className="mt-3 space-y-1 rounded-xl bg-[var(--warn-bg)] px-3 py-2 text-sm text-[var(--warn)]">
          {built.warnings.map((warning) => (
            <p key={warning}>{warning}</p>
          ))}
        </div>
      ) : null}
      <ul className="mt-2">
        {built.parts.map((part) => (
          <li key={part.key} className="flex items-baseline justify-between gap-3 border-t border-[var(--line)] py-2 text-sm">
            <span>
              {part.name.split(' · ').pop()} <span className="text-[var(--muted)]">×{part.qty}</span>
            </span>
            <span className="font-mono text-xs">
              {formatMeasureSuffix(part.length, unit)} × {formatMeasureSuffix(part.width, unit)}
            </span>
          </li>
        ))}
      </ul>
    </section>
  )
}
