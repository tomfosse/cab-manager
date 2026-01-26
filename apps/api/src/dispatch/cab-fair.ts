export interface CabFairWeights {
  proximity: number
  waiting: number
  balance: number
  efficiency: number
}

export const DEFAULT_WEIGHTS: CabFairWeights = {
  proximity: 0.4,
  waiting: 0.25,
  balance: 0.25,
  efficiency: 0.1,
}

export interface CabFairPolicy {
  weights: CabFairWeights
  maxApproachSeconds: number
}

export interface Candidate {
  driverId: string
  etaSeconds: number
  approachMeters: number
  idleSeconds: number
  ridesLastDay: number
  availableSecondsLastDay: number
}

export interface Components {
  proximity: number
  waiting: number
  balance: number
  efficiency: number
}

export interface RankedCandidate extends Candidate {
  components: Components
  score: number
}

export interface Exclusion {
  driverId: string
  reason: 'approach_too_long'
}

const WAITING_CAP_SECONDS = 60 * 60
const BUSY_RIDES_PER_HOUR = 2
const clamp = (value: number) => Math.min(100, Math.max(0, value))
const round2 = (value: number) => Math.round(value * 100) / 100

export function weightedScore(components: Components, weights: CabFairWeights) {
  return round2(
    weights.proximity * components.proximity +
      weights.waiting * components.waiting +
      weights.balance * components.balance +
      weights.efficiency * components.efficiency,
  )
}

export function componentsOf(
  candidate: Candidate,
  policy: CabFairPolicy,
  rideMeters: number,
): Components {
  const availableHours = Math.max(candidate.availableSecondsLastDay / 3600, 0.5)
  const ridesPerHour = candidate.ridesLastDay / availableHours
  return {
    proximity: round2(clamp(100 * (1 - candidate.etaSeconds / policy.maxApproachSeconds))),
    waiting: round2(clamp((100 * candidate.idleSeconds) / WAITING_CAP_SECONDS)),
    balance: round2(clamp(100 * (1 - ridesPerHour / BUSY_RIDES_PER_HOUR))),
    efficiency: round2(clamp(100 * (1 - candidate.approachMeters / Math.max(rideMeters, 1_000)))),
  }
}

export function rank(candidates: Candidate[], policy: CabFairPolicy, rideMeters: number) {
  const excluded: Exclusion[] = []
  const ranked: RankedCandidate[] = []
  for (const candidate of candidates) {
    if (candidate.etaSeconds > policy.maxApproachSeconds) {
      excluded.push({ driverId: candidate.driverId, reason: 'approach_too_long' })
      continue
    }
    const components = componentsOf(candidate, policy, rideMeters)
    ranked.push({ ...candidate, components, score: weightedScore(components, policy.weights) })
  }
  ranked.sort(
    (a, b) =>
      b.score - a.score || b.idleSeconds - a.idleSeconds || a.driverId.localeCompare(b.driverId),
  )
  return { ranked, excluded }
}

export function explain(candidate: RankedCandidate) {
  const { proximity, waiting, balance, efficiency } = candidate.components
  return `proximité ${proximity}, attente ${waiting}, équilibrage ${balance}, déplacements ${efficiency} : score ${candidate.score}`
}
