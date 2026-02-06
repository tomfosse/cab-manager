import { describe, expect, it } from 'vitest'
import { percentile, ratio } from './analytics'

describe('percentile', () => {
  it('uses the nearest rank', () => {
    const values = [300, 120, 480, 240, 600, 180, 360, 420, 540, 660]
    expect(percentile(values, 50)).toBe(360)
    expect(percentile(values, 95)).toBe(660)
    expect(percentile([90], 95)).toBe(90)
  })

  it('returns null without values', () => {
    expect(percentile([], 50)).toBeNull()
  })
})

describe('ratio', () => {
  it('rounds to three decimals and avoids dividing by zero', () => {
    expect(ratio(2, 3)).toBe(0.667)
    expect(ratio(0, 0)).toBeNull()
  })
})
