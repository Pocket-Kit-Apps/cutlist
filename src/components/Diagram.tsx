import type { Joinery } from '@/domain/types.ts'

export function CaseDiagram({
  joinery,
  toe,
  back,
}: {
  joinery: Joinery
  toe: boolean
  back: boolean
}) {
  const full = joinery === 'horizontals-full-width'
  const t = 7
  return (
    <div className="grid grid-cols-2 gap-3">
      <figure className="rounded-xl bg-[var(--surface-2)] p-2">
        <svg viewBox="0 0 100 128" className="h-36 w-full text-[var(--ink)]" role="img" aria-label="Front section">
          {full ? (
            <>
              <rect x="10" y="10" width="80" height={t} fill="currentColor" />
              <rect x="10" y={10 + t} width={t} height={toe ? 78 : 96} fill="currentColor" />
              <rect x={83} y={10 + t} width={t} height={toe ? 78 : 96} fill="currentColor" />
              <rect x="10" y={toe ? 95 : 106} width="80" height={t} fill="currentColor" />
            </>
          ) : (
            <>
              <rect x="10" y="10" width={t} height="108" fill="currentColor" />
              <rect x="83" y="10" width={t} height="108" fill="currentColor" />
              <rect x={10 + t} y="10" width={66} height={t} fill="currentColor" />
              <rect x={10 + t} y={toe ? 88 : 104} width={66} height={t} fill="currentColor" />
            </>
          )}
          <rect x="24" y="52" width="52" height="3" fill="currentColor" opacity="0.55" />
          {toe ? <text x="50" y="122" textAnchor="middle" fontSize="7" fill="currentColor">toe kick</text> : null}
        </svg>
        <figcaption className="text-center text-xs text-[var(--muted)]">Front</figcaption>
      </figure>
      <figure className="rounded-xl bg-[var(--surface-2)] p-2">
        <svg viewBox="0 0 110 128" className="h-36 w-full text-[var(--ink)]" role="img" aria-label="Side section">
          <rect x="16" y="10" width="78" height="108" fill="currentColor" opacity="0.18" />
          {toe ? <rect x="16" y="96" width="26" height="22" fill="var(--surface-2)" /> : null}
          <rect x={toe ? 42 : 16} y={toe ? 88 : 100} width={toe ? 52 : 78} height={t} fill="currentColor" />
          <rect x="16" y="10" width="78" height={t} fill="currentColor" />
          <rect x="22" y="54" width={back ? 60 : 66} height="3" fill="currentColor" opacity="0.7" />
          {back ? <rect x="88" y="18" width="6" height="78" fill="currentColor" /> : null}
        </svg>
        <figcaption className="text-center text-xs text-[var(--muted)]">Side</figcaption>
      </figure>
    </div>
  )
}
