import { createHash, randomBytes, randomUUID } from 'node:crypto'
import type { Place } from '@cab/schemas'
import { servesCategory } from '@cab/types'
import { distanceMeters, isInsidePolygon, type LatLng } from '@cab/utils'
import { Inject, Injectable, Logger, type OnModuleInit } from '@nestjs/common'
import type { TenantContext } from '../auth/decorators'
import { BookingsService } from '../bookings/bookings.service'
import { EstimatesService } from '../bookings/estimates.service'
import { Clock } from '../common/clock'
import { conflict, forbidden, notFound, tooMany } from '../common/errors'
import { ENV } from '../config/config.module'
import type { Env } from '../config/env'
import { PrismaService } from '../database/prisma.service'
import { JobsService } from '../jobs/jobs.service'
import { SessionsService } from '../auth/sessions.service'
import { DemoSimulator } from './demo.simulator'

const SANDBOX_TTL_MS = 2 * 3_600_000
const SANDBOXES_PER_VISITOR_PER_HOUR = 5
const MAX_ACTIVE_SANDBOXES = 150
const CLEANUP_EVERY_MS = 10 * 60_000
const TEST_RIDE_PICKUP_METERS = 350
const TEST_RIDE_LENGTH_METERS = 2_600

function shifted(point: LatLng, meters: number, bearing: number): LatLng {
  const radians = (bearing * Math.PI) / 180
  return {
    lat: point.lat + (meters * Math.cos(radians)) / 111_320,
    lng:
      point.lng + (meters * Math.sin(radians)) / (111_320 * Math.cos((point.lat * Math.PI) / 180)),
  }
}

export interface SandboxSettings {
  sandboxUserIds?: string[]
  visitorKey?: string
}

@Injectable()
export class DemoService implements OnModuleInit {
  private readonly logger = new Logger('Demo')

  constructor(
    private readonly prisma: PrismaService,
    private readonly clock: Clock,
    private readonly sessions: SessionsService,
    private readonly jobs: JobsService,
    private readonly simulator: DemoSimulator,
    private readonly bookings: BookingsService,
    private readonly estimates: EstimatesService,
    @Inject(ENV) private readonly env: Env,
  ) {}

  async onModuleInit() {
    if (this.env.APP_MODE !== 'demo') return
    this.jobs.handle('demo.cleanup', async () => {
      await this.cleanup()
      await this.jobs.schedule('demo.cleanup', {}, CLEANUP_EVERY_MS, `cleanup-${Date.now()}`)
    })
    await this.jobs.schedule('demo.cleanup', {}, 5_000, 'cleanup-boot')
  }

  async createSandbox(visitorAddress: string, userAgent?: string) {
    if (this.env.APP_MODE !== 'demo') throw forbidden('La démonstration n’est pas activée')
    const now = this.clock.now()
    const visitorKey = createHash('sha256')
      .update(`${this.env.SESSION_SECRET}:${visitorAddress}`)
      .digest('hex')
      .slice(0, 24)

    const [recent, active] = await Promise.all([
      this.prisma.client.cooperative.count({
        where: {
          isDemo: true,
          createdAt: { gte: new Date(now.getTime() - 3_600_000) },
          settings: { path: ['visitorKey'], equals: visitorKey },
        },
      }),
      this.prisma.client.cooperative.count({ where: { isDemo: true, demoExpiresAt: { gt: now } } }),
    ])
    if (recent >= SANDBOXES_PER_VISITOR_PER_HOUR) {
      throw tooMany('Trop de démonstrations ouvertes depuis cette adresse, réessayez plus tard')
    }
    if (active >= MAX_ACTIVE_SANDBOXES) {
      throw tooMany('La démonstration est très demandée, réessayez dans quelques minutes')
    }

    const template = await this.prisma.client.cooperative.findUnique({
      where: { slug: this.env.DEMO_TEMPLATE_SLUG },
      include: {
        categories: true,
        tariffRules: true,
        policies: true,
        drivers: {
          include: { vehicles: { where: { active: true } } },
          orderBy: { createdAt: 'asc' },
        },
      },
    })
    if (!template) throw notFound('Coopérative de démonstration')

    const suffix = randomBytes(4).toString('hex')
    const sandbox = await this.prisma.transaction(async (tx) => {
      const userIds: string[] = []
      const user = async (displayName: string) => {
        const created = await tx.user.create({ data: { displayName } })
        userIds.push(created.id)
        return created
      }

      const cooperative = await tx.cooperative.create({
        data: {
          slug: `${template.slug}-${suffix}`,
          name: template.name,
          city: template.city,
          timeZone: template.timeZone,
          supportPhone: template.supportPhone,
          centerLat: template.centerLat,
          centerLng: template.centerLng,
          serviceArea: template.serviceArea as object,
          settings: { ...(template.settings as object), visitorKey },
          isDemo: true,
          demoExpiresAt: new Date(now.getTime() + SANDBOX_TTL_MS),
        },
      })
      await tx.vehicleCategory.createMany({
        data: template.categories.map(
          ({ id: _id, cooperativeId: _cooperativeId, ...category }) => ({
            ...category,
            cooperativeId: cooperative.id,
          }),
        ),
      })
      await tx.tariffRule.createMany({
        data: template.tariffRules.map(
          ({ id: _id, cooperativeId: _cooperativeId, createdAt: _createdAt, ...rule }) => ({
            ...rule,
            cooperativeId: cooperative.id,
          }),
        ),
      })
      await tx.dispatchPolicy.createMany({
        data: template.policies.map(
          ({ id: _id, cooperativeId: _cooperativeId, createdAt: _createdAt, ...policy }) => ({
            ...policy,
            weights: policy.weights as object,
            cooperativeId: cooperative.id,
          }),
        ),
      })

      let visitorDriverUserId: string | null = null
      for (const [index, driver] of template.drivers.entries()) {
        const visitor = index === 0
        const account = await user(`${driver.firstName} ${driver.lastName}`)
        await tx.membership.create({
          data: { userId: account.id, cooperativeId: cooperative.id, roles: ['DRIVER'] },
        })
        const copy = await tx.driver.create({
          data: {
            cooperativeId: cooperative.id,
            userId: account.id,
            firstName: driver.firstName,
            lastName: driver.lastName,
            photoUrl: driver.photoUrl,
            dossierStatus: 'APPROVED',
            availability: visitor ? 'OFFLINE' : 'AVAILABLE',
            availableSince: new Date(now.getTime() - (5 + index * 7) * 60_000),
            ratingTotal: driver.ratingTotal,
            ratingCount: driver.ratingCount,
            lastLat: driver.lastLat,
            lastLng: driver.lastLng,
            lastHeading: driver.lastHeading,
            lastAccuracy: 8,
            lastSeenAt: now,
            isSimulated: !visitor,
          },
        })
        await tx.$executeRaw`update "Driver" set position = st_makepoint(${driver.lastLng}, ${driver.lastLat})::geography where id = ${copy.id}`
        await tx.vehicle.createMany({
          data: driver.vehicles.map(
            ({
              id: _id,
              cooperativeId: _cooperativeId,
              driverId: _driverId,
              createdAt: _createdAt,
              ...vehicle
            }) => ({
              ...vehicle,
              cooperativeId: cooperative.id,
              driverId: copy.id,
            }),
          ),
        })
        if (visitor) visitorDriverUserId = account.id
      }

      const passenger = await user('Visiteur')
      await tx.membership.create({
        data: { userId: passenger.id, cooperativeId: cooperative.id, roles: ['PASSENGER'] },
      })
      const operator = await user('Régulation')
      await tx.membership.create({
        data: {
          userId: operator.id,
          cooperativeId: cooperative.id,
          roles: ['COOP_ADMIN', 'OPERATOR'],
        },
      })
      await tx.cooperative.update({
        where: { id: cooperative.id },
        data: { settings: { ...(cooperative.settings as object), sandboxUserIds: userIds } },
      })
      return {
        cooperative,
        passengerId: passenger.id,
        operatorId: operator.id,
        visitorDriverUserId,
      }
    })

    const [passenger, operator, driver] = await Promise.all([
      this.sessions.open(sandbox.passengerId, userAgent),
      this.sessions.open(sandbox.operatorId, userAgent),
      sandbox.visitorDriverUserId
        ? this.sessions.open(sandbox.visitorDriverUserId, userAgent)
        : null,
    ])
    await this.simulator.start(sandbox.cooperative.id)
    this.logger.log(`Opened sandbox ${sandbox.cooperative.slug}`)

    const tokens = (session: typeof passenger | null) =>
      session && {
        accessToken: session.accessToken,
        refreshToken: session.refreshToken,
        expiresAt: session.expiresAt.toISOString(),
      }
    return {
      cooperativeId: sandbox.cooperative.id,
      slug: sandbox.cooperative.slug,
      expiresAt: sandbox.cooperative.demoExpiresAt!.toISOString(),
      sessions: {
        passenger: tokens(passenger),
        driver: tokens(driver),
        operator: tokens(operator),
      },
    }
  }

  async testRide(tenant: TenantContext, userId: string) {
    const cooperative = await this.sandboxOf(tenant.cooperativeId)
    const driver = await this.prisma.client.driver.findUnique({
      where: { cooperativeId_userId: { cooperativeId: cooperative.id, userId } },
      include: { vehicles: { where: { active: true }, take: 1 } },
    })
    if (!driver) throw notFound('Profil chauffeur')
    if (driver.availability !== 'AVAILABLE' || driver.lastLat === null || driver.lastLng === null) {
      throw conflict('driver_offline', 'Passez en service pour recevoir une course d’essai')
    }
    const vehicle = driver.vehicles[0]
    const category = cooperative.categories.find(
      (candidate) => vehicle && servesCategory(vehicle, candidate.code),
    )
    if (!category) throw conflict('no_vehicle', 'Aucun véhicule actif n’est associé à votre compte')

    const area = cooperative.serviceArea as unknown as LatLng[]
    const served = (point: LatLng) => area.length < 3 || isInsidePolygon(point, area)
    const position = { lat: driver.lastLat, lng: driver.lastLng }
    const center = { lat: cooperative.centerLat, lng: cooperative.centerLng }
    const bearing = Math.floor(Math.random() * 360)
    const pickup = shifted(position, TEST_RIDE_PICKUP_METERS, bearing)
    const towardCenter =
      distanceMeters(pickup, center) > TEST_RIDE_LENGTH_METERS
        ? (Math.atan2(center.lng - pickup.lng, center.lat - pickup.lat) * 180) / Math.PI
        : bearing + 90
    const dropoff = [0, 90, 180, 270]
      .map((turn) => shifted(pickup, TEST_RIDE_LENGTH_METERS, towardCenter + turn))
      .find(served)
    if (!served(pickup) || !dropoff) {
      throw conflict('outside_service_area', 'Rapprochez-vous du centre pour une course d’essai')
    }

    const place = (label: string, address: string, point: LatLng): Place => ({
      label,
      address,
      position: point,
    })
    const estimate = await this.estimates.estimate(cooperative.id, null, {
      pickup: place('Client de démonstration', 'À quelques rues de votre position', pickup),
      dropoff: place('Destination du client', cooperative.city, dropoff),
      stops: [],
      passengers: 1,
    })
    return this.bookings.create(
      tenant,
      userId,
      {
        idempotencyKey: randomUUID(),
        estimateId: estimate.id,
        category: category.code,
        passengers: 1,
        needs: [],
        paymentMethod: 'CASH',
        forThirdParty: { name: 'Client de démonstration', phone: '' },
      },
      'PHONE',
      {
        offerFirstTo: {
          driverId: driver.id,
          reason: 'Course d’essai proposée au chauffeur de la démonstration',
        },
      },
    )
  }

  async testRideCode(tenant: TenantContext, userId: string, bookingId: string) {
    await this.sandboxOf(tenant.cooperativeId)
    const ride = await this.prisma.client.ride.findFirst({
      where: { bookingId, booking: { cooperativeId: tenant.cooperativeId }, driver: { userId } },
      select: { pin: true },
    })
    if (!ride) throw notFound('Course')
    return { pin: ride.pin }
  }

  private async sandboxOf(cooperativeId: string) {
    const cooperative = await this.prisma.client.cooperative.findUnique({
      where: { id: cooperativeId },
      include: { categories: { where: { enabled: true }, orderBy: { sortOrder: 'asc' } } },
    })
    if (!cooperative?.isDemo || !cooperative.demoExpiresAt) {
      throw forbidden('Les courses d’essai sont réservées aux espaces de démonstration')
    }
    return cooperative
  }

  async cleanup() {
    const expired = await this.prisma.client.cooperative.findMany({
      where: { isDemo: true, demoExpiresAt: { lte: this.clock.now() } },
      select: { id: true, slug: true, settings: true },
    })
    for (const cooperative of expired) {
      const userIds = (cooperative.settings as SandboxSettings).sandboxUserIds ?? []
      await this.prisma.client.$transaction([
        this.prisma.client.$executeRawUnsafe(`set local cab.purge_demo = 'on'`),
        this.prisma.client.ledgerEntry.deleteMany({ where: { cooperativeId: cooperative.id } }),
        this.prisma.client.booking.deleteMany({ where: { cooperativeId: cooperative.id } }),
        this.prisma.client.cooperative.delete({ where: { id: cooperative.id } }),
        this.prisma.client.user.deleteMany({ where: { id: { in: userIds } } }),
      ])
      this.simulator.stop(cooperative.id)
      this.logger.log(`Removed sandbox ${cooperative.slug}`)
    }
    return expired.length
  }
}
