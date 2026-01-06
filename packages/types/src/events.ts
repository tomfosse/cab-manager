export const REALTIME_EVENTS = [
  'driver.location.updated',
  'driver.availability.changed',
  'dispatch.offer.created',
  'dispatch.offer.expired',
  'booking.created',
  'booking.driver_assigned',
  'booking.cancelled',
  'ride.status.updated',
  'ride.driver_arrived',
  'ride.started',
  'ride.completed',
  'payment.succeeded',
  'payment.failed',
  'safety.incident.created',
  'notification.received',
] as const

export type RealtimeEventName = (typeof REALTIME_EVENTS)[number]

export interface RealtimeEnvelope<TPayload = unknown> {
  id: string
  name: RealtimeEventName
  schemaVersion: number
  occurredAt: string
  cooperativeId: string
  payload: TPayload
}
