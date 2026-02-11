import { createHash, randomBytes } from 'node:crypto'
import { Inject, Injectable, Logger, type OnModuleInit } from '@nestjs/common'
import { Clock } from '../common/clock'
import { forbidden, notFound, tooMany } from '../common/errors'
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

  async cleanup() {
    const expired = await this.prisma.client.cooperative.findMany({
      where: { isDemo: true, demoExpiresAt: { lte: this.clock.now() } },
      select: { id: true, slug: true, settings: true },
    })
    for (const cooperative of expired) {
      const userIds = (cooperative.settings as SandboxSettings).sandboxUserIds ?? []
      await this.prisma.client.$transaction([
        this.prisma.client.$executeRawUnsafe(`set local cab.purge_demo = 'on'`),
        this.prisma.client.cooperative.delete({ where: { id: cooperative.id } }),
        this.prisma.client.user.deleteMany({ where: { id: { in: userIds } } }),
      ])
      this.simulator.stop(cooperative.id)
      this.logger.log(`Removed sandbox ${cooperative.slug}`)
    }
    return expired.length
  }
}
