import * as Label from '@radix-ui/react-label'
import * as Switch from '@radix-ui/react-switch'
import { useEffect, useId, useState, type ReactNode } from 'react'
import { cn } from '@/lib/cn.ts'
import { formatMeasure, parseToInches, type UnitSystem } from '@/domain/units.ts'

export const selectClass =
  'h-12 w-full rounded-xl border border-[var(--line)] bg-[var(--surface)] px-3 text-base text-[var(--ink)] outline-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--accent)]'

export function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm text-[var(--muted)]">{label}</span>
      {children}
      {hint ? <span className="mt-1.5 block text-sm leading-snug text-[var(--muted)]">{hint}</span> : null}
    </label>
  )
}

export function MeasureField({
  label,
  value,
  unit,
  onChange,
  hint,
}: {
  label: string
  value: number
  unit: UnitSystem
  onChange: (inches: number) => void
  hint?: string
}) {
  const id = useId()
  const [text, setText] = useState(() => formatMeasure(value, unit))
  const [focused, setFocused] = useState(false)

  useEffect(() => {
    if (!focused) setText(formatMeasure(value, unit))
  }, [value, unit, focused])

  return (
    <div>
      <Label.Root htmlFor={id} className="mb-1.5 block text-sm text-[var(--muted)]">
        {label}
      </Label.Root>
      <input
        id={id}
        className="h-12 w-full rounded-xl border border-[var(--line)] bg-[var(--surface)] px-3 font-mono text-base text-[var(--ink)] outline-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--accent)]"
        inputMode="text"
        autoComplete="off"
        autoCorrect="off"
        spellCheck={false}
        value={text}
        onFocus={() => setFocused(true)}
        onChange={(event) => setText(event.target.value)}
        onBlur={() => {
          setFocused(false)
          if (text.trim() === formatMeasure(value, unit)) return
          const parsed = parseToInches(text, unit)
          if (parsed === null) {
            setText(formatMeasure(value, unit))
            return
          }
          onChange(parsed)
        }}
        onKeyDown={(event) => {
          if (event.key === 'Enter') event.currentTarget.blur()
        }}
      />
      {hint ? <p className="mt-1.5 text-sm leading-snug text-[var(--muted)]">{hint}</p> : null}
    </div>
  )
}

export function Choice<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label?: string
  value: T
  options: { value: T; label: string; hint?: string }[]
  onChange: (value: T) => void
}) {
  return (
    <div>
      {label ? <div className="mb-2 text-sm text-[var(--muted)]">{label}</div> : null}
      <div className={cn('grid gap-2', options.length > 2 ? 'grid-cols-2' : 'grid-cols-2')}>
        {options.map((option) => {
          const selected = option.value === value
          return (
            <button
              key={option.value}
              type="button"
              aria-pressed={selected}
              onClick={() => onChange(option.value)}
              className={cn(
                'min-h-12 rounded-xl border px-3 py-2 text-left',
                selected
                  ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                  : 'border-[var(--line)] bg-[var(--surface)]',
              )}
            >
              <span className="block text-sm font-medium">{option.label}</span>
              {option.hint ? <span className="mt-0.5 block text-xs leading-snug text-[var(--muted)]">{option.hint}</span> : null}
            </button>
          )
        })}
      </div>
    </div>
  )
}

export function Stepper({
  label,
  value,
  min,
  max,
  onChange,
}: {
  label: string
  value: number
  min: number
  max: number
  onChange: (value: number) => void
}) {
  return (
    <div className="flex items-center justify-between gap-3">
      <span className="text-base">{label}</span>
      <div className="flex items-center">
        <button
          type="button"
          className="grid size-12 place-items-center rounded-l-xl border border-[var(--line)] bg-[var(--surface)] text-xl"
          onClick={() => onChange(Math.max(min, value - 1))}
          aria-label={`Decrease ${label}`}
        >
          −
        </button>
        <span className="grid h-12 w-12 place-items-center border-y border-[var(--line)] bg-[var(--surface)] font-mono text-base">
          {value}
        </span>
        <button
          type="button"
          className="grid size-12 place-items-center rounded-r-xl border border-[var(--line)] bg-[var(--surface)] text-xl"
          onClick={() => onChange(Math.min(max, value + 1))}
          aria-label={`Increase ${label}`}
        >
          +
        </button>
      </div>
    </div>
  )
}

export function Toggle({
  label,
  hint,
  checked,
  onCheckedChange,
}: {
  label: string
  hint?: string
  checked: boolean
  onCheckedChange: (checked: boolean) => void
}) {
  return (
    <Label.Root className="flex items-center justify-between gap-4 py-1">
      <span>
        <span className="block text-base">{label}</span>
        {hint ? <span className="mt-0.5 block text-sm leading-snug text-[var(--muted)]">{hint}</span> : null}
      </span>
      <Switch.Root
        checked={checked}
        onCheckedChange={onCheckedChange}
        className="relative h-8 w-14 shrink-0 rounded-full bg-[var(--line)] outline-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)] data-[state=checked]:bg-[var(--accent)]"
        aria-label={label}
      >
        <Switch.Thumb className="block size-7 translate-x-0.5 rounded-full bg-white shadow transition-transform data-[state=checked]:translate-x-6" />
      </Switch.Root>
    </Label.Root>
  )
}
