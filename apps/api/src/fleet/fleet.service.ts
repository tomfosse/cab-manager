import {
  CRITICAL_DOCUMENTS,
  type Equipment,
  servesCategory,
  type VehicleCategoryCode,
} from '@cab/types'
import type { LatLng } from '@cab/utils'
import { Injectable } from '@nestjs/common'
import { Prisma } from '@cab/database'
import { Clock } from '../common/clock'
import { PrismaService } from '../database/prisma.service'

const FRESH_POSITION_MS = 2 * 60_000

export interface NearbyDriver {
  driverId: string
  vehicleId: string
  position: LatLng
  heading: number | null
  meters: number
  seats: number
  equipment: Equipment[]
  comfort: boolean
  availableSince: Date | null
  lastRideEndedAt: Date | null
  ridesLastDay: number
  availableSecondsLastDay: number
}

interface NearbyRow {
  driverId: string
  vehicleId: string
  lat: number
  lng: number
  heading: number | null
  meters: number
  seats: number
  equipment: Equipment[]
  comfort: boolean
  availableSince: Date | null
  lastRideEndedAt: Date | null
  ridesLastDay: bigint
}

@Injectable()
export class FleetService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly clock: Clock,
  ) {}

  async availableAround(
    cooperativeId: string,
    point: LatLng,
    radiusMeters: number,
    limit = 25,
  ): Promise<NearbyDriver[]> {
    const now = this.clock.now()
    const freshSince = new Date(now.getTime() - FRESH_POSITION_MS)
    const dayAgo = new Date(now.getTime() - 24 * 3_600_000)
    const rows = await this.prisma.client.$queryRaw<NearbyRow[]>`
      select d.id as "driverId", v.id as "vehicleId", d."lastLat" as lat, d."lastLng" as lng,
             d."lastHeading" as heading, d."availableSince", d."lastRideEndedAt",
             st_distance(d.position, st_makepoint(${point.lng}, ${point.lat})::geography) as meters,
             v.seats, v.equipment::text[] as equipment, v.comfort,
             (select count(*) from "Ride" r where r."driverId" = d.id and r."acceptedAt" > ${dayAgo}) as "ridesLastDay"
      from "Driver" d
      join "Vehicle" v on v."driverId" = d.id and v.active
      where d."cooperativeId" = ${cooperativeId}
        and d."dossierStatus" = 'APPROVED'
        and d.availability = 'AVAILABLE'
        and d."lastSeenAt" > ${freshSince}
        and st_dwithin(d.position, st_makepoint(${point.lng}, ${point.lat})::geography, ${radiusMeters})
        and not exists (
          select 1 from "DispatchOffer" o where o."driverId" = d.id and o.status = 'PENDING'
        )
        and not exists (
          select 1 from "DriverDocument" doc
          where doc."driverId" = d.id
            and doc.type::text in (${Prisma.join([...CRITICAL_DOCUMENTS])})
            and doc."expiresAt" is not null and doc."expiresAt" <= ${now}
        )
      order by meters
      limit ${limit}`

    return rows.map((row) => ({
      driverId: row.driverId,
      vehicleId: row.vehicleId,
      position: { lat: row.lat, lng: row.lng },
      heading: row.heading,
      meters: Math.round(row.meters),
      seats: row.seats,
      equipment: row.equipment,
      comfort: row.comfort,
      availableSince: row.availableSince,
      lastRideEndedAt: row.lastRideEndedAt,
      ridesLastDay: Number(row.ridesLastDay),
      availableSecondsLastDay: row.availableSince
        ? Math.min(86_400, Math.max(0, (now.getTime() - row.availableSince.getTime()) / 1000))
        : 0,
    }))
  }

  serving(
    drivers: NearbyDriver[],
    category: VehicleCategoryCode,
    passengers: number,
    needs: Equipment[],
  ) {
    return drivers.filter(
      (driver) =>
        servesCategory(driver, category) &&
        driver.seats >= passengers &&
        needs.every((need) => driver.equipment.includes(need)),
    )
  }

  async publicPositions(cooperativeId: string, point: LatLng, radiusMeters = 3_000) {
    const drivers = await this.availableAround(cooperativeId, point, radiusMeters, 15)
    return drivers.map((driver) => ({
      position: {
        lat: Math.round(driver.position.lat * 1e5) / 1e5,
        lng: Math.round(driver.position.lng * 1e5) / 1e5,
      },
      heading: driver.heading === null ? null : Math.round(driver.heading),
    }))
  }
}
