import { ChevronLeft } from 'lucide-react'
import type { ReactNode } from 'react'

export function Header({
  onBack,
  backLabel = 'Back',
  children,
  actions,
}: {
  onBack?: () => void
  backLabel?: string
  children: ReactNode
  actions?: ReactNode
}) {
  return (
    <header className="no-print sticky top-0 z-30 border-b border-[var(--line)] bg-[var(--bg)]/95 backdrop-blur">
      <div className="mx-auto flex max-w-5xl items-center gap-1 px-2 pt-[max(0.4rem,env(safe-area-inset-top))] pb-2">
        {onBack ? (
          <button
            type="button"
            onClick={onBack}
            aria-label={backLabel}
            className="grid size-12 shrink-0 place-items-center rounded-xl hover:bg-[var(--surface-2)]"
          >
            <ChevronLeft className="size-6" />
          </button>
        ) : (
          <span className="w-2" />
        )}
        <div className="min-w-0 flex-1">{children}</div>
        <div className="flex shrink-0 items-center">{actions}</div>
      </div>
    </header>
  )
}

export function Page({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <main className={`mx-auto w-full max-w-5xl px-4 py-4 ${className}`}>{children}</main>
}
