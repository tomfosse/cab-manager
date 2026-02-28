import { distanceMeters, lineLength, type LatLng } from '@cab/utils'
import { Logger } from '@nestjs/common'

export interface Route {
  distanceMeters: number
  durationSeconds: number
  geometry: LatLng[]
}

export interface RoutingProvider {
  route(points: LatLng[]): Promise<Route>
  durationsTo(origins: LatLng[], destination: LatLng): Promise<number[]>
}

export const ROUTING = Symbol('ROUTING')

const DETOUR_FACTOR = 1.3
const URBAN_SPEED_MPS = 6.4
const STOP_SECONDS = 60

function densify(from: LatLng, to: LatLng, everyMeters = 120): LatLng[] {
  const steps = Math.max(1, Math.ceil(distanceMeters(from, to) / everyMeters))
  return Array.from({ length: steps }, (_, index) => ({
    lat: from.lat + ((to.lat - from.lat) * index) / steps,
    lng: from.lng + ((to.lng - from.lng) * index) / steps,
  }))
}

export class StraightLineRouting implements RoutingProvider {
  async route(points: LatLng[]): Promise<Route> {
    const geometry = points.slice(1).flatMap((point, index) => densify(points[index]!, point))
    geometry.push(points[points.length - 1]!)
    const distance = Math.round(lineLength(points) * DETOUR_FACTOR)
    return {
      distanceMeters: distance,
      durationSeconds: Math.round(distance / URBAN_SPEED_MPS + STOP_SECONDS * (points.length - 1)),
      geometry,
    }
  }

  async durationsTo(origins: LatLng[], destination: LatLng) {
    return origins.map((origin) =>
      Math.round(
        (distanceMeters(origin, destination) * DETOUR_FACTOR) / URBAN_SPEED_MPS + STOP_SECONDS,
      ),
    )
  }
}

export class OsrmRouting implements RoutingProvider {
  private readonly logger = new Logger('OsrmRouting')
  private readonly fallback = new StraightLineRouting()

  constructor(private readonly baseUrl: string) {}

  private coordinates(points: LatLng[]) {
    return points.map((point) => `${point.lng.toFixed(6)},${point.lat.toFixed(6)}`).join(';')
  }

  async route(points: LatLng[]): Promise<Route> {
    try {
      const url = `${this.baseUrl}/route/v1/driving/${this.coordinates(points)}?overview=full&geometries=geojson`
      const response = await fetch(url, { signal: AbortSignal.timeout(4_000) })
      if (!response.ok) throw new Error(`OSRM answered ${response.status}`)
      const body = (await response.json()) as {
        routes: {
          distance: number
          duration: number
          geometry: { coordinates: [number, number][] }
        }[]
      }
      const best = body.routes[0]
      if (!best) throw new Error('OSRM found no route')
      return {
        distanceMeters: Math.round(best.distance),
        durationSeconds: Math.round(best.duration),
        geometry: best.geometry.coordinates.map(([lng, lat]) => ({ lat, lng })),
      }
    } catch (error) {
      this.logger.warn(`Falling back to straight lines: ${(error as Error).message}`)
      return this.fallback.route(points)
    }
  }

  async durationsTo(origins: LatLng[], destination: LatLng) {
    if (origins.length === 0) return []
    try {
      const all = [...origins, destination]
      const sources = origins.map((_, index) => index).join(';')
      const url = `${this.baseUrl}/table/v1/driving/${this.coordinates(all)}?sources=${sources}&destinations=${origins.length}`
      const response = await fetch(url, { signal: AbortSignal.timeout(4_000) })
      if (!response.ok) throw new Error(`OSRM answered ${response.status}`)
      const body = (await response.json()) as { durations: (number | null)[][] }
      return body.durations.map((row) => Math.round(row[0] ?? Number.POSITIVE_INFINITY))
    } catch (error) {
      this.logger.warn(`Falling back to straight lines: ${(error as Error).message}`)
      return this.fallback.durationsTo(origins, destination)
    }
  }
}

const GEOPLATEFORME_CONCURRENCY = 3
const GEOPLATEFORME_RETRIES = 2
const CACHED_ROUTES = 500

const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

class Throttled extends Error {}

export class GeoplateformeRouting implements RoutingProvider {
  private readonly logger = new Logger('GeoplateformeRouting')
  private readonly fallback = new StraightLineRouting()
  private readonly cache = new Map<string, Route>()
  private readonly queue: (() => void)[] = []
  private active = 0

  constructor(private readonly baseUrl: string) {}

  private async slot<T>(work: () => Promise<T>) {
    if (this.active >= GEOPLATEFORME_CONCURRENCY) {
      await new Promise<void>((resolve) => this.queue.push(resolve))
    }
    this.active++
    try {
      return await work()
    } finally {
      this.active--
      this.queue.shift()?.()
    }
  }

  private async fetchRoute(points: LatLng[]): Promise<Route> {
    const coordinate = (point: LatLng) => `${point.lng.toFixed(6)},${point.lat.toFixed(6)}`
    const query = new URLSearchParams({
      resource: 'bdtopo-osrm',
      profile: 'car',
      optimization: 'fastest',
      start: coordinate(points[0]!),
      end: coordinate(points[points.length - 1]!),
      geometryFormat: 'geojson',
      getSteps: 'false',
      getBbox: 'false',
      distanceUnit: 'meter',
      timeUnit: 'second',
    })
    const intermediates = points.slice(1, -1)
    if (intermediates.length > 0)
      query.set('intermediates', intermediates.map(coordinate).join('|'))
    const response = await fetch(`${this.baseUrl}?${query}`, { signal: AbortSignal.timeout(4_000) })
    if (response.status === 429) throw new Throttled('Géoplateforme is throttling requests')
    if (!response.ok) throw new Error(`Géoplateforme answered ${response.status}`)
    const body = (await response.json()) as {
      distance: number
      duration: number
      geometry: { coordinates: [number, number][] }
    }
    if (!body.geometry?.coordinates?.length) throw new Error('Géoplateforme found no route')
    return {
      distanceMeters: Math.round(body.distance),
      durationSeconds: Math.round(body.duration),
      geometry: body.geometry.coordinates.map(([lng, lat]) => ({ lat, lng })),
    }
  }

  private async fetchWithRetries(points: LatLng[]) {
    for (let attempt = 0; ; attempt++) {
      try {
        return await this.slot(() => this.fetchRoute(points))
      } catch (error) {
        if (!(error instanceof Throttled) || attempt >= GEOPLATEFORME_RETRIES) throw error
        await pause(400 * (attempt + 1))
      }
    }
  }

  private remember(key: string, route: Route) {
    this.cache.delete(key)
    this.cache.set(key, route)
    if (this.cache.size > CACHED_ROUTES) this.cache.delete(this.cache.keys().next().value!)
  }

  async route(points: LatLng[]): Promise<Route> {
    const key = points.map((point) => `${point.lat.toFixed(5)},${point.lng.toFixed(5)}`).join(';')
    const cached = this.cache.get(key)
    if (cached) {
      this.remember(key, cached)
      return cached
    }
    try {
      const route = await this.fetchWithRetries(points)
      this.remember(key, route)
      return route
    } catch (error) {
      this.logger.warn(`Falling back to straight lines: ${(error as Error).message}`)
      return this.fallback.route(points)
    }
  }

  async durationsTo(origins: LatLng[], destination: LatLng) {
    const routes = await Promise.all(origins.map((origin) => this.route([origin, destination])))
    return routes.map((route) => route.durationSeconds)
  }
}
