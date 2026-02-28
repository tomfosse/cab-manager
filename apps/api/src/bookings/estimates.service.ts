import type { Estimate, EstimateRequest } from '@cab/schemas'
import { VEHICLE_CATEGORIES, CATEGORY_REQUIREMENTS } from '@cab/types'
import { isInsidePolygon, type LatLng } from '@cab/utils'
import { Inject, Injectable } from '@nestjs/common'
import { Clock } from '../common/clock'
import { invalid, notFound } from '../common/errors'
import { PrismaService } from '../database/prisma.service'
import { FleetService } from '../fleet/fleet.service'
import { fareRange, localMinutesOf } from '../pricing/fare'
import { TariffsService } from '../pricing/tariffs.service'
import { ROUTING, type RoutingProvider } from '../routing/routing.provider'

const ESTIMATE_TTL_MS = 15 * 60_000
const AVAILABILITY_RADIUS = 6_000
const ETA_CANDIDATES = 3

@Injectable()
export class EstimatesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly clock: Clock,
    private readonly tariffs: TariffsService,
    private readonly fleet: FleetService,
    @Inject(ROUTING) private readonly routing: RoutingProvider,
  ) {}

  async estimate(
    cooperativeId: string,
    userId: string | null,
    input: EstimateRequest,
  ): Promise<Estimate> {
    const cooperative = await this.prisma.client.cooperative.findUnique({
      where: { id: cooperativeId },
      include: { categories: { where: { enabled: true }, orderBy: { sortOrder: 'asc' } } },
    })
    if (!cooperative) throw notFound('Coopérative')

    const area = cooperative.serviceArea as unknown as LatLng[]
    for (const place of [input.pickup, ...input.stops, input.dropoff]) {
      if (!isInsidePolygon(place.position, area)) {
        throw invalid('outside_service_area', `${place.label} est en dehors de la zone desservie`)
      }
    }

    const now = this.clock.now()
    const at = input.scheduledAt ? new Date(input.scheduledAt) : now
    if (at.getTime() < now.getTime() - 60_000) {
      throw invalid('scheduled_in_past', 'L’heure de prise en charge est déjà passée')
    }
    const tariff = await this.tariffs.applicable(cooperativeId, at)
    const route = await this.routing.route([
      input.pickup.position,
      ...input.stops.map((stop) => stop.position),
      input.dropoff.position,
    ])
    const trip = {
      distanceMeters: route.distanceMeters,
      durationSeconds: route.durationSeconds,
      localMinutes: localMinutesOf(at, cooperative.timeZone),
      passengers: input.passengers,
    }
    const night = fareRange(tariff, trip).night

    const nearby = input.scheduledAt
      ? []
      : await this.fleet.availableAround(cooperativeId, input.pickup.position, AVAILABILITY_RADIUS)
    const enabled = new Map(cooperative.categories.map((category) => [category.code, category]))
    const offered = VEHICLE_CATEGORIES.filter((code) => enabled.has(code)).map((code) => {
      const fits = input.passengers <= CATEGORY_REQUIREMENTS[code].maxPassengers
      const serving = fits ? this.fleet.serving(nearby, code, input.passengers, []) : []
      return { code, fits, serving: serving.slice(0, ETA_CANDIDATES) }
    })
    const candidates = [
      ...new Map(
        offered.flatMap(({ serving }) => serving).map((driver) => [driver.driverId, driver]),
      ).values(),
    ]
    const durations = await this.routing.durationsTo(
      candidates.map((driver) => driver.position),
      input.pickup.position,
    )
    const etaOf = new Map(candidates.map((driver, index) => [driver.driverId, durations[index]!]))
    const categories = offered.map(({ code, fits, serving }) => {
      const requirement = CATEGORY_REQUIREMENTS[code]
      const etas = serving.map((driver) => etaOf.get(driver.driverId)!)
      const fare = fareRange(tariff, {
        ...trip,
        supplementCents: enabled.get(code)?.supplementCents ?? 0,
      })
      return {
        code,
        seats: requirement.maxPassengers,
        available: fits && (input.scheduledAt ? true : serving.length > 0),
        pickupEtaSeconds: etas.length > 0 ? Math.min(...etas) : null,
        fareMinCents: fare.minCents,
        fareMaxCents: fare.maxCents,
      }
    })

    const saved = await this.prisma.client.fareEstimate.create({
      data: {
        cooperativeId,
        userId,
        tariffRuleId: tariff.id,
        pickup: input.pickup,
        dropoff: input.dropoff,
        stops: input.stops,
        passengers: input.passengers,
        scheduledAt: input.scheduledAt ? at : null,
        distanceMeters: route.distanceMeters,
        durationSeconds: route.durationSeconds,
        route: route.geometry as unknown as object,
        categories,
        expiresAt: new Date(now.getTime() + ESTIMATE_TTL_MS),
      },
    })

    return {
      id: saved.id,
      distanceMeters: route.distanceMeters,
      durationSeconds: route.durationSeconds,
      route: route.geometry,
      tariffVersion: tariff.version,
      tariffLabel: `${tariff.label}${night ? ', tarif de nuit' : ''}`,
      expiresAt: saved.expiresAt.toISOString(),
      categories,
    }
  }
}
