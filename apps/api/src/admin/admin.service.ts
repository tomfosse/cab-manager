import { CRITICAL_DOCUMENTS } from '@cab/types'
import { Injectable } from '@nestjs/common'
import { bookingInclude, toBookingView } from '../bookings/booking-view'
import { Clock } from '../common/clock'
import { conflict, notFound } from '../common/errors'
import { PrismaService } from '../database/prisma.service'
import { EventBus, rooms } from '../events/event-bus'
import { percentile, ratio } from './analytics'

const DAY_MS = 24 * 3_600_000
const ONLINE_WINDOW_MS = 2 * 60_000
const EXPIRY_NOTICE_MS = 30 * DAY_MS

@Injectable()
export class AdminService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly clock: Clock,
    private readonly bus: EventBus,
  ) {}

  async analytics(cooperativeId: string, days: number) {
    const now = this.clock.now()
    const since = new Date(now.getTime() - days * DAY_MS)
    const inPeriod = { cooperativeId, createdAt: { gte: since } }
    const [byStatus, assigned, rides, captured, online, perDriver] = await Promise.all([
      this.prisma.client.booking.groupBy({ by: ['status'], where: inPeriod, _count: true }),
      this.prisma.client.booking.count({ where: { ...inPeriod, ride: { isNot: null } } }),
      this.prisma.client.ride.findMany({
        where: { booking: inPeriod, enRouteAt: { not: null }, arrivedAt: { not: null } },
        select: { enRouteAt: true, arrivedAt: true },
      }),
      this.prisma.client.payment.aggregate({
        where: { ...inPeriod, status: 'CAPTURED' },
        _sum: { capturedCents: true },
      }),
      this.prisma.client.driver.count({
        where: {
          cooperativeId,
          availability: { in: ['AVAILABLE', 'BUSY'] },
          lastSeenAt: { gte: new Date(now.getTime() - ONLINE_WINDOW_MS) },
        },
      }),
      this.prisma.client.ride.groupBy({
        by: ['driverId'],
        where: { booking: { ...inPeriod, status: 'COMPLETED' } },
        _count: true,
      }),
    ])

    const counts = Object.fromEntries(byStatus.map((row) => [row.status, row._count]))
    const total = byStatus.reduce((sum, row) => sum + row._count, 0)
    const approach = rides.map(
      (ride) => (ride.arrivedAt!.getTime() - ride.enRouteAt!.getTime()) / 1000,
    )
    const completedPerDriver = perDriver.map((row) => row._count)
    return {
      since: since.toISOString(),
      bookings: total,
      byStatus: counts,
      assignmentRate: ratio(assigned, assigned + (counts.NO_DRIVER ?? 0)),
      cancellationRate: ratio(counts.CANCELLED ?? 0, total),
      approachSeconds: {
        p50: percentile(approach, 50),
        p95: percentile(approach, 95),
      },
      capturedCents: captured._sum.capturedCents ?? 0,
      driversOnline: online,
      fairness: {
        drivers: completedPerDriver.length,
        fewestRides: completedPerDriver.length ? Math.min(...completedPerDriver) : null,
        mostRides: completedPerDriver.length ? Math.max(...completedPerDriver) : null,
      },
    }
  }

  async bookings(
    cooperativeId: string,
    status: string | undefined,
    cursor: string | undefined,
    limit: number,
  ) {
    const bookings = await this.prisma.client.booking.findMany({
      where: { cooperativeId, ...(status ? { status: status as never } : {}) },
      include: bookingInclude,
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: limit + 1,
      ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
    })
    const page = bookings.slice(0, limit)
    return {
      items: page.map((booking) => ({
        ...toBookingView(booking, { showPin: false }),
        customerName: booking.customerName,
        customerPhone: booking.customerPhone,
        driverId: booking.ride?.driverId ?? null,
      })),
      nextCursor: bookings.length > limit ? (page.at(-1)?.id ?? null) : null,
    }
  }

  async drivers(cooperativeId: string) {
    const now = this.clock.now()
    const drivers = await this.prisma.client.driver.findMany({
      where: { cooperativeId },
      include: {
        vehicles: { where: { active: true }, take: 1 },
        documents: { where: { expiresAt: { lte: new Date(now.getTime() + EXPIRY_NOTICE_MS) } } },
      },
      orderBy: [{ dossierStatus: 'asc' }, { lastName: 'asc' }],
    })
    return drivers.map((driver) => ({
      id: driver.id,
      firstName: driver.firstName,
      lastName: driver.lastName,
      dossierStatus: driver.dossierStatus,
      availability: driver.availability,
      online:
        driver.lastSeenAt !== null &&
        now.getTime() - driver.lastSeenAt.getTime() < ONLINE_WINDOW_MS,
      position:
        driver.lastLat !== null && driver.lastLng !== null
          ? { lat: driver.lastLat, lng: driver.lastLng, heading: driver.lastHeading ?? 0 }
          : null,
      plate: driver.vehicles[0]?.plate ?? null,
      expiringDocuments: driver.documents.map((document) => ({
        type: document.type,
        expiresAt: document.expiresAt!.toISOString(),
        expired: document.expiresAt! <= now,
      })),
      isSimulated: driver.isSimulated,
    }))
  }

  async approve(cooperativeId: string, actorUserId: string, driverId: string) {
    const driver = await this.prisma.client.driver.findFirst({
      where: { id: driverId, cooperativeId },
      include: { documents: true },
    })
    if (!driver) throw notFound('Chauffeur')
    const now = this.clock.now()
    const missing = CRITICAL_DOCUMENTS.filter(
      (type) =>
        !driver.documents.some(
          (document) =>
            document.type === type &&
            document.status === 'APPROVED' &&
            (!document.expiresAt || document.expiresAt > now),
        ),
    )
    if (missing.length > 0) {
      throw conflict('documents_missing', 'Des pièces obligatoires manquent ou ont expiré', {
        missing,
      })
    }
    await this.prisma.client.$transaction([
      this.prisma.client.driver.update({
        where: { id: driverId },
        data: { dossierStatus: 'APPROVED' },
      }),
      this.prisma.client.auditLog.create({
        data: {
          cooperativeId,
          actorUserId,
          action: 'driver.approved',
          targetType: 'Driver',
          targetId: driverId,
          data: { from: driver.dossierStatus },
        },
      }),
    ])
    return { dossierStatus: 'APPROVED' as const }
  }

  async suspend(cooperativeId: string, actorUserId: string, driverId: string, reason: string) {
    const driver = await this.prisma.client.driver.findFirst({
      where: { id: driverId, cooperativeId },
    })
    if (!driver) throw notFound('Chauffeur')
    if (driver.availability === 'BUSY') {
      throw conflict('ride_in_progress', 'Le chauffeur termine une course, réessayez ensuite')
    }
    await this.prisma.client.$transaction([
      this.prisma.client.dispatchOffer.updateMany({
        where: { driverId, status: 'PENDING' },
        data: { status: 'WITHDRAWN', respondedAt: this.clock.now() },
      }),
      this.prisma.client.driver.update({
        where: { id: driverId },
        data: { dossierStatus: 'SUSPENDED', availability: 'OFFLINE' },
      }),
      this.prisma.client.auditLog.create({
        data: {
          cooperativeId,
          actorUserId,
          action: 'driver.suspended',
          targetType: 'Driver',
          targetId: driverId,
          reason,
          data: { from: driver.dossierStatus },
        },
      }),
    ])
    this.bus.publish(
      'driver.availability.changed',
      cooperativeId,
      { driverId, availability: 'OFFLINE' },
      [rooms.driver(driverId)],
    )
    return { dossierStatus: 'SUSPENDED' as const }
  }

  audit(cooperativeId: string, limit: number) {
    return this.prisma.client.auditLog.findMany({
      where: { cooperativeId },
      orderBy: { createdAt: 'desc' },
      take: limit,
    })
  }

  async ledgerCsv(cooperativeId: string, days: number) {
    const since = new Date(this.clock.now().getTime() - days * DAY_MS)
    const entries = await this.prisma.client.ledgerEntry.findMany({
      where: { cooperativeId, createdAt: { gte: since } },
      orderBy: { createdAt: 'asc' },
    })
    const header = 'date;reference;compte;sens;montant;chauffeur;libellé'
    const lines = entries.map((entry) =>
      [
        entry.createdAt.toISOString(),
        entry.reference,
        entry.account,
        entry.direction === 'DEBIT' ? 'débit' : 'crédit',
        (entry.amountCents / 100).toFixed(2).replace('.', ','),
        entry.driverId ?? '',
        `"${entry.description.replaceAll('"', '""')}"`,
      ].join(';'),
    )
    return `\uFEFF${[header, ...lines].join('\n')}\n`
  }
}
