import type { Booking, Ride } from '@cab/database'
import type { RideStatus } from '@cab/types'
import { Injectable } from '@nestjs/common'
import { BookingsService } from '../bookings/bookings.service'
import { moveBooking } from '../bookings/transitions'
import { Clock } from '../common/clock'
import { conflict, invalid, notFound, tooMany } from '../common/errors'
import { PrismaService, type Tx } from '../database/prisma.service'
import { DispatchService } from '../dispatch/dispatch.service'
import { EventBus } from '../events/event-bus'
import { PaymentsService } from '../payments/payments.service'

const MAX_PIN_ATTEMPTS = 5
const NO_SHOW_AFTER_MS = 5 * 60_000

type Incident = 'NO_SHOW' | 'PASSENGER_CANCELLED' | 'VEHICLE_ISSUE' | 'SAFETY' | 'OTHER'
type RideWithBooking = Ride & { booking: Booking }

@Injectable()
export class RidesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly clock: Clock,
    private readonly bus: EventBus,
    private readonly payments: PaymentsService,
    private readonly dispatch: DispatchService,
    private readonly bookings: BookingsService,
  ) {}

  private async rideFor(cooperativeId: string, userId: string, bookingId: string) {
    const ride = await this.prisma.client.ride.findFirst({
      where: { bookingId, booking: { cooperativeId }, driver: { userId } },
      include: { booking: true },
    })
    if (!ride) throw notFound('Course')
    return ride
  }

  async arrive(cooperativeId: string, userId: string, bookingId: string) {
    const ride = await this.rideFor(cooperativeId, userId, bookingId)
    await this.prisma.transaction(async (tx) => {
      await moveBooking(tx, ride.booking, 'DRIVER_ARRIVED', userId)
      await tx.ride.update({ where: { id: ride.id }, data: { arrivedAt: this.clock.now() } })
    })
    this.announce('ride.driver_arrived', ride, 'DRIVER_ARRIVED')
    return this.bookings.view(bookingId, userId)
  }

  async start(cooperativeId: string, userId: string, bookingId: string, pin: string) {
    const ride = await this.rideFor(cooperativeId, userId, bookingId)
    if (ride.booking.status !== 'DRIVER_ARRIVED') {
      throw conflict('invalid_transition', 'Déclarez votre arrivée avant de démarrer la course')
    }
    if (ride.pinAttempts >= MAX_PIN_ATTEMPTS) {
      throw tooMany('Trop de codes erronés, contactez la coopérative pour démarrer la course')
    }
    if (pin !== ride.pin) {
      const updated = await this.prisma.client.ride.update({
        where: { id: ride.id },
        data: { pinAttempts: { increment: 1 } },
      })
      throw invalid('wrong_pin', 'Le code ne correspond pas', {
        attemptsLeft: Math.max(0, MAX_PIN_ATTEMPTS - updated.pinAttempts),
      })
    }
    return this.begin(ride, userId)
  }

  async startWithoutPin(
    cooperativeId: string,
    actorUserId: string,
    bookingId: string,
    reason: string,
  ) {
    const ride = await this.prisma.client.ride.findFirst({
      where: { bookingId, booking: { cooperativeId } },
      include: { booking: true },
    })
    if (!ride) throw notFound('Course')
    await this.prisma.client.auditLog.create({
      data: {
        cooperativeId,
        actorUserId,
        action: 'ride.start_without_pin',
        targetType: 'Booking',
        targetId: bookingId,
        reason,
      },
    })
    return this.begin(ride, actorUserId, 'Démarrage sans code validé par la coopérative')
  }

  private async begin(ride: RideWithBooking, actorUserId: string, reason?: string) {
    await this.prisma.transaction(async (tx) => {
      await moveBooking(tx, ride.booking, 'IN_PROGRESS', actorUserId, reason)
      await tx.ride.update({ where: { id: ride.id }, data: { startedAt: this.clock.now() } })
    })
    this.announce('ride.started', ride, 'IN_PROGRESS')
    return this.bookings.view(ride.bookingId, actorUserId)
  }

  async complete(
    cooperativeId: string,
    userId: string,
    bookingId: string,
    finalFareCents: number,
    meterReference?: string,
  ) {
    const ride = await this.rideFor(cooperativeId, userId, bookingId)
    await this.prisma.transaction(async (tx) => {
      await moveBooking(tx, ride.booking, 'COMPLETED', userId)
      await this.close(tx, ride, { finalFareCents, meterReference: meterReference ?? null })
    })
    this.announce('ride.completed', ride, 'COMPLETED', { finalFareCents })
    await this.payments.settle(bookingId, finalFareCents)
    return this.bookings.view(bookingId, userId)
  }

  async report(
    cooperativeId: string,
    userId: string,
    bookingId: string,
    kind: Incident,
    note?: string,
  ) {
    const ride = await this.rideFor(cooperativeId, userId, bookingId)
    const status = ride.booking.status
    const now = this.clock.now()
    let next: RideStatus
    if (kind === 'NO_SHOW') {
      if (status !== 'DRIVER_ARRIVED' || !ride.arrivedAt) {
        throw conflict('invalid_transition', 'L’absence se déclare une fois arrivé sur place')
      }
      const waitedMs = now.getTime() - ride.arrivedAt.getTime()
      if (waitedMs < NO_SHOW_AFTER_MS) {
        throw conflict(
          'too_early',
          'Attendez au moins cinq minutes avant de déclarer une absence',
          {
            waitSeconds: Math.ceil((NO_SHOW_AFTER_MS - waitedMs) / 1000),
          },
        )
      }
      next = 'NO_SHOW'
    } else {
      next = status === 'IN_PROGRESS' ? 'INTERRUPTED' : 'CANCELLED'
    }

    const reason = note ? `${incidentLabels[kind]} : ${note}` : incidentLabels[kind]
    await this.prisma.transaction(async (tx) => {
      await moveBooking(tx, ride.booking, next, userId, reason, {
        ...(next === 'CANCELLED' ? { cancelReason: reason } : {}),
      })
      await this.close(tx, ride, {})
      if (kind === 'SAFETY') {
        await tx.auditLog.create({
          data: {
            cooperativeId,
            actorUserId: userId,
            action: 'safety.incident',
            targetType: 'Booking',
            targetId: bookingId,
            reason,
          },
        })
      }
    })
    if (kind === 'SAFETY') {
      this.bus.publish(
        'safety.incident.created',
        cooperativeId,
        { bookingId, note: note ?? null },
        [],
      )
    }
    this.announce(next === 'CANCELLED' ? 'booking.cancelled' : 'ride.status.updated', ride, next)
    await this.payments.release(bookingId)
    return this.bookings.view(bookingId, userId)
  }

  private async close(
    tx: Tx,
    ride: RideWithBooking,
    data: { finalFareCents?: number; meterReference?: string | null },
  ) {
    const now = this.clock.now()
    await tx.ride.update({ where: { id: ride.id }, data: { ...data, active: false, endedAt: now } })
    await tx.driver.update({
      where: { id: ride.driverId },
      data: { availability: 'AVAILABLE', availableSince: now, lastRideEndedAt: now },
    })
  }

  private announce(
    name:
      | 'ride.driver_arrived'
      | 'ride.started'
      | 'ride.completed'
      | 'ride.status.updated'
      | 'booking.cancelled',
    ride: RideWithBooking,
    status: RideStatus,
    extra: object = {},
  ) {
    this.bus.publish(
      name,
      ride.booking.cooperativeId,
      { bookingId: ride.bookingId, status, ...extra },
      this.dispatch.audienceOf(ride.booking, ride.driverId),
    )
  }
}

const incidentLabels: Record<Incident, string> = {
  NO_SHOW: 'Passager absent',
  PASSENGER_CANCELLED: 'Annulée par le passager auprès du chauffeur',
  VEHICLE_ISSUE: 'Problème sur le véhicule',
  SAFETY: 'Incident de sécurité',
  OTHER: 'Autre incident',
}
