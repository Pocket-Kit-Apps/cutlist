import { describe, expect, it } from 'vitest'
import { formatInches, parseMeasure } from './fractions.ts'
import { formatMeasure, parseToInches } from './units.ts'

describe('parseMeasure', () => {
  it('parses mixed numbers, hyphens, decimals, and bare fractions', () => {
    expect(parseMeasure('23 1/2')).toBe(23.5)
    expect(parseMeasure('23-1/2')).toBe(23.5)
    expect(parseMeasure('23.5')).toBe(23.5)
    expect(parseMeasure('1/2')).toBe(0.5)
    expect(parseMeasure('3/4')).toBe(0.75)
    expect(parseMeasure('1 3/16')).toBe(1.1875)
    expect(parseMeasure('0')).toBe(0)
    expect(parseMeasure('12')).toBe(12)
    expect(parseMeasure('.5')).toBe(0.5)
    expect(parseMeasure('12"')).toBe(12)
    expect(parseMeasure('23 1/2″')).toBe(23.5)
    expect(parseMeasure('23 1/2 in')).toBe(23.5)
  })

  it('rejects empty, junk, and a zero denominator', () => {
    expect(parseMeasure('')).toBeNull()
    expect(parseMeasure('   ')).toBeNull()
    expect(parseMeasure('abc')).toBeNull()
    expect(parseMeasure('1/0')).toBeNull()
    expect(parseMeasure('2 1/0')).toBeNull()
  })

  it('parses a negative mixed number', () => {
    expect(parseMeasure('-1 1/2')).toBe(-1.5)
  })
})

describe('formatInches', () => {
  it('reduces to sixteenths', () => {
    expect(formatInches(23.5)).toBe('23 1/2')
    expect(formatInches(0.75)).toBe('3/4')
    expect(formatInches(0.125)).toBe('1/8')
    expect(formatInches(0.0625)).toBe('1/16')
    expect(formatInches(22.375)).toBe('22 3/8')
    expect(formatInches(11.8125)).toBe('11 13/16')
    expect(formatInches(0)).toBe('0')
    expect(formatInches(1)).toBe('1')
    expect(formatInches(-1.5)).toBe('-1 1/2')
  })

  it('rounds to the nearest sixteenth', () => {
    expect(formatInches(0.03)).toBe('0')
    expect(formatInches(0.04)).toBe('1/16')
    expect(formatInches(1 / 32)).toBe('1/16')
  })

  it('round-trips every sixteenth up to 5 inches', () => {
    for (let i = 0; i <= 16 * 5; i++) {
      const value = i / 16
      expect(parseMeasure(formatInches(value))).toBeCloseTo(value, 10)
    }
  })
})

describe('metric', () => {
  it('converts millimeters to inches and back', () => {
    expect(parseToInches('25.4', 'mm')).toBeCloseTo(1, 8)
    expect(parseToInches('500', 'mm')).toBeCloseTo(500 / 25.4, 8)
    expect(formatMeasure(1, 'mm')).toBe('25.4')
    expect(formatMeasure(0.5, 'mm')).toBe('12.7')
    expect(formatMeasure(1, 'in')).toBe('1')
  })
})
