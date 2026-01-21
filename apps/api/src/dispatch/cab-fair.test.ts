import { describe, expect, it } from 'vitest'
import { DEFAULT_WEIGHTS, rank, weightedScore, type Candidate } from './cab-fair'

const policy = { weights: DEFAULT_WEIGHTS, maxApproachSeconds: 900 }

const candidate = (driverId: string, overrides: Partial<Candidate> = {}): Candidate => ({
  driverId,
  etaSeconds: 300,
  approachMeters: 1_500,
  idleSeconds: 600,
  ridesLastDay: 2,
  availableSecondsLastDay: 4 * 3600,
  ...overrides,
})

describe('Cab Fair', () => {
  it('reproduces the example of the specification', () => {
    expect(
      weightedScore({ proximity: 95, waiting: 20, balance: 30, efficiency: 85 }, DEFAULT_WEIGHTS),
    ).toBe(59)
    expect(
      weightedScore({ proximity: 75, waiting: 95, balance: 90, efficiency: 90 }, DEFAULT_WEIGHTS),
    ).toBe(85.25)
    expect(
      weightedScore({ proximity: 65, waiting: 70, balance: 50, efficiency: 95 }, DEFAULT_WEIGHTS),
    ).toBe(65.5)
  })

  it('prefers an underserved driver over a slightly closer busy one', () => {
    const { ranked } = rank(
      [
        candidate('close-and-busy', { etaSeconds: 120, idleSeconds: 120, ridesLastDay: 14 }),
        candidate('waiting-longer', { etaSeconds: 300, idleSeconds: 3_000, ridesLastDay: 1 }),
      ],
      policy,
      6_000,
    )
    expect(ranked.map((entry) => entry.driverId)).toEqual(['waiting-longer', 'close-and-busy'])
  })

  it('leaves out drivers beyond the approach limit before ranking', () => {
    const { ranked, excluded } = rank([candidate('far', { etaSeconds: 1_200 })], policy, 6_000)
    expect(ranked).toEqual([])
    expect(excluded).toEqual([{ driverId: 'far', reason: 'approach_too_long' }])
  })

  it('breaks ties on waiting time then on a stable id', () => {
    const { ranked } = rank([candidate('b'), candidate('a')], policy, 6_000)
    expect(ranked.map((entry) => entry.driverId)).toEqual(['a', 'b'])
  })

  it('gives the same order for the same input', () => {
    const drivers = [candidate('x', { etaSeconds: 200 }), candidate('y', { idleSeconds: 2_400 })]
    expect(rank(drivers, policy, 5_000)).toEqual(rank([...drivers].reverse(), policy, 5_000))
  })
})
