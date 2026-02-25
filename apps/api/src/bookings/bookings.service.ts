import type { Booking, BookingChannel } from '@cab/database'
import type { CategoryOffer, CreateBookingInput, PhoneBookingInput, Place } from '@cab/schemas'
import {
  ACTIVE_RIDE_STATUSES,
  CANCELLABLE_BY_PASSENGER,
  EXTERNAL_PAYMENT_METHODS,
  hasPermission,
} from '@cab/types'
import { formatDayAndClock } from '@cab/utils'
import { Injectable, Logger, type OnModuleInit } from '@nestjs/common'
import type { TenantContext } from '../auth/decorators'
import { Clock } from '../common/clock'
import { conflict, forbidden, invalid, isUniqueViolation, notFound } from '../common/errors'
import { PrismaService } from '../database/prisma.service'
import { DispatchService } from '../dispatch/dispatch.service'
import { EventBus, rooms } from '../events/event-bus'
import { JobsService } from '../jobs/jobs.service'
import { NotificationsService } from '../notifications/notifications.service'
import { PaymentsService } from '../payments/payments.service'
import { bookingInclude, toBookingView } from './booking-view'
import { EstimatesService } from './estimates.service'
import { bookingReference } from './reference'
import { moveBooking } from './transitions'

const RELEASE_BEFORE_PICKUP_MS = 20 * 60_000
const OPEN_STATUSES = ['REQUESTED', 'SEARCHING', ...ACTIVE_RIDE_STATUSES] as const

@Injectable()
export class BookingsService implements OnModuleInit {
  private readonly logger = new Logger('Bookings')

  constructor(
    private readonly prisma: PrismaService,
    private readonly clock: Clock,
    private readonly dispatch: DispatchService,
    private readonly bus: EventBus,
    private readonly jobs: JobsService,
    private readonly payments: PaymentsService,
    private readonly estimates: EstimatesService,
    private readonly notifications: NotificationsService,
  ) {}

  onModuleInit() {
    this.jobs.handle('booking.release', ({ bookingId }) => this.release(bookingId!))
  }

  async create(
    tenant: TenantContext,
    userId: string,
    input: CreateBookingInput,
    channel: BookingChannel,
    options: { offerFirstTo?: { driverId: string; reason: string } } = {},
  ) {
    const { cooperativeId } = tenant
    const previous = await this.prisma.client.booking.findUnique({
      where: {
        createdById_idempotencyKey: { createdById: userId, idempotencyKey: input.idempotencyKey },
      },
    })
    if (previous) return this.view(previous.id, userId)

    const forOther = input.forThirdParty
    if (!forOther) {
      const open = await this.prisma.client.booking.count({
        where: { passengerId: userId, status: { in: [...OPEN_STATUSES] } },
      })
      if (open > 0) throw conflict('active_booking', 'Vous avez déjà une course en cours')
    }

    const now = this.clock.now()
    const estimate = await this.prisma.client.fareEstimate.findFirst({
      where: { id: input.estimateId, cooperativeId },
    })
    if (!estimate || (estimate.userId && estimate.userId !== userId)) throw notFound('Estimation')
    if (estimate.expiresAt < now) {
      throw invalid('estimate_expired', 'Cette estimation a expiré, relancez la recherche')
    }
    if (input.passengers > estimate.passengers) {
      throw invalid('estimate_mismatch', 'Le nombre de passagers dépasse celui de l’estimation')
    }
    const offer = (estimate.categories as unknown as CategoryOffer[]).find(
      (category) => category.code === input.category,
    )
    if (!offer) throw invalid('category_unavailable', 'Cette catégorie n’est pas proposée ici')
    if (!estimate.scheduledAt && !offer.available) {
      throw conflict('no_vehicle', 'Aucun véhicule de cette catégorie n’est disponible')
    }

    const pickup = estimate.pickup as unknown as Place
    let created: Booking
    try {
      created = await this.prisma.transaction(async (tx) => {
        const booking = await tx.booking.create({
          data: {
            cooperativeId,
            reference: bookingReference(),
            passengerId: forOther ? null : userId,
            createdById: userId,
            customerName: forOther?.name ?? null,
            customerPhone: forOther?.phone ?? null,
            channel,
            category: input.category,
            passengers: input.passengers,
            needs: input.needs,
            pickup: estimate.pickup as object,
            pickupLat: pickup.position.lat,
            pickupLng: pickup.position.lng,
            dropoff: estimate.dropoff as object,
            stops: estimate.stops as object,
            pickupNote: input.pickupNote ?? null,
            scheduledAt: estimate.scheduledAt,
            estimateId: estimate.id,
            distanceMeters: estimate.distanceMeters,
            durationSeconds: estimate.durationSeconds,
            route: estimate.route as object,
            fareMinCents: offer.fareMinCents,
            fareMaxCents: offer.fareMaxCents,
            paymentMethod: input.paymentMethod,
            idempotencyKey: input.idempotencyKey,
          },
        })
        await tx.rideStatusHistory.create({
          data: { bookingId: booking.id, toStatus: 'REQUESTED', actorUserId: userId },
        })
        return moveBooking(tx, booking, booking.scheduledAt ? 'SCHEDULED' : 'SEARCHING', userId)
      })
    } catch (error) {
      if (isUniqueViolation(error)) {
        const raced = await this.prisma.client.booking.findUnique({
          where: {
            createdById_idempotencyKey: {
              createdById: userId,
              idempotencyKey: input.idempotencyKey,
            },
          },
        })
        if (raced) return this.view(raced.id, userId)
      }
      throw error
    }

    this.bus.publish(
      'booking.created',
      cooperativeId,
      {
        bookingId: created.id,
        status: created.status,
      },
      [],
    )
    if (created.scheduledAt) {
      const delay = created.scheduledAt.getTime() - RELEASE_BEFORE_PICKUP_MS - now.getTime()
      await this.jobs.schedule(
        'booking.release',
        { bookingId: created.id },
        Math.max(0, delay),
        `release-${created.id}`,
      )
    } else if (options.offerFirstTo) {
      const { driverId, reason } = options.offerFirstTo
      await this.dispatch.offerTo(created.id, driverId, reason)
    } else {
      await this.startSearch(created.id)
    }
    return this.view(created.id, userId)
  }

  async createByPhone(tenant: TenantContext, operatorUserId: string, input: PhoneBookingInput) {
    if (!EXTERNAL_PAYMENT_METHODS.includes(input.paymentMethod)) {
      throw invalid(
        'payment_in_vehicle_only',
        'Une réservation téléphonique se règle dans le véhicule',
      )
    }
    const estimate = await this.estimates.estimate(tenant.cooperativeId, null, {
      pickup: input.pickup,
      dropoff: input.dropoff,
      stops: [],
      passengers: input.passengers,
      scheduledAt: input.scheduledAt,
    })
    const booking = await this.create(
      tenant,
      operatorUserId,
      {
        idempotencyKey: input.idempotencyKey,
        estimateId: estimate.id,
        category: input.category,
        passengers: input.passengers,
        needs: input.needs,
        pickupNote: input.pickupNote,
        paymentMethod: input.paymentMethod,
        scheduledAt: input.scheduledAt,
        forThirdParty: { name: input.customerName, phone: input.customerPhone },
      },
      'PHONE',
    )
    if (input.sendSms) {
      const cooperative = await this.prisma.client.cooperative.findUniqueOrThrow({
        where: { id: tenant.cooperativeId },
      })
      const when = booking.scheduledAt
        ? ` pour le ${formatDayAndClock(booking.scheduledAt, cooperative.timeZone)}`
        : ''
      await this.notifications.sendSms(
        null,
        input.customerPhone,
        'phone_booking_confirmed',
        `${cooperative.name} : votre taxi est réservé${when} au départ de ${input.pickup.label} (réf. ${booking.reference}). Nous vous rappelons si besoin.`,
        booking.id,
      )
    }
    return booking
  }

  private async startSearch(bookingId: string) {
    try {
      await this.dispatch.search(bookingId)
    } catch (error) {
      this.logger.error(`Dispatch failed for ${bookingId}: ${(error as Error).message}`)
      await this.jobs.schedule('dispatch.retry', { bookingId }, 5_000)
    }
  }

  async release(bookingId: string) {
    const booking = await this.prisma.client.booking.findUnique({ where: { id: bookingId } })
    if (!booking || booking.status !== 'SCHEDULED') return
    await this.prisma.transaction((tx) =>
      moveBooking(
        tx,
        booking,
        'SEARCHING',
        null,
        'Ouverture de la recherche avant la prise en charge',
      ),
    )
    await this.startSearch(bookingId)
  }

  async view(bookingId: string, userId: string) {
    const booking = await this.prisma.client.booking.findUniqueOrThrow({
      where: { id: bookingId },
      include: bookingInclude,
    })
    const acceptedOffer = await this.prisma.client.dispatchOffer.findFirst({
      where: { bookingId, status: 'ACCEPTED' },
      orderBy: { createdAt: 'desc' },
    })
    return toBookingView(booking, {
      showPin: booking.passengerId === userId || booking.createdById === userId,
      pickupEtaSeconds: acceptedOffer?.etaSeconds ?? null,
    })
  }

  async get(tenant: TenantContext, userId: string, bookingId: string) {
    const booking = await this.prisma.client.booking.findFirst({
      where: { id: bookingId, cooperativeId: tenant.cooperativeId },
      include: { ride: { include: { driver: true } } },
    })
    if (!booking || !this.canRead(tenant, userId, booking)) throw notFound('Réservation')
    return this.view(booking.id, userId)
  }

  private canRead(
    tenant: TenantContext,
    userId: string,
    booking: Booking & { ride: { driver: { userId: string } } | null },
  ) {
    if (booking.passengerId === userId || booking.createdById === userId) return true
    if (booking.ride?.driver.userId === userId) return true
    return hasPermission(tenant.roles, 'bookings:read-all')
  }

  async listMine(cooperativeId: string, userId: string, cursor: string | undefined, limit: number) {
    const bookings = await this.prisma.client.booking.findMany({
      where: { cooperativeId, OR: [{ passengerId: userId }, { createdById: userId }] },
      include: bookingInclude,
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: limit + 1,
      ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
    })
    const page = bookings.slice(0, limit)
    return {
      items: page.map((booking) => toBookingView(booking, { showPin: false })),
      nextCursor: bookings.length > limit ? (page.at(-1)?.id ?? null) : null,
    }
  }

  async cancel(tenant: TenantContext, userId: string, bookingId: string, reason?: string) {
    const booking = await this.prisma.client.booking.findFirst({
      where: { id: bookingId, cooperativeId: tenant.cooperativeId },
      include: { ride: true },
    })
    if (!booking) throw notFound('Réservation')
    const operator = hasPermission(tenant.roles, 'bookings:cancel-any')
    const owner = booking.passengerId === userId || booking.createdById === userId
    if (!owner && !operator) throw notFound('Réservation')
    if (!operator && !CANCELLABLE_BY_PASSENGER.includes(booking.status)) {
      throw forbidden('Cette course ne peut plus être annulée depuis l’application')
    }

    const now = this.clock.now()
    const withdrawn = await this.prisma.transaction(async (tx) => {
      const offers = await this.dispatch.withdrawOffers(tx, booking.id)
      await moveBooking(tx, booking, 'CANCELLED', userId, reason, {
        cancelReason:
          reason ?? (operator && !owner ? 'Annulée par la coopérative' : 'Annulée par le passager'),
      })
      if (booking.ride?.active) {
        await tx.ride.update({
          where: { id: booking.ride.id },
          data: { active: false, endedAt: now },
        })
        await tx.driver.update({
          where: { id: booking.ride.driverId },
          data: { availability: 'AVAILABLE', availableSince: now },
        })
      }
      return offers
    })

    for (const offer of withdrawn) {
      this.bus.publish(
        'dispatch.offer.expired',
        tenant.cooperativeId,
        { offerId: offer.id, bookingId },
        [rooms.driver(offer.driverId)],
      )
    }
    await this.payments.release(bookingId)
    this.bus.publish(
      'booking.cancelled',
      tenant.cooperativeId,
      { bookingId, status: 'CANCELLED' },
      this.dispatch.audienceOf(booking, booking.ride?.driverId),
    )
    return this.view(booking.id, userId)
  }
}
