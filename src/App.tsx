import { useEffect, useState } from 'react'
import type { ThemeChoice } from '@/domain/types.ts'
import { StoreProvider, useStore } from '@/store/Store.tsx'
import { ItemEditor } from '@/views/ItemEditor.tsx'
import { MaterialsView } from '@/views/MaterialsView.tsx'
import { ProjectsView } from '@/views/ProjectsView.tsx'
import { ProjectView, type Tab } from '@/views/ProjectView.tsx'
import { SettingsView } from '@/views/SettingsView.tsx'

type Screen =
  | { name: 'home' }
  | { name: 'project'; projectId: string; tab: Tab }
  | { name: 'item'; projectId: string; itemId: string }
  | { name: 'materials'; back: 'home' | 'settings' }
  | { name: 'settings' }

const SCREEN_KEY = 'cutlist.screen.v1'

function readScreen(): Screen {
  try {
    const raw = sessionStorage.getItem(SCREEN_KEY)
    if (!raw) return { name: 'home' }
    const parsed = JSON.parse(raw) as Screen
    if (parsed && typeof parsed === 'object' && 'name' in parsed) return parsed
  } catch {
    /* keep the home screen */
  }
  return { name: 'home' }
}

export default function App() {
  return (
    <StoreProvider>
      <Shell />
    </StoreProvider>
  )
}

function Shell() {
  const store = useStore()
  const [screen, setScreen] = useState<Screen>(readScreen)
  useTheme(store.state.settings.theme)

  useEffect(() => {
    sessionStorage.setItem(SCREEN_KEY, JSON.stringify(screen))
  }, [screen])

  useEffect(() => {
    if (screen.name !== 'project' && screen.name !== 'item') return
    const project = store.state.projects.find((entry) => entry.id === screen.projectId)
    if (!project) {
      setScreen({ name: 'home' })
      return
    }
    if (screen.name === 'item' && !project.items.some((item) => item.id === screen.itemId)) {
      setScreen({ name: 'project', projectId: project.id, tab: 'items' })
    }
  }, [screen, store.state.projects])

  const project = screen.name === 'project' || screen.name === 'item'
    ? store.state.projects.find((entry) => entry.id === screen.projectId)
    : undefined
  const item = screen.name === 'item' && project ? project.items.find((entry) => entry.id === screen.itemId) : undefined

  return (
    <div className="min-h-dvh bg-[var(--bg)] text-[var(--ink)]">
      {store.saveError ? (
        <p className="bg-[var(--warn-bg)] px-4 py-2 text-center text-sm text-[var(--warn)]">{store.saveError}</p>
      ) : null}
      {screen.name === 'home' ? (
        <ProjectsView
          onOpen={(projectId) => setScreen({ name: 'project', projectId, tab: 'items' })}
          onSettings={() => setScreen({ name: 'settings' })}
          onMaterials={() => setScreen({ name: 'materials', back: 'home' })}
        />
      ) : null}
      {screen.name === 'settings' ? (
        <SettingsView
          onBack={() => setScreen({ name: 'home' })}
          onMaterials={() => setScreen({ name: 'materials', back: 'settings' })}
        />
      ) : null}
      {screen.name === 'materials' ? (
        <MaterialsView onBack={() => setScreen(screen.back === 'settings' ? { name: 'settings' } : { name: 'home' })} />
      ) : null}
      {screen.name === 'project' && project ? (
        <ProjectView
          project={project}
          tab={screen.tab}
          onTab={(tab) => setScreen({ name: 'project', projectId: project.id, tab })}
          onBack={() => setScreen({ name: 'home' })}
          onOpenItem={(itemId) => setScreen({ name: 'item', projectId: project.id, itemId })}
          onOpenNew={(itemId) => setScreen({ name: 'item', projectId: project.id, itemId })}
        />
      ) : null}
      {screen.name === 'item' && project && item ? (
        <ItemEditor projectId={project.id} item={item} onBack={() => setScreen({ name: 'project', projectId: project.id, tab: 'items' })} />
      ) : null}
    </div>
  )
}

function useTheme(theme: ThemeChoice) {
  useEffect(() => {
    const root = document.documentElement
    const media = window.matchMedia('(prefers-color-scheme: dark)')
    const apply = () => {
      const dark = theme === 'dark' || (theme === 'system' && media.matches)
      root.classList.toggle('dark', dark)
      root.style.colorScheme = dark ? 'dark' : 'light'
      const meta = document.getElementById('theme-color')
      if (meta) meta.setAttribute('content', dark ? '#1c1917' : '#f3eee6')
    }
    apply()
    media.addEventListener('change', apply)
    return () => media.removeEventListener('change', apply)
  }, [theme])
}
