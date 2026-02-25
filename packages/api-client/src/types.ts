import type { Booking, DispatchOfferView, PaymentIntent, Session } from '@cab/schemas'
import type { DriverAvailability, RideStatus, VehicleCategoryCode } from '@cab/types'

export type Profile = Omit<Session, 'accessToken' | 'refreshToken' | 'expiresAt'>

export interface Cooperative {
  id: string
  slug: string
  name: string
  city: string
  timeZone: string
  supportPhone: string | null
  center: { lat: number; lng: number }
  serviceArea: { lat: number; lng: number }[]
  isDemo: boolean
  categories: { code: VehicleCategoryCode; name: string; tagline: string }[]
}

export interface NearbyTaxi {
  position: { lat: number; lng: number }
  heading: number | null
}

export interface Page<T> {
  items: T[]
  nextCursor: string | null
}

export interface DriverProfile {
  id: string
  firstName: string
  lastName: string
  photoUrl: string | null
  dossierStatus: 'INCOMPLETE' | 'IN_REVIEW' | 'APPROVED' | 'SUSPENDED'
  availability: DriverAvailability
  position: { lat: number; lng: number; heading: number } | null
  rating: number | null
  vehicle: {
    id: string
    model: string
    color: string
    plate: string
    seats: number
    equipment: string[]
  } | null
  activeRide: Booking | null
  offer: DispatchOfferView | null
}

export interface Earnings {
  since: string
  totalCents: number
  rides: number
  days: { date: string; amountCents: number; rides: number }[]
}

export interface InboxItem {
  id: string
  template: string
  bookingId: string | null
  createdAt: string
}

export interface Ticket {
  id: string
  kind: string
  status: 'OPEN' | 'IN_PROGRESS' | 'RESOLVED' | 'CLOSED'
  subject: string
  body: string
  bookingId: string | null
  createdAt: string
  user?: { displayName: string | null; email: string | null; phone: string | null } | null
}

export interface Analytics {
  since: string
  bookings: number
  byStatus: Partial<Record<RideStatus, number>>
  assignmentRate: number | null
  cancellationRate: number | null
  approachSeconds: { p50: number | null; p95: number | null }
  capturedCents: number
  driversOnline: number
  fairness: { drivers: number; fewestRides: number | null; mostRides: number | null }
}

export interface AdminBooking extends Booking {
  customerName: string | null
  customerPhone: string | null
  driverId: string | null
}

export interface AdminDriver {
  id: string
  firstName: string
  lastName: string
  dossierStatus: DriverProfile['dossierStatus']
  availability: DriverAvailability
  online: boolean
  position: { lat: number; lng: number; heading: number } | null
  plate: string | null
  expiringDocuments: { type: string; expiresAt: string; expired: boolean }[]
  isSimulated: boolean
}

export interface AuditEntry {
  id: string
  action: string
  actorUserId: string | null
  targetType: string
  targetId: string
  reason: string | null
  createdAt: string
}

export interface SandboxTokens {
  accessToken: string
  refreshToken: string
  expiresAt: string
}

export interface Sandbox {
  cooperativeId: string
  slug: string
  expiresAt: string
  sessions: {
    passenger: SandboxTokens
    driver: SandboxTokens | null
    operator: SandboxTokens
  }
}

export type { Booking, DispatchOfferView, PaymentIntent, Session }
