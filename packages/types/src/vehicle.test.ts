import { describe, expect, it } from 'vitest'
import { servesCategory } from './vehicle'

const sedan = { seats: 4, equipment: ['child_seat'] as const, comfort: false }
const van = { seats: 7, equipment: ['large_trunk', 'pet_friendly'] as const, comfort: true }

describe('servesCategory', () => {
  it('matches categories on seats and equipment', () => {
    expect(servesCategory(sedan, 'standard')).toBe(true)
    expect(servesCategory(sedan, 'family')).toBe(true)
    expect(servesCategory(sedan, 'xl')).toBe(false)
    expect(servesCategory(van, 'xl')).toBe(true)
    expect(servesCategory(van, 'pet')).toBe(true)
  })

  it('keeps comfort for vehicles declared as such', () => {
    expect(servesCategory(sedan, 'comfort')).toBe(false)
    expect(servesCategory(van, 'comfort')).toBe(true)
  })
})
