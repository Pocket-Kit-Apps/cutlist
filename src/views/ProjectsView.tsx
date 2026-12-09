import { Copy, Plus, Trash2 } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Header, Page } from '@/components/Header.tsx'
import { Button } from '@/components/ui/button.tsx'
import { Modal } from '@/components/ui/dialog.tsx'
import { Input } from '@/components/ui/input.tsx'
import { compileProject } from '@/domain/build.ts'
import type { Project } from '@/domain/types.ts'
import { useStore } from '@/store/Store.tsx'
import { HeaderTools } from '@/views/HeaderTools.tsx'

export function ProjectsView({ onOpen, onSettings, onMaterials }: { onOpen: (id: string) => void; onSettings: () => void; onMaterials: () => void }) {
  const store = useStore()
  const [creating, setCreating] = useState(false)
  const [name, setName] = useState('')
  const [pending, setPending] = useState<Project | null>(null)

  return (
    <>
      <Header
        actions={<HeaderTools onSettings={onSettings} />}
      >
        <div className="font-serif text-3xl leading-none">Cut List</div>
        <p className="mt-1 text-sm text-[var(--muted)]">Frameless cabinets, on this device.</p>
      </Header>
      <Page className="space-y-3 pb-28">
        {store.state.projects.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[var(--line)] bg-[var(--surface)] px-4 py-10 text-center">
            <p className="font-serif text-2xl">No projects yet</p>
            <p className="mx-auto mt-2 max-w-sm text-sm leading-relaxed text-[var(--muted)]">
              Add a project, or load a generic example with a base cabinet, a wall cabinet, a bookcase, and a cleat.
            </p>
            <div className="mt-5 flex flex-col gap-2 sm:flex-row sm:justify-center">
              <Button onClick={() => setCreating(true)}>New project</Button>
              <Button variant="outline" onClick={() => onOpen(store.loadSample())}>
                Load example
              </Button>
            </div>
          </div>
        ) : (
          store.state.projects.map((project) => (
            <ProjectCard key={project.id} project={project} onOpen={() => onOpen(project.id)} onMenu={() => setPending(project)} />
          ))
        )}
        {store.state.projects.length > 0 ? (
          <Button className="w-full" onClick={() => { setName(''); setCreating(true) }}>
            <Plus className="size-5" /> New project
          </Button>
        ) : null}
        <button type="button" className="mx-auto block min-h-12 px-3 text-sm text-[var(--muted)] underline-offset-2 hover:underline" onClick={onMaterials}>
          Materials and prices
        </button>
      </Page>

      <Modal open={creating} onOpenChange={setCreating} title="New project" description="Name it after the room or the run of cabinets.">
        <form
          className="space-y-3"
          onSubmit={(event) => {
            event.preventDefault()
            const id = store.createProject(name)
            setCreating(false)
            onOpen(id)
          }}
        >
          <Input value={name} onChange={(event) => setName(event.target.value)} placeholder="Project name" autoFocus aria-label="Project name" />
          <Button type="submit" className="w-full">Create</Button>
        </form>
      </Modal>

      <Modal open={pending !== null} onOpenChange={(open) => !open && setPending(null)} title={pending?.name ?? 'Project'}>
        {pending ? (
          <div className="grid gap-2">
            <Button variant="outline" onClick={() => { const id = store.duplicateProject(pending.id); setPending(null); if (id) onOpen(id) }}>
              <Copy className="size-4" /> Duplicate
            </Button>
            <Button
              variant="danger"
              onClick={() => {
                store.deleteProject(pending.id)
                setPending(null)
              }}
            >
              <Trash2 className="size-4" /> Delete
            </Button>
          </div>
        ) : null}
      </Modal>
    </>
  )
}

function ProjectCard({ project, onOpen, onMenu }: { project: Project; onOpen: () => void; onMenu: () => void }) {
  const summary = useMemo(() => compileProject(project), [project])
  const when = new Date(project.updatedAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
  return (
    <div className="flex items-stretch overflow-hidden rounded-2xl border border-[var(--line)] bg-[var(--surface)]">
      <button type="button" onClick={onOpen} className="min-h-20 flex-1 px-4 py-3 text-left">
        <div className="font-serif text-2xl leading-tight">{project.name}</div>
        <div className="mt-1 text-sm text-[var(--muted)]">
          {project.items.length} {project.items.length === 1 ? 'item' : 'items'} · {summary.parts.length} lines · {when}
        </div>
      </button>
      <button type="button" onClick={onMenu} aria-label={`Actions for ${project.name}`} className="grid w-14 place-items-center border-l border-[var(--line)] text-xl text-[var(--muted)]">
        ···
      </button>
    </div>
  )
}
