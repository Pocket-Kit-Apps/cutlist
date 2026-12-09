import { formatInches, parseMeasure } from './fractions.ts'

export const MM_PER_INCH = 25.4

export type UnitSystem = 'in' | 'mm'

export function inchesToMm(inches: number): number {
  return inches * MM_PER_INCH
}

export function mmToInches(mm: number): number {
  return mm / MM_PER_INCH
}

export function formatMm(inches: number): string {
  const mm = inches * MM_PER_INCH
  const rounded = Math.round(mm * 10) / 10
  if (!Number.isFinite(rounded)) return '—'
  if (Math.abs(rounded - Math.round(rounded)) < 1e-9) return String(Math.round(rounded))
  return rounded.toFixed(1)
}

export function formatMeasure(inches: number, unit: UnitSystem): string {
  return unit === 'mm' ? formatMm(inches) : formatInches(inches)
}

export function formatMeasureSuffix(inches: number, unit: UnitSystem): string {
  const body = formatMeasure(inches, unit)
  return unit === 'mm' ? `${body} mm` : `${body}″`
}

/** Parse what the user typed and return inches. */
export function parseToInches(input: string, unit: UnitSystem): number | null {
  const n = parseMeasure(input)
  if (n === null) return null
  return unit === 'mm' ? n / MM_PER_INCH : n
}

export function money(value: number): string {
  return value.toLocaleString('en-US', { style: 'currency', currency: 'USD' })
}
