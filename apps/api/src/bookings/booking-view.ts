import type { Booking as BookingView, Place } from '@cab/schemas'
import type { LatLng } from '@cab/utils'
import type { Prisma } from '@cab/database'

export const bookingInclude = {
  ride: { include: { driver: true, vehicle: true } },
} satisfies Prisma.BookingInclude

export type BookingWithRide = Prisma.BookingGetPayload<{ include: typeof bookingInclude }>

const SHOW_POSITION_FROM = ['ACCEPTED', 'DRIVER_EN_ROUTE', 'DRIVER_ARRIVED', 'IN_PROGRESS']
const SHOW_APPROACH_FROM = ['ACCEPTED', 'DRIVER_EN_ROUTE']

export function toBookingView(
  booking: BookingWithRide,
  options: { showPin: boolean; pickupEtaSeconds?: number | null },
): BookingView {
  const ride = booking.ride
  const driver = ride?.driver
  const rating = driver && driver.ratingCount > 0 ? driver.ratingTotal / driver.ratingCount : null
  return {
    id: booking.id,
    reference: booking.reference,
    status: booking.status,
    channel: booking.channel,
    category: booking.category,
    pickup: booking.pickup as unknown as Place,
    dropoff: booking.dropoff as unknown as Place,
    stops: booking.stops as unknown as Place[],
    route: booking.route as unknown as LatLng[],
    approach:
      ride?.approachRoute && SHOW_APPROACH_FROM.includes(booking.status)
        ? (ride.approachRoute as unknown as LatLng[])
        : null,
    passengers: booking.passengers,
    pickupNote: booking.pickupNote,
    scheduledAt: booking.scheduledAt?.toISOString() ?? null,
    createdAt: booking.createdAt.toISOString(),
    fareMinCents: booking.fareMinCents,
    fareMaxCents: booking.fareMaxCents,
    finalFareCents: ride?.finalFareCents ?? null,
    paymentMethod: booking.paymentMethod,
    pin: options.showPin && ride?.active ? ride.pin : null,
    driver:
      ride && driver
        ? {
            id: driver.id,
            firstName: driver.firstName,
            photoUrl: driver.photoUrl,
            rating: rating === null ? null : Math.round(rating * 10) / 10,
            vehicle: {
              model: ride.vehicle.model,
              color: ride.vehicle.color,
              plate: ride.vehicle.plate,
              category: booking.category,
            },
          }
        : null,
    pickupEtaSeconds: options.pickupEtaSeconds ?? null,
    lastDriverPosition:
      driver &&
      SHOW_POSITION_FROM.includes(booking.status) &&
      driver.lastLat !== null &&
      driver.lastLng !== null &&
      driver.lastSeenAt
        ? {
            lat: driver.lastLat,
            lng: driver.lastLng,
            heading: driver.lastHeading ?? 0,
            recordedAt: driver.lastSeenAt.toISOString(),
          }
        : null,
  }
}
