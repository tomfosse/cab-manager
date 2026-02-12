import { existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { VEHICLE_CATEGORIES } from '@cab/types'
import { describe, expect, it } from 'vitest'
import { VEHICLE_VISUALS } from './manifest'

const imageFile = (name: string) =>
  fileURLToPath(new URL(`../images/${name}.webp`, import.meta.url))

describe('vehicle visuals', () => {
  it('gives every category an existing photo in both sizes', () => {
    for (const category of VEHICLE_CATEGORIES) {
      const { photo } = VEHICLE_VISUALS[category]
      expect(existsSync(imageFile(photo))).toBe(true)
      expect(existsSync(imageFile(`${photo}-small`))).toBe(true)
    }
  })

  it('flags borrowed photos as illustrations', () => {
    const generic = VEHICLE_CATEGORIES.filter((category) => VEHICLE_VISUALS[category].generic)
    expect(generic).toEqual(['access', 'family', 'pet'])
    for (const category of generic) {
      expect(VEHICLE_VISUALS[category].alt).toContain('illustration non contractuelle')
    }
  })
})
