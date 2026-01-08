import { describe, expect, it } from 'vitest'
import { canTransition, isFinished, RIDE_STATUSES, RIDE_TRANSITIONS } from './ride'

describe('ride lifecycle', () => {
  it('only lets a ride start from the arrival of the driver', () => {
    const origins = RIDE_STATUSES.filter((status) => canTransition(status, 'IN_PROGRESS'))
    expect(origins).toEqual(['DRIVER_ARRIVED'])
  })

  it('refuses to bring a finished ride back', () => {
    for (const status of RIDE_STATUSES.filter(isFinished)) {
      expect(RIDE_STATUSES.some((next) => canTransition(status, next))).toBe(false)
    }
  })

  it('reaches a finished status from every status', () => {
    const reachesEnd = (
      status: (typeof RIDE_STATUSES)[number],
      seen = new Set<string>(),
    ): boolean => {
      if (isFinished(status)) return true
      seen.add(status)
      return RIDE_TRANSITIONS[status].some((next) => !seen.has(next) && reachesEnd(next, seen))
    }
    expect(RIDE_STATUSES.every((status) => reachesEnd(status))).toBe(true)
  })
})
