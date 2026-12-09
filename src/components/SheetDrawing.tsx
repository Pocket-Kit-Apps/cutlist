import { formatInches } from '@/domain/fractions.ts'
import type { PackedSheet, Placement } from '@/domain/nesting.ts'

const FILLS = ['#f4e2c4', '#e7c8a0', '#f7efe2', '#d9e4d4', '#f0d0c4', '#e5d6bf', '#d5dde8', '#edd9b0']

export function SheetDrawing({
  sheet,
  index,
  total,
  compact = false,
}: {
  sheet: PackedSheet
  index: number
  total: number
  compact?: boolean
}) {
  const long = sheet.height
  const cross = sheet.width
  return (
    <figure className="print-sheet overflow-hidden rounded-2xl border border-[#c4a574] bg-[#e7d3ae]">
      <figcaption className="flex items-baseline justify-between gap-3 bg-[#d7b48a] px-3 py-2 text-sm text-[#2a2118]">
        <span className="font-medium">
          Sheet {index + 1} of {total}
        </span>
        <span className="font-mono">
          {formatInches(cross)} × {formatInches(long)} · {Math.round(sheet.wastePercent * 10) / 10}% offcut
        </span>
      </figcaption>
      <div className={compact ? '' : 'overflow-x-auto'}>
        <svg
          viewBox={`0 0 ${long} ${cross}`}
          className={compact ? 'h-auto w-full' : 'h-auto min-w-[40rem] w-full'}
          role="img"
          aria-label={`Sheet ${index + 1}`}
        >
          <rect x="0" y="0" width={long} height={cross} fill="#e7d3ae" />
          {sheet.placements.map((part, placementIndex) => (
            <PartShape key={part.id} part={part} n={placementIndex + 1} fill={FILLS[placementIndex % FILLS.length] ?? '#f4e2c4'} />
          ))}
        </svg>
      </div>
      <ol className="grid gap-1 bg-[#f6efe2] px-3 py-2 text-xs text-[#2a2118] sm:grid-cols-2">
        {sheet.placements.map((part, placementIndex) => (
          <li key={part.id} className="flex gap-2">
            <span className="font-mono text-[#8f3d1b]">{placementIndex + 1}</span>
            <span className="min-w-0 truncate">
              {part.name}
              {part.rotated ? ' · turned' : ''} · {formatInches(part.rotated ? part.h : part.w)} ×{' '}
              {formatInches(part.rotated ? part.w : part.h)}
            </span>
          </li>
        ))}
      </ol>
    </figure>
  )
}

function PartShape({ part, n, fill }: { part: Placement; n: number; fill: string }) {
  const x = part.y
  const y = part.x
  const w = part.h
  const h = part.w
  const label = w > 14 && h > 6
  return (
    <g>
      <title>
        {n}. {part.name}
      </title>
      <rect x={x} y={y} width={w} height={h} fill={fill} stroke="#3a2a1c" strokeWidth={0.35} />
      {part.rotated ? (
        <line x1={x + w * 0.5} y1={y + 1} x2={x + w * 0.5} y2={y + h - 1} stroke="#3a2a1c" strokeOpacity="0.25" strokeWidth={0.3} />
      ) : (
        <line x1={x + 1} y1={y + h * 0.55} x2={x + w - 1} y2={y + h * 0.55} stroke="#3a2a1c" strokeOpacity="0.25" strokeWidth={0.3} />
      )}
      <text x={x + 1.1} y={y + Math.min(h - 0.8, label ? 4.2 : h * 0.72)} fontSize={Math.min(3.1, Math.max(1.6, h * 0.42))} fill="#2a2118" fontFamily="ui-sans-serif, system-ui, sans-serif">
        {label ? `${n} ${shortName(part.name)}` : String(n)}
      </text>
    </g>
  )
}

function shortName(name: string): string {
  const parts = name.split(' · ')
  return parts[parts.length - 1] ?? name
}
