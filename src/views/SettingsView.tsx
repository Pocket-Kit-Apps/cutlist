import { useState } from 'react'
import { Header, Page } from '@/components/Header.tsx'
import { Button } from '@/components/ui/button.tsx'
import { Choice } from '@/components/fields.tsx'
import { Modal } from '@/components/ui/dialog.tsx'
import { parseBackup, serializeBackup } from '@/domain/export.ts'
import { slug } from '@/domain/id.ts'
import type { ThemeChoice } from '@/domain/types.ts'
import { downloadText, pickJsonFile } from '@/lib/files.ts'
import { useStore } from '@/store/Store.tsx'

export function SettingsView({ onBack, onMaterials }: { onBack: () => void; onMaterials: () => void }) {
  const store = useStore()
  const [message, setMessage] = useState<string | null>(null)
  const [confirmErase, setConfirmErase] = useState(false)

  return (
    <>
      <Header onBack={onBack} backLabel="Projects">
        <h1 className="font-serif text-2xl">Settings</h1>
      </Header>
      <Page className="space-y-4 pb-12">
        <section className="space-y-3 rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-4">
          <Choice
            label="Units"
            value={store.state.settings.units}
            options={[
              { value: 'in', label: 'Inches', hint: 'Fractions to 1/16' },
              { value: 'mm', label: 'Millimeters', hint: '1 inch = 25.4 mm' },
            ]}
            onChange={(units) => store.setUnits(units)}
          />
          <Choice
            label="Appearance"
            value={store.state.settings.theme}
            options={[
              { value: 'system' as ThemeChoice, label: 'System' },
              { value: 'light' as ThemeChoice, label: 'Light' },
              { value: 'dark' as ThemeChoice, label: 'Dark' },
            ]}
            onChange={(theme) => store.setTheme(theme)}
          />
        </section>

        <section className="space-y-2 rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-4">
          <h2 className="font-serif text-xl">On this phone</h2>
          <p className="text-sm leading-relaxed text-[var(--muted)]">
            Projects, prices, and overrides stay in local storage. There is no account and nothing is sent off the device.
          </p>
          <p className="text-sm leading-relaxed text-[var(--muted)]">
            Install it from the browser menu (Install app or Add to Home Screen). After that, Cut List opens from the home screen and works with no network.
          </p>
          <Button variant="outline" className="w-full" onClick={onMaterials}>Materials and prices</Button>
        </section>

        <section className="space-y-2 rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-4">
          <h2 className="font-serif text-xl">Backup</h2>
          {message ? <p className="text-sm text-[var(--warn)]">{message}</p> : null}
          <Button
            variant="outline"
            className="w-full"
            onClick={() => downloadText(`cutlist-backup-${slug(new Date().toISOString().slice(0, 10))}.json`, serializeBackup(store.state), 'application/json')}
          >
            Download all data
          </Button>
          <Button
            variant="outline"
            className="w-full"
            onClick={() =>
              pickJsonFile((text) => {
                const parsed = parseBackup(text)
                if (!parsed.ok) {
                  setMessage(parsed.error)
                  return
                }
                store.replaceAll(parsed.data)
                setMessage('Backup restored on this device.')
              })
            }
          >
            Restore a backup
          </Button>
          <SampleButton />
          <Button variant="danger" className="w-full" onClick={() => setConfirmErase(true)}>
            Erase everything on this device
          </Button>
        </section>

        <section className="space-y-2 text-sm leading-relaxed text-[var(--muted)]">
          <h2 className="font-serif text-xl text-[var(--ink)]">How parts are sized</h2>
          <p>Outside width, height, and depth are the finished carcass, before doors.</p>
          <p>Sides full height is the default. Sides are the full height and depth. Top, bottom, and fixed shelves sit between them. A toe kick is notched from the side blank, and the blank stays full size. The bottom is raised and shortened by the setback.</p>
          <p>Full-width top and bottom means those panels span the width and the sides sit between them, stopping above the toe kick.</p>
          <p>An inset back sits in a rabbet and finishes flush. The rabbet does not change the side, top, or bottom blank. Shelves stop at the inside face of the back, and adjustable shelves also lose their clearance on each end.</p>
          <p>Doors are full overlay. Hinges are 2 per door up to 40 inches, and 3 above that. Side-mount slides keep 1/2 inch clear on each side. Undermount uses the Blum TANDEM rule: inside width equals the opening minus 42 mm.</p>
        </section>
      </Page>
      <Modal open={confirmErase} onOpenChange={setConfirmErase} title="Erase everything?" description="Projects, prices, and overrides on this device will be deleted.">
        <div className="grid gap-2">
          <Button variant="danger" onClick={() => { store.eraseAll(); setConfirmErase(false); setMessage('Everything on this device was erased.') }}>Erase</Button>
          <Button variant="outline" onClick={() => setConfirmErase(false)}>Cancel</Button>
        </div>
      </Modal>
    </>
  )
}

function SampleButton() {
  const store = useStore()
  return (
    <Button variant="outline" className="w-full" onClick={() => store.loadSample()}>
      Load example
    </Button>
  )
}
