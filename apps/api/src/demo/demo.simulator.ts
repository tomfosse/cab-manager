import {
  distanceMeters,
  isInsidePolygon,
  pointAlong,
  roundToTenCents,
  type LatLng,
} from '@cab/utils'
import type { Prisma } from '@cab/database'
import type { Place } from '@cab/schemas'
import { Inject, Injectable, Logger, type OnModuleDestroy, type OnModuleInit } from '@nestjs/common'
import { Clock } from '../common/clock'
import { ENV } from '../config/config.module'
import type { Env } from '../config/env'
import { PrismaService } from '../database/prisma.service'
import { DispatchService } from '../dispatch/dispatch.service'
import { DriversService } from '../drivers/drivers.service'
import { JobsService } from '../jobs/jobs.service'
import { RidesService } from '../rides/rides.service'
import { ROUTING, type RoutingProvider } from '../routing/routing.provider'

const ACCEPT_AFTER_MS = 3_000
const BOARDING_MS = 8_000
const CITY_SPEED = 11
const WANDER_SPEED = 6
const CRUISE_MIN_METERS = 600
const CRUISE_MAX_METERS = 1_800
const ARRIVED_WITHIN_METERS = 40
const EARTH_METERS_PER_DEGREE = 111_320

const simulatedInclude = {
  offers: { where: { status: 'PENDING' as const }, take: 1 },
  rides: { where: { active: true }, include: { booking: true }, take: 1 },
} satisfies Prisma.DriverInclude

type SimulatedDriver = Prisma.DriverGetPayload<{ include: typeof simulatedInclude }>

interface Cruise {
  path: LatLng[]
  startedAt: number
}

export function moveFrom(point: LatLng, heading: number, meters: number): LatLng {
  const radians = (heading * Math.PI) / 180
  return {
    lat: point.lat + (Math.cos(radians) * meters) / EARTH_METERS_PER_DEGREE,
    lng:
      point.lng +
      (Math.sin(radians) * meters) /
        (EARTH_METERS_PER_DEGREE * Math.cos((point.lat * Math.PI) / 180)),
  }
}

@Injectable()
export class DemoSimulator implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger('DemoSimulator')
  private readonly running = new Set<string>()
  private readonly cruises = new Map<string, Map<string, Cruise>>()

  constructor(
    private readonly prisma: PrismaService,
    private readonly clock: Clock,
    private readonly jobs: JobsService,
    private readonly dispatch: DispatchService,
    private readonly drivers: DriversService,
    private readonly rides: RidesService,
    @Inject(ENV) private readonly env: Env,
    @Inject(ROUTING) private readonly routing: RoutingProvider,
  ) {}

  onModuleInit() {
    this.jobs.handle('demo.tick', async ({ cooperativeId }) => {
      if (!cooperativeId || !this.running.has(cooperativeId)) return
      await this.tick(cooperativeId)
      if (this.running.has(cooperativeId)) await this.schedule(cooperativeId)
    })
  }

  onModuleDestroy() {
    this.running.clear()
    this.cruises.clear()
  }

  async start(cooperativeId: string) {
    if (this.env.DEMO_TICK_MS === 0) return
    this.running.add(cooperativeId)
    await this.schedule(cooperativeId)
  }

  stop(cooperativeId: string) {
    this.running.delete(cooperativeId)
    this.cruises.delete(cooperativeId)
  }

  private async cruiseOf(cooperativeId: string, driverId: string, here: LatLng, area: LatLng[]) {
    let fleet = this.cruises.get(cooperativeId)
    if (!fleet) {
      fleet = new Map()
      this.cruises.set(cooperativeId, fleet)
    }
    const known = fleet.get(driverId)
    if (known) return known
    let destination = here
    for (let attempt = 0; attempt < 6; attempt++) {
      const meters = CRUISE_MIN_METERS + Math.random() * (CRUISE_MAX_METERS - CRUISE_MIN_METERS)
      const candidate = moveFrom(here, Math.random() * 360, meters)
      if (isInsidePolygon(candidate, area)) {
        destination = candidate
        break
      }
    }
    const route = await this.routing.route([here, destination])
    const cruise = { path: route.geometry, startedAt: this.clock.now().getTime() }
    fleet.set(driverId, cruise)
    return cruise
  }

  private schedule(cooperativeId: string) {
    return this.jobs.schedule(
      'demo.tick',
      { cooperativeId },
      this.env.DEMO_TICK_MS,
      `tick-${cooperativeId}-${this.clock.now().getTime()}`,
    )
  }

  async tick(cooperativeId: string) {
    const cooperative = await this.prisma.client.cooperative.findUnique({
      where: { id: cooperativeId },
    })
    if (
      !cooperative?.isDemo ||
      (cooperative.demoExpiresAt && cooperative.demoExpiresAt <= this.clock.now())
    ) {
      this.stop(cooperativeId)
      return
    }
    const area = cooperative.serviceArea as unknown as LatLng[]
    const drivers = await this.prisma.client.driver.findMany({
      where: { cooperativeId, isSimulated: true, dossierStatus: 'APPROVED' },
      include: simulatedInclude,
    })
    for (const driver of drivers) {
      try {
        await this.advance(cooperativeId, area, driver)
      } catch (error) {
        this.logger.warn(`Driver ${driver.id} stalled: ${(error as Error).message}`)
      }
    }
  }

  private async advance(cooperativeId: string, area: LatLng[], driver: SimulatedDriver) {
    const now = this.clock.now()
    const here = { lat: driver.lastLat ?? area[0]!.lat, lng: driver.lastLng ?? area[0]!.lng }
    const elapsed = driver.lastSeenAt
      ? Math.min(10, (now.getTime() - driver.lastSeenAt.getTime()) / 1000)
      : 2
    const offer = driver.offers[0]
    if (offer && now.getTime() - offer.createdAt.getTime() >= ACCEPT_AFTER_MS) {
      await this.dispatch.accept(offer.id, driver.userId)
      return
    }

    const ride = driver.rides[0]
    if (!ride) {
      if (driver.availability !== 'AVAILABLE') {
        this.cruises.get(cooperativeId)?.delete(driver.id)
        return
      }
      const cruise = await this.cruiseOf(cooperativeId, driver.id, here, area)
      const step = pointAlong(
        cruise.path,
        (WANDER_SPEED * (now.getTime() - cruise.startedAt)) / 1000,
      )
      if (step.done) this.cruises.get(cooperativeId)?.delete(driver.id)
      await this.report(cooperativeId, driver.userId, step.position, step.heading, WANDER_SPEED)
      return
    }
    this.cruises.get(cooperativeId)?.delete(driver.id)

    const booking = ride.booking
    const pickup = (booking.pickup as unknown as Place).position
    if (booking.status === 'DRIVER_EN_ROUTE') {
      const approach = ride.approachRoute as unknown as LatLng[] | null
      const step =
        approach && ride.enRouteAt
          ? pointAlong(approach, (CITY_SPEED * (now.getTime() - ride.enRouteAt.getTime())) / 1000)
          : pointAlong([here, pickup], CITY_SPEED * elapsed)
      await this.report(cooperativeId, driver.userId, step.position, step.heading, CITY_SPEED)
      if (step.done || distanceMeters(step.position, pickup) <= ARRIVED_WITHIN_METERS) {
        await this.rides.arrive(cooperativeId, driver.userId, booking.id)
      }
    } else if (booking.status === 'DRIVER_ARRIVED') {
      if (ride.arrivedAt && now.getTime() - ride.arrivedAt.getTime() >= BOARDING_MS) {
        await this.rides.start(cooperativeId, driver.userId, booking.id, ride.pin)
      }
    } else if (booking.status === 'IN_PROGRESS' && ride.startedAt) {
      const route = booking.route as unknown as LatLng[]
      const travelled = (CITY_SPEED * (now.getTime() - ride.startedAt.getTime())) / 1000
      const step = pointAlong(route, travelled)
      await this.report(cooperativeId, driver.userId, step.position, step.heading, CITY_SPEED)
      if (step.done) {
        const fare = roundToTenCents((booking.fareMinCents + booking.fareMaxCents) / 2)
        await this.rides.complete(cooperativeId, driver.userId, booking.id, fare, 'DEMO')
      }
    }
  }

  private report(
    cooperativeId: string,
    userId: string,
    point: LatLng,
    heading: number,
    speed: number,
  ) {
    return this.drivers.updateLocation(cooperativeId, userId, {
      lat: point.lat,
      lng: point.lng,
      heading: Math.round(heading),
      speed,
      accuracy: 6,
      recordedAt: this.clock.now().toISOString(),
    })
  }
}
