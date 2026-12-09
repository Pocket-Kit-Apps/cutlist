import { Moon, Settings, Sun } from 'lucide-react'
import { useStore } from '@/store/Store.tsx'

export function HeaderTools({ onSettings }: { onSettings?: () => void }) {
  const store = useStore()
  const theme = store.state.settings.theme
  const systemDark = window.matchMedia('(prefers-color-scheme: dark)').matches
  const dark = theme === 'dark' || (theme === 'system' && systemDark)
  return (
    <>
      <button
        type="button"
        className="grid h-12 min-w-12 place-items-center rounded-xl px-2 font-mono text-sm hover:bg-[var(--surface-2)]"
        aria-label={store.state.settings.units === 'in' ? 'Switch to millimeters' : 'Switch to inches'}
        onClick={() => store.setUnits(store.state.settings.units === 'in' ? 'mm' : 'in')}
      >
        {store.state.settings.units === 'in' ? 'in' : 'mm'}
      </button>
      <button
        type="button"
        className="grid size-12 place-items-center rounded-xl hover:bg-[var(--surface-2)]"
        aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'}
        onClick={() => store.setTheme(dark ? 'light' : 'dark')}
      >
        {dark ? <Sun className="size-5" /> : <Moon className="size-5" />}
      </button>
      {onSettings ? (
        <button type="button" className="grid size-12 place-items-center rounded-xl hover:bg-[var(--surface-2)]" aria-label="Settings" onClick={onSettings}>
          <Settings className="size-5" />
        </button>
      ) : null}
    </>
  )
}
