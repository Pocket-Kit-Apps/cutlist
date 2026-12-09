import { Copy, Printer, Share2, Trash2 } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { Header, Page } from '@/components/Header.tsx'
import { SheetDrawing } from '@/components/SheetDrawing.tsx'
import { Button } from '@/components/ui/button.tsx'
import { Modal } from '@/components/ui/dialog.tsx'
import { compileProject } from '@/domain/build.ts'
import { cutListCsv, parseProjectFile, serializeProject } from '@/domain/export.ts'
import { slug } from '@/domain/id.ts'
import { buildShoppingList } from '@/domain/shopping.ts'
import type { Item, Project } from '@/domain/types.ts'
import { formatMeasureSuffix, money } from '@/domain/units.ts'
import { downloadText, pickJsonFile, shareOrDownload } from '@/lib/files.ts'
import { useStore } from '@/store/Store.tsx'
import { CutListView } from '@/views/CutListView.tsx'
import { SheetsView } from '@/views/SheetsView.tsx'
import { ShopView } from '@/views/ShopView.tsx'

export type Tab = 'items' | 'cuts' | 'sheets' | 'shop'

const TABS: { id: Tab; label: string }[] = [
  { id: 'items', label: 'Items' },
  { id: 'cuts', label: 'Cuts' },
  { id: 'sheets', label: 'Sheets' },
  { id: 'shop', label: 'Shop' },
]

const TYPE_LABEL: Record<Item['type'], string> = {
  base: 'Base',
  wall: 'Wall',
  tall: 'Tall',
  bookshelf: 'Shelf',
  drawer: 'Drawer',
  custom: 'Part',
}

export function ProjectView({
  project,
  tab,
  onTab,
  onBack,
  onOpenItem,
  onOpenNew,
}: {
  project: Project
  tab: Tab
  onTab: (tab: Tab) => void
  onBack: () => void
  onOpenItem: (id: string) => void
  onOpenNew: (id: string) => void
}) {
  const store = useStore()
  const unit = store.state.settings.units
  const [menu, setMenu] = useState(false)
  const [message, setMessage] = useState<string | null>(null)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [name, setName] = useState(project.name)
  useEffect(() => setName(project.name), [project.id, project.name])
  const model = useMemo(() => {
    const compiled = compileProject(project)
    const shop = buildShoppingList({
      parts: compiled.parts,
      materials: store.state.materials,
      settings: project.settings,
      extras: project.extras,
      qtyOverrides: project.shopQty,
    })
    return { parts: compiled.parts, warnings: compiled.warnings, shop }
  }, [project, store.state.materials])

  return (
    <>
      <Header
        onBack={onBack}
        backLabel="Projects"
        actions={
          <button type="button" className="grid size-12 place-items-center rounded-xl text-xl" aria-label="Project actions" onClick={() => setMenu(true)}>
            ···
          </button>
        }
      >
        <input
          aria-label="Project name"
          value={name}
          onChange={(event) => setName(event.target.value)}
          onBlur={() => {
            const next = name.trim() || 'Untitled project'
            setName(next)
            if (next !== project.name) store.renameProject(project.id, next)
          }}
          className="w-full bg-transparent font-serif text-2xl outline-none"
        />
      </Header>
      <Page className="pb-28">
        {message ? <p className="mb-3 rounded-xl bg-[var(--warn-bg)] px-3 py-2 text-sm text-[var(--warn)]">{message}</p> : null}
        {tab === 'items' ? (
          <div className="space-y-3">
            {project.items.length === 0 ? (
              <p className="rounded-2xl border border-dashed border-[var(--line)] px-4 py-8 text-center text-sm text-[var(--muted)]">
                Add a base, wall, tall cabinet, bookshelf, drawer box, or a single part.
              </p>
            ) : (
              project.items.map((item) => {
                const count = model.parts.filter((part) => part.itemId === item.id).length
                const warn = model.warnings.find((entry) => entry.itemId === item.id)
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onOpenItem(item.id)}
                    className="flex w-full min-h-20 items-center justify-between gap-3 rounded-2xl border border-[var(--line)] bg-[var(--surface)] px-4 py-3 text-left"
                  >
                    <span>
                      <span className="block text-xs uppercase tracking-wide text-[var(--muted)]">{TYPE_LABEL[item.type]}</span>
                      <span className="block font-serif text-xl">{item.name}</span>
                      <span className="block text-sm text-[var(--muted)]">{sizeLabel(item, unit)} · {count} {count === 1 ? 'line' : 'lines'}</span>
                      {warn ? <span className="block text-sm text-[var(--warn)]">{warn.messages[0]}</span> : null}
                    </span>
                    <span aria-hidden className="text-[var(--muted)]">›</span>
                  </button>
                )
              })
            )}
            <AddItem
              onAdd={(type) => {
                const id = store.addItem(project.id, type)
                onOpenNew(id)
              }}
            />
          </div>
        ) : null}
        {tab === 'cuts' ? <CutListView project={project} parts={model.parts} /> : null}
        {tab === 'sheets' ? <SheetsView project={project} shop={model.shop} /> : null}
        {tab === 'shop' ? <ShopView project={project} shop={model.shop} /> : null}
      </Page>

      <nav className="no-print fixed inset-x-0 bottom-0 z-30 border-t border-[var(--line)] bg-[var(--bg)]/95 backdrop-blur">
        <div className="mx-auto grid max-w-5xl grid-cols-4 pb-[env(safe-area-inset-bottom)]">
          {TABS.map((entry) => (
            <button
              key={entry.id}
              type="button"
              role="tab"
              aria-selected={tab === entry.id}
              onClick={() => onTab(entry.id)}
              className={`min-h-14 text-sm font-medium ${tab === entry.id ? 'text-[var(--accent)]' : 'text-[var(--muted)]'}`}
            >
              {entry.label}
            </button>
          ))}
        </div>
      </nav>

      <div className="print-only mx-auto max-w-5xl px-4 py-4 text-black">
        <h1 className="font-serif text-3xl">{project.name}</h1>
        <p className="mt-1 text-sm">Cut list and sheet layouts. Kerf {formatMeasureSuffix(project.settings.kerf, 'in')}.</p>
        <table className="mt-4 w-full border-collapse text-sm">
          <thead>
            <tr>
              {['Item', 'Part', 'Qty', 'Length', 'Width', 'Thick'].map((heading) => (
                <th key={heading} className="border-b border-black px-1 py-1 text-left">{heading}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {model.parts.map((part) => (
              <tr key={`${part.itemId}:${part.key}`}>
                <td className="border-b border-neutral-300 px-1 py-1">{part.source}</td>
                <td className="border-b border-neutral-300 px-1 py-1">{part.name.split(' · ').pop()}</td>
                <td className="border-b border-neutral-300 px-1 py-1">{part.qty}</td>
                <td className="border-b border-neutral-300 px-1 py-1 font-mono">{formatMeasureSuffix(part.length, 'in')}</td>
                <td className="border-b border-neutral-300 px-1 py-1 font-mono">{formatMeasureSuffix(part.width, 'in')}</td>
                <td className="border-b border-neutral-300 px-1 py-1 font-mono">{formatMeasureSuffix(part.thickness, 'in')}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="mt-6 space-y-4">
          {model.shop.sheets.flatMap((plan) =>
            plan.result.sheets.map((sheet, index) => (
              <SheetDrawing key={`${plan.materialId}-${index}`} sheet={sheet} index={index} total={plan.result.sheets.length} compact />
            )),
          )}
        </div>
        <p className="mt-4 text-sm">Shopping total {money(model.shop.total)}</p>
      </div>

      <Modal open={menu} onOpenChange={setMenu} title={project.name}>
        <div className="grid gap-2">
          <Button variant="outline" onClick={() => { window.print(); setMenu(false) }}>
            <Printer className="size-4" /> Print cut list and layouts
          </Button>
          <Button
            variant="outline"
            onClick={() => {
              downloadText(`${slug(project.name)}-cutlist.csv`, cutListCsv(project.name, model.parts, store.state.materials), 'text/csv')
              setMenu(false)
            }}
          >
            Download cut list CSV
          </Button>
          <Button
            variant="outline"
            onClick={() => {
              downloadText(`${slug(project.name)}.json`, serializeProject(project), 'application/json')
              setMenu(false)
            }}
          >
            Download project
          </Button>
          <Button
            variant="outline"
            onClick={() => {
              void shareOrDownload(`${slug(project.name)}.json`, serializeProject(project))
              setMenu(false)
            }}
          >
            <Share2 className="size-4" /> Share project
          </Button>
          <Button
            variant="outline"
            onClick={() => {
              pickJsonFile((text) => {
                const parsed = parseProjectFile(text)
                if (!parsed.ok) {
                  setMessage(parsed.error)
                  setMenu(false)
                  return
                }
                const id = store.importProject(parsed.project)
                setMenu(false)
                onBack()
                void id
              })
            }}
          >
            Import a project file
          </Button>
          <Button variant="outline" onClick={() => { const id = store.duplicateProject(project.id); setMenu(false); if (!id) setMessage('Could not duplicate.') }}>
            <Copy className="size-4" /> Duplicate
          </Button>
          <Button variant="danger" onClick={() => { setMenu(false); setConfirmDelete(true) }}>
            <Trash2 className="size-4" /> Delete project
          </Button>
        </div>
      </Modal>
      <Modal open={confirmDelete} onOpenChange={setConfirmDelete} title={`Delete ${project.name}?`} description="This removes it from this device.">
        <div className="grid gap-2">
          <Button variant="danger" onClick={() => { store.deleteProject(project.id); onBack() }}>Delete</Button>
          <Button variant="outline" onClick={() => setConfirmDelete(false)}>Cancel</Button>
        </div>
      </Modal>
    </>
  )
}

function AddItem({ onAdd }: { onAdd: (type: Item['type']) => void }) {
  const options: { type: Item['type']; label: string; hint: string }[] = [
    { type: 'base', label: 'Base cabinet', hint: 'Toe kick, stretchers' },
    { type: 'wall', label: 'Wall cabinet', hint: 'Full top and bottom' },
    { type: 'tall', label: 'Tall cabinet', hint: 'Pantry height' },
    { type: 'bookshelf', label: 'Bookshelf', hint: 'Fixed or adjustable' },
    { type: 'drawer', label: 'Drawer box', hint: 'From an opening' },
    { type: 'custom', label: 'Custom part', hint: 'Length × width' },
  ]
  return (
    <div className="grid grid-cols-2 gap-2">
      {options.map((option) => (
        <button
          key={option.type}
          type="button"
          onClick={() => onAdd(option.type)}
          className="min-h-20 rounded-2xl border border-[var(--line)] bg-[var(--surface)] px-3 py-3 text-left"
        >
          <span className="block font-medium">{option.label}</span>
          <span className="block text-sm text-[var(--muted)]">{option.hint}</span>
        </button>
      ))}
    </div>
  )
}

function sizeLabel(item: Item, unit: Parameters<typeof formatMeasureSuffix>[1]): string {
  if (item.type === 'custom') return `${formatMeasureSuffix(item.params.length, unit)} × ${formatMeasureSuffix(item.params.width, unit)}`
  if (item.type === 'drawer') return `Opening ${formatMeasureSuffix(item.params.openingWidth, unit)}`
  return `${formatMeasureSuffix(item.params.width, unit)} × ${formatMeasureSuffix(item.params.height, unit)} × ${formatMeasureSuffix(item.params.depth, unit)}`
}
