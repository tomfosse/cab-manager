export const RIDE_STATUSES = [
  'REQUESTED',
  'SCHEDULED',
  'SEARCHING',
  'ACCEPTED',
  'DRIVER_EN_ROUTE',
  'DRIVER_ARRIVED',
  'IN_PROGRESS',
  'COMPLETED',
  'CANCELLED',
  'NO_DRIVER',
  'NO_SHOW',
  'INTERRUPTED',
] as const

export type RideStatus = (typeof RIDE_STATUSES)[number]

export const RIDE_TRANSITIONS: Record<RideStatus, readonly RideStatus[]> = {
  REQUESTED: ['SCHEDULED', 'SEARCHING'],
  SCHEDULED: ['SEARCHING', 'CANCELLED'],
  SEARCHING: ['ACCEPTED', 'NO_DRIVER', 'CANCELLED'],
  ACCEPTED: ['DRIVER_EN_ROUTE', 'CANCELLED'],
  DRIVER_EN_ROUTE: ['DRIVER_ARRIVED', 'CANCELLED'],
  DRIVER_ARRIVED: ['IN_PROGRESS', 'CANCELLED', 'NO_SHOW'],
  IN_PROGRESS: ['COMPLETED', 'INTERRUPTED'],
  COMPLETED: [],
  CANCELLED: [],
  NO_DRIVER: [],
  NO_SHOW: [],
  INTERRUPTED: [],
}

export function canTransition(from: RideStatus, to: RideStatus) {
  return RIDE_TRANSITIONS[from].includes(to)
}

export function isFinished(status: RideStatus) {
  return RIDE_TRANSITIONS[status].length === 0
}

export const ACTIVE_RIDE_STATUSES: readonly RideStatus[] = [
  'ACCEPTED',
  'DRIVER_EN_ROUTE',
  'DRIVER_ARRIVED',
  'IN_PROGRESS',
]

export const CANCELLABLE_BY_PASSENGER: readonly RideStatus[] = [
  'SCHEDULED',
  'SEARCHING',
  'ACCEPTED',
  'DRIVER_EN_ROUTE',
  'DRIVER_ARRIVED',
]

export type BookingChannel = 'APP' | 'WEB' | 'PHONE'
