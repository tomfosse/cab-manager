import type { Booking, DispatchPolicy } from '@cab/database'
import type { DispatchOfferView, Place } from '@cab/schemas'
import { Inject, Injectable, Logger, type OnModuleInit } from '@nestjs/common'
import { ridePin } from '../bookings/reference'
import { moveBooking } from '../bookings/transitions'
import { Clock } from '../common/clock'
import { conflict, isUniqueViolation, notFound } from '../common/errors'
import { PrismaService, type Tx } from '../database/prisma.service'
import { EventBus, rooms } from '../events/event-bus'
import { FleetService } from '../fleet/fleet.service'
import { JobsService } from '../jobs/jobs.service'
import { PaymentsService } from '../payments/payments.service'
import { ROUTING, type RoutingProvider } from '../routing/routing.provider'
import { type CabFairWeights, DEFAULT_WEIGHTS, explain, rank } from './cab-fair'

const DEFAULT_POLICY = {
  id: null,
  version: 'default',
  weights: DEFAULT_WEIGHTS,
  maxApproachSeconds: 900,
  offerTimeoutSeconds: 20,
  searchTimeoutSeconds: 240,
  radiusMeters: 4_000,
}

const RETRY_DELAY_MS = 15_000
const MAX_RADIUS_METERS = 12_000

type ActivePolicy = typeof DEFAULT_POLICY | (DispatchPolicy & { weights: CabFairWeights })

@Injectable()
export class DispatchService implements OnModuleInit {
  private readonly logger = new Logger('Dispatch')

  constructor(
    private readonly prisma: PrismaService,
    private readonly clock: Clock,
    private readonly fleet: FleetService,
    private readonly bus: EventBus,
    private readonly jobs: JobsService,
    private readonly payments: PaymentsService,
    @Inject(ROUTING) private readonly routing: RoutingProvider,
  ) {}

  onModuleInit() {
    this.jobs.handle('offer.expire', ({ offerId }) => this.expire(offerId!))
    this.jobs.handle('dispatch.retry', ({ bookingId }) => this.search(bookingId!))
  }

  async policyFor(cooperativeId: string): Promise<ActivePolicy> {
    const policy = await this.prisma.client.dispatchPolicy.findFirst({
      where: { cooperativeId, effectiveFrom: { lte: this.clock.now() } },
      orderBy: { effectiveFrom: 'desc' },
    })
    if (!policy) return DEFAULT_POLICY
    return { ...policy, weights: { ...DEFAULT_WEIGHTS, ...(policy.weights as object) } }
  }

  async search(bookingId: string): Promise<void> {
    const booking = await this.prisma.client.booking.findUnique({ where: { id: bookingId } })
    if (!booking || booking.status !== 'SEARCHING') return
    const pending = await this.prisma.client.dispatchOffer.count({
      where: { bookingId, status: 'PENDING' },
    })
    if (pending > 0) return

    if (booking.dispatchRound === 0) {
      const visitor = await this.demoVisitorFor(booking)
      if (visitor) {
        return this.offerTo(bookingId, visitor, 'Chauffeur de la démo servi en premier')
      }
    }

    const policy = await this.policyFor(booking.cooperativeId)
    const round = booking.dispatchRound + 1
    const radius = Math.min(MAX_RADIUS_METERS, policy.radiusMeters * 1.5 ** booking.dispatchRound)
    const pickup = { lat: booking.pickupLat, lng: booking.pickupLng }

    const tried = await this.prisma.client.dispatchOffer.findMany({
      where: { bookingId },
      select: { driverId: true },
    })
    const triedIds = new Set(tried.map((offer) => offer.driverId))
    const nearby = await this.fleet.availableAround(booking.cooperativeId, pickup, radius)
    const eligible = this.fleet
      .serving(nearby, booking.category, booking.passengers, booking.needs)
      .filter((driver) => !triedIds.has(driver.driverId))
    const etas = await this.routing.durationsTo(
      eligible.map((driver) => driver.position),
      pickup,
    )
    const now = this.clock.now()
    const { ranked, excluded } = rank(
      eligible.map((driver, index) => {
        const lastFree = [driver.availableSince, driver.lastRideEndedAt]
          .filter((date): date is Date => Boolean(date))
          .reduce((latest, date) => (date > latest ? date : latest), new Date(0))
        return {
          driverId: driver.driverId,
          etaSeconds: etas[index] ?? Number.POSITIVE_INFINITY,
          approachMeters: driver.meters,
          idleSeconds: lastFree.getTime() > 0 ? (now.getTime() - lastFree.getTime()) / 1000 : 0,
          ridesLastDay: driver.ridesLastDay,
          availableSecondsLastDay: driver.availableSecondsLastDay,
        }
      }),
      policy,
      booking.distanceMeters,
    )

    const chosen = ranked[0]
    await this.prisma.client.dispatchDecision.create({
      data: {
        bookingId,
        policyId: policy.id ?? (await this.ensurePolicy(booking.cooperativeId)).id,
        round,
        candidates: { ranked, excluded, radiusMeters: radius } as unknown as object,
        chosenDriverId: chosen?.driverId ?? null,
        reason: chosen ? explain(chosen) : 'Aucun chauffeur compatible dans la zone',
      },
    })
    await this.prisma.client.booking.update({
      where: { id: bookingId },
      data: { dispatchRound: round },
    })

    if (!chosen) {
      const startedAt = await this.searchStartedAt(booking)
      const searchEndsAt = startedAt.getTime() + policy.searchTimeoutSeconds * 1000
      if (now.getTime() >= searchEndsAt) {
        await this.giveUp(booking)
      } else {
        await this.jobs.schedule('dispatch.retry', { bookingId }, RETRY_DELAY_MS)
      }
      return
    }

    await this.sendOffer(booking, policy, {
      driverId: chosen.driverId,
      round,
      score: chosen.score,
      etaSeconds: chosen.etaSeconds,
    })
  }

  private async demoVisitorFor(booking: Booking) {
    const cooperative = await this.prisma.client.cooperative.findUnique({
      where: { id: booking.cooperativeId },
      select: { isDemo: true },
    })
    if (!cooperative?.isDemo) return null
    const pickup = { lat: booking.pickupLat, lng: booking.pickupLng }
    const nearby = await this.fleet.availableAround(
      booking.cooperativeId,
      pickup,
      MAX_RADIUS_METERS,
    )
    const serving = this.fleet.serving(nearby, booking.category, booking.passengers, booking.needs)
    if (serving.length === 0) return null
    const visitor = await this.prisma.client.driver.findFirst({
      where: { id: { in: serving.map((driver) => driver.driverId) }, isSimulated: false },
      select: { id: true },
    })
    return visitor?.id ?? null
  }

  async offerTo(bookingId: string, driverId: string, reason: string): Promise<void> {
    const booking = await this.prisma.client.booking.findUnique({ where: { id: bookingId } })
    const driver = await this.prisma.client.driver.findUnique({ where: { id: driverId } })
    if (!booking || booking.status !== 'SEARCHING' || !driver?.lastLat || !driver.lastLng) {
      return this.search(bookingId)
    }
    const policy = await this.policyFor(booking.cooperativeId)
    const round = booking.dispatchRound + 1
    const pickup = { lat: booking.pickupLat, lng: booking.pickupLng }
    const [etaSeconds = 0] = await this.routing.durationsTo(
      [{ lat: driver.lastLat, lng: driver.lastLng }],
      pickup,
    )
    await this.prisma.client.dispatchDecision.create({
      data: {
        bookingId,
        policyId: policy.id ?? (await this.ensurePolicy(booking.cooperativeId)).id,
        round,
        candidates: { offeredTo: driverId } as object,
        chosenDriverId: driverId,
        reason,
      },
    })
    await this.prisma.client.booking.update({
      where: { id: bookingId },
      data: { dispatchRound: round },
    })
    await this.sendOffer(booking, policy, { driverId, round, score: 0, etaSeconds })
  }

  private async sendOffer(
    booking: Booking,
    policy: ActivePolicy,
    chosen: { driverId: string; round: number; score: number; etaSeconds: number },
  ) {
    const offer = await this.prisma.client.dispatchOffer.create({
      data: {
        bookingId: booking.id,
        driverId: chosen.driverId,
        round: chosen.round,
        score: chosen.score,
        etaSeconds: Math.round(chosen.etaSeconds),
        expiresAt: new Date(this.clock.now().getTime() + policy.offerTimeoutSeconds * 1000),
      },
    })
    this.bus.publish(
      'dispatch.offer.created',
      booking.cooperativeId,
      this.offerView(booking, offer),
      [rooms.driver(chosen.driverId)],
    )
    await this.jobs.schedule(
      'offer.expire',
      { offerId: offer.id },
      policy.offerTimeoutSeconds * 1000 + 500,
      `expire-${offer.id}`,
    )
  }

  private async searchStartedAt(booking: Booking) {
    const entry = await this.prisma.client.rideStatusHistory.findFirst({
      where: { bookingId: booking.id, toStatus: 'SEARCHING' },
      orderBy: { createdAt: 'desc' },
    })
    return entry?.createdAt ?? booking.createdAt
  }

  private async ensurePolicy(cooperativeId: string) {
    return this.prisma.client.dispatchPolicy.upsert({
      where: { cooperativeId_version: { cooperativeId, version: DEFAULT_POLICY.version } },
      create: {
        cooperativeId,
        version: DEFAULT_POLICY.version,
        weights: DEFAULT_POLICY.weights as unknown as object,
        maxApproachSeconds: DEFAULT_POLICY.maxApproachSeconds,
        offerTimeoutSeconds: DEFAULT_POLICY.offerTimeoutSeconds,
        searchTimeoutSeconds: DEFAULT_POLICY.searchTimeoutSeconds,
        radiusMeters: DEFAULT_POLICY.radiusMeters,
        effectiveFrom: new Date(0),
      },
      update: {},
    })
  }

  offerView(
    booking: Booking,
    offer: { id: string; expiresAt: Date; etaSeconds: number; score: number },
  ): DispatchOfferView {
    return {
      id: offer.id,
      bookingId: booking.id,
      expiresAt: offer.expiresAt.toISOString(),
      pickup: booking.pickup as unknown as Place,
      dropoff: booking.dropoff as unknown as Place,
      pickupEtaSeconds: offer.etaSeconds,
      rideDurationSeconds: booking.durationSeconds,
      fareMinCents: booking.fareMinCents,
      fareMaxCents: booking.fareMaxCents,
      passengers: booking.passengers,
      pickupNote: booking.pickupNote,
      score: offer.score,
    }
  }

  private async giveUp(booking: Booking) {
    try {
      await this.prisma.transaction((tx) =>
        moveBooking(tx, booking, 'NO_DRIVER', null, 'Aucun chauffeur disponible dans le délai'),
      )
    } catch (error) {
      this.logger.warn(`Could not close ${booking.id}: ${(error as Error).message}`)
      return
    }
    this.bus.publish(
      'ride.status.updated',
      booking.cooperativeId,
      { bookingId: booking.id, status: 'NO_DRIVER' },
      this.audienceOf(booking),
    )
    await this.payments.release(booking.id)
  }

  audienceOf(booking: { id: string; passengerId: string | null }, driverId?: string | null) {
    return [
      rooms.booking(booking.id),
      ...(booking.passengerId ? [rooms.user(booking.passengerId)] : []),
      ...(driverId ? [rooms.driver(driverId)] : []),
    ]
  }

  async accept(offerId: string, userId: string) {
    const now = this.clock.now()
    const offer = await this.prisma.client.dispatchOffer.findUnique({
      where: { id: offerId },
      include: { driver: true, booking: true },
    })
    if (!offer || offer.driver.userId !== userId) throw notFound('Offre')

    const vehicle = await this.prisma.client.vehicle.findFirst({
      where: { driverId: offer.driverId, active: true },
    })
    if (!vehicle) throw conflict('no_vehicle', 'Aucun véhicule actif n’est associé à votre compte')

    try {
      await this.prisma.transaction(async (tx) => {
        const taken = await tx.dispatchOffer.updateMany({
          where: { id: offerId, status: 'PENDING', expiresAt: { gt: now } },
          data: { status: 'ACCEPTED', respondedAt: now },
        })
        if (taken.count === 0) {
          throw conflict('offer_unavailable', 'Cette course n’est plus disponible')
        }
        await this.assignWithin(tx, offer.booking, offer.driverId, vehicle.id, userId)
      })
    } catch (error) {
      if (isUniqueViolation(error)) {
        throw conflict('offer_unavailable', 'Cette course n’est plus disponible')
      }
      throw error
    }
    await this.announceAssignment(offer.bookingId, offer.driverId)
    return { bookingId: offer.bookingId }
  }

  private async assignWithin(
    tx: Tx,
    booking: Booking,
    driverId: string,
    vehicleId: string,
    actorUserId: string,
    reason?: string,
  ) {
    const accepted = await moveBooking(tx, booking, 'ACCEPTED', actorUserId, reason)
    await tx.ride.create({ data: { bookingId: booking.id, driverId, vehicleId, pin: ridePin() } })
    await moveBooking(tx, accepted, 'DRIVER_EN_ROUTE', actorUserId)
    await tx.ride.update({
      where: { bookingId: booking.id },
      data: { enRouteAt: this.clock.now() },
    })
    await tx.driver.update({ where: { id: driverId }, data: { availability: 'BUSY' } })
  }

  private async planApproach(bookingId: string) {
    const ride = await this.prisma.client.ride.findUnique({
      where: { bookingId },
      include: { booking: true, driver: true },
    })
    if (!ride || ride.driver.lastLat === null || ride.driver.lastLng === null) return
    const pickup = (ride.booking.pickup as unknown as Place).position
    const approach = await this.routing.route([
      { lat: ride.driver.lastLat, lng: ride.driver.lastLng },
      pickup,
    ])
    await this.prisma.client.ride.update({
      where: { bookingId },
      data: { approachRoute: approach.geometry as unknown as object },
    })
  }

  private async announceAssignment(bookingId: string, driverId: string) {
    await this.planApproach(bookingId)
    const booking = await this.prisma.client.booking.findUniqueOrThrow({ where: { id: bookingId } })
    this.bus.publish(
      'booking.driver_assigned',
      booking.cooperativeId,
      { bookingId, driverId, status: booking.status },
      this.audienceOf(booking, driverId),
    )
  }

  async decline(offerId: string, userId: string) {
    const offer = await this.prisma.client.dispatchOffer.findUnique({
      where: { id: offerId },
      include: { driver: true },
    })
    if (!offer || offer.driver.userId !== userId) throw notFound('Offre')
    const updated = await this.prisma.client.dispatchOffer.updateMany({
      where: { id: offerId, status: 'PENDING' },
      data: { status: 'DECLINED', respondedAt: this.clock.now() },
    })
    if (updated.count === 0) throw conflict('offer_unavailable', 'Cette offre a déjà expiré')
    await this.search(offer.bookingId)
  }

  async expire(offerId: string) {
    const offer = await this.prisma.client.dispatchOffer.findUnique({
      where: { id: offerId },
      include: { booking: true },
    })
    if (!offer) return
    const updated = await this.prisma.client.dispatchOffer.updateMany({
      where: { id: offerId, status: 'PENDING', expiresAt: { lte: this.clock.now() } },
      data: { status: 'EXPIRED' },
    })
    if (updated.count === 0) return
    this.bus.publish(
      'dispatch.offer.expired',
      offer.booking.cooperativeId,
      { offerId, bookingId: offer.bookingId },
      [rooms.driver(offer.driverId)],
    )
    await this.search(offer.bookingId)
  }

  async withdrawOffers(tx: Tx, bookingId: string) {
    const pending = await tx.dispatchOffer.findMany({ where: { bookingId, status: 'PENDING' } })
    await tx.dispatchOffer.updateMany({
      where: { bookingId, status: 'PENDING' },
      data: { status: 'WITHDRAWN', respondedAt: this.clock.now() },
    })
    return pending
  }

  async assignManually(
    cooperativeId: string,
    bookingId: string,
    driverId: string,
    actorUserId: string,
    reason: string,
  ) {
    const booking = await this.prisma.client.booking.findFirst({
      where: { id: bookingId, cooperativeId },
    })
    if (!booking) throw notFound('Réservation')
    const driver = await this.prisma.client.driver.findFirst({
      where: { id: driverId, cooperativeId, dossierStatus: 'APPROVED' },
      include: { vehicles: { where: { active: true }, take: 1 } },
    })
    const vehicle = driver?.vehicles[0]
    if (!driver || !vehicle) throw notFound('Chauffeur validé')

    try {
      await this.prisma.transaction(async (tx) => {
        const withdrawn = await this.withdrawOffers(tx, bookingId)
        for (const offer of withdrawn) {
          this.bus.publish(
            'dispatch.offer.expired',
            cooperativeId,
            { offerId: offer.id, bookingId },
            [rooms.driver(offer.driverId)],
          )
        }
        const searching =
          booking.status === 'SCHEDULED'
            ? await moveBooking(tx, booking, 'SEARCHING', actorUserId, 'Attribution manuelle')
            : booking
        await this.assignWithin(tx, searching, driver.id, vehicle.id, actorUserId, reason)
        await tx.auditLog.create({
          data: {
            cooperativeId,
            actorUserId,
            action: 'dispatch.manual_assignment',
            targetType: 'Booking',
            targetId: bookingId,
            reason,
            data: { driverId },
          },
        })
      })
    } catch (error) {
      if (isUniqueViolation(error)) {
        throw conflict('driver_busy', 'Ce chauffeur a déjà une course en cours')
      }
      throw error
    }
    await this.announceAssignment(bookingId, driver.id)
  }
}
