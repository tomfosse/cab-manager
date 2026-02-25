import type { LocationUpdate } from '@cab/schemas'
import { CRITICAL_DOCUMENTS, type DriverAvailability } from '@cab/types'
import { Injectable } from '@nestjs/common'
import { BookingsService } from '../bookings/bookings.service'
import { Clock } from '../common/clock'
import { conflict, forbidden, invalid, notFound } from '../common/errors'
import { PrismaService } from '../database/prisma.service'
import { DispatchService } from '../dispatch/dispatch.service'
import { EventBus, rooms } from '../events/event-bus'

const MAX_CLOCK_SKEW_MS = 30_000
const MAX_POSITION_AGE_MS = 2 * 60_000
const MAX_ACCURACY_METERS = 150

@Injectable()
export class DriversService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly clock: Clock,
    private readonly bus: EventBus,
    private readonly dispatch: DispatchService,
    private readonly bookings: BookingsService,
  ) {}

  async driverOf(cooperativeId: string, userId: string) {
    const driver = await this.prisma.client.driver.findUnique({
      where: { cooperativeId_userId: { cooperativeId, userId } },
    })
    if (!driver) throw notFound('Profil chauffeur')
    return driver
  }

  async me(cooperativeId: string, userId: string) {
    const driver = await this.driverOf(cooperativeId, userId)
    const [vehicle, ride, offer] = await Promise.all([
      this.prisma.client.vehicle.findFirst({ where: { driverId: driver.id, active: true } }),
      this.prisma.client.ride.findFirst({ where: { driverId: driver.id, active: true } }),
      this.currentOffer(cooperativeId, userId),
    ])
    return {
      id: driver.id,
      firstName: driver.firstName,
      lastName: driver.lastName,
      photoUrl: driver.photoUrl,
      dossierStatus: driver.dossierStatus,
      availability: driver.availability,
      position:
        driver.lastLat !== null && driver.lastLng !== null
          ? { lat: driver.lastLat, lng: driver.lastLng, heading: driver.lastHeading ?? 0 }
          : null,
      rating:
        driver.ratingCount > 0
          ? Math.round((driver.ratingTotal / driver.ratingCount) * 10) / 10
          : null,
      vehicle: vehicle && {
        id: vehicle.id,
        model: vehicle.model,
        color: vehicle.color,
        plate: vehicle.plate,
        seats: vehicle.seats,
        equipment: vehicle.equipment,
      },
      activeRide: ride ? await this.bookings.view(ride.bookingId, userId) : null,
      offer,
    }
  }

  async currentOffer(cooperativeId: string, userId: string) {
    const driver = await this.driverOf(cooperativeId, userId)
    const offer = await this.prisma.client.dispatchOffer.findFirst({
      where: { driverId: driver.id, status: 'PENDING', expiresAt: { gt: this.clock.now() } },
      include: { booking: true },
    })
    return offer ? this.dispatch.offerView(offer.booking, offer) : null
  }

  async setAvailability(
    cooperativeId: string,
    userId: string,
    status: Exclude<DriverAvailability, 'BUSY'>,
  ) {
    const driver = await this.driverOf(cooperativeId, userId)
    if (driver.availability === 'BUSY') {
      throw conflict('ride_in_progress', 'Terminez la course en cours avant de changer de statut')
    }
    if (status === 'AVAILABLE') {
      if (driver.dossierStatus !== 'APPROVED') {
        throw forbidden('Votre dossier doit être validé par la coopérative')
      }
      const expired = await this.prisma.client.driverDocument.findFirst({
        where: {
          driverId: driver.id,
          type: { in: [...CRITICAL_DOCUMENTS] },
          expiresAt: { lte: this.clock.now() },
        },
      })
      if (expired) {
        throw forbidden('Un document obligatoire a expiré, mettez-le à jour pour reprendre')
      }
    }
    if (status !== 'AVAILABLE') {
      const pending = await this.prisma.client.dispatchOffer.findFirst({
        where: { driverId: driver.id, status: 'PENDING' },
      })
      if (pending) await this.dispatch.decline(pending.id, userId)
    }

    const updated = await this.prisma.client.driver.update({
      where: { id: driver.id },
      data: {
        availability: status,
        availableSince: status === 'AVAILABLE' ? this.clock.now() : driver.availableSince,
      },
    })
    this.bus.publish(
      'driver.availability.changed',
      cooperativeId,
      { driverId: driver.id, availability: updated.availability },
      [rooms.driver(driver.id)],
    )
    return { availability: updated.availability }
  }

  async updateLocation(cooperativeId: string, userId: string, input: LocationUpdate) {
    const driver = await this.driverOf(cooperativeId, userId)
    const now = this.clock.now()
    const recordedAt = new Date(input.recordedAt)
    if (recordedAt.getTime() > now.getTime() + MAX_CLOCK_SKEW_MS) {
      throw invalid('location_in_future', 'L’horodatage de la position est dans le futur')
    }
    if (recordedAt.getTime() < now.getTime() - MAX_POSITION_AGE_MS) {
      return { accepted: false }
    }
    if (driver.lastSeenAt && recordedAt <= driver.lastSeenAt) return { accepted: false }

    const ride = await this.prisma.client.ride.findFirst({
      where: { driverId: driver.id, active: true },
      include: { booking: { select: { id: true, passengerId: true } } },
    })
    await this.prisma.client.driverLocation.create({
      data: {
        driverId: driver.id,
        bookingId: ride?.bookingId ?? null,
        lat: input.lat,
        lng: input.lng,
        heading: input.heading,
        accuracy: input.accuracy,
        recordedAt,
      },
    })
    if (input.accuracy > MAX_ACCURACY_METERS) return { accepted: false }

    await this.prisma.client.$executeRaw`
      update "Driver"
      set "lastLat" = ${input.lat}, "lastLng" = ${input.lng}, "lastHeading" = ${input.heading},
          "lastAccuracy" = ${input.accuracy}, "lastSeenAt" = ${recordedAt},
          position = st_makepoint(${input.lng}, ${input.lat})::geography
      where id = ${driver.id}`

    if (ride) {
      this.bus.publish(
        'driver.location.updated',
        cooperativeId,
        {
          bookingId: ride.bookingId,
          lat: input.lat,
          lng: input.lng,
          heading: input.heading ?? 0,
          recordedAt: recordedAt.toISOString(),
        },
        this.dispatch.audienceOf(ride.booking, driver.id),
      )
    }
    return { accepted: true }
  }

  async earnings(cooperativeId: string, userId: string, days: number) {
    const driver = await this.driverOf(cooperativeId, userId)
    const cooperative = await this.prisma.client.cooperative.findUniqueOrThrow({
      where: { id: cooperativeId },
    })
    const since = new Date(this.clock.now().getTime() - days * 24 * 3_600_000)
    const entries = await this.prisma.client.ledgerEntry.findMany({
      where: { driverId: driver.id, account: 'drivers:earnings', createdAt: { gte: since } },
      orderBy: { createdAt: 'asc' },
    })
    const dayOf = new Intl.DateTimeFormat('en-CA', { timeZone: cooperative.timeZone })
    const byDay = new Map<string, { date: string; amountCents: number; rides: number }>()
    for (const entry of entries) {
      const date = dayOf.format(entry.createdAt)
      const day = byDay.get(date) ?? { date, amountCents: 0, rides: 0 }
      day.amountCents += entry.direction === 'CREDIT' ? entry.amountCents : -entry.amountCents
      day.rides += entry.kind === 'fare' ? 1 : 0
      byDay.set(date, day)
    }
    const daysList = [...byDay.values()]
    return {
      since: since.toISOString(),
      totalCents: daysList.reduce((sum, day) => sum + day.amountCents, 0),
      rides: daysList.reduce((sum, day) => sum + day.rides, 0),
      days: daysList,
    }
  }
}
