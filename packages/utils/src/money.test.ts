import { describe, expect, it } from 'vitest'
import { formatCents, formatCentsRange, percentOf, roundToTenCents } from './money'

const nbsp = (text: string) => text.replace(/\s/g, ' ')

describe('money', () => {
  it('formats cents as euros', () => {
    expect(nbsp(formatCents(1250))).toBe('12,50 €')
    expect(nbsp(formatCentsRange(1800, 2200))).toBe('18,00 € – 22,00 €')
  })

  it('keeps computations in whole cents', () => {
    expect(roundToTenCents(1234)).toBe(1230)
    expect(percentOf(2450, 290)).toBe(71)
  })
})
