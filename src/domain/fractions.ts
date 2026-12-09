const DEFAULT_DENOM = 16

/** Parse a shop measurement: `23 1/2`, `23-1/2`, `23.5`, `1/2`, `12"`. */
export function parseMeasure(input: string): number | null {
  let s = input.trim().toLowerCase()
  if (!s) return null
  s = s.replace(/[″”"]/g, '')
  s = s.replace(/\s*(inches|inch|in|mm)\s*$/g, '').trim()
  if (!s) return null

  const mixed = /^([+-])?(\d+)\s*[-\s]\s*(\d+)\s*\/\s*(\d+)$/.exec(s)
  if (mixed) {
    const denom = Number(mixed[4])
    if (denom === 0) return null
    const sign = mixed[1] === '-' ? -1 : 1
    return sign * (Number(mixed[2]) + Number(mixed[3]) / denom)
  }

  const frac = /^([+-])?(\d+)\s*\/\s*(\d+)$/.exec(s)
  if (frac) {
    const denom = Number(frac[3])
    if (denom === 0) return null
    const sign = frac[1] === '-' ? -1 : 1
    return sign * (Number(frac[2]) / denom)
  }

  if (!/^[+-]?(?:\d+\.?\d*|\.\d+)$/.test(s)) return null
  const value = Number(s)
  return Number.isFinite(value) ? value : null
}

function gcd(a: number, b: number): number {
  let x = Math.abs(a)
  let y = Math.abs(b)
  while (y) {
    const t = x % y
    x = y
    y = t
  }
  return x || 1
}

/** Nearest 1/16 inch, reduced, as a mixed number. */
export function formatInches(value: number, denom = DEFAULT_DENOM): string {
  if (!Number.isFinite(value)) return '—'
  const sign = value < -1e-9 ? '-' : ''
  const steps = Math.round(Math.abs(value) * denom)
  const whole = Math.floor(steps / denom)
  let num = steps % denom
  if (num === 0) return `${sign}${whole}`
  const g = gcd(num, denom)
  num /= g
  const d = denom / g
  if (whole === 0) return `${sign}${num}/${d}`
  return `${sign}${whole} ${num}/${d}`
}
