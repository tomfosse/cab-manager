export interface LatLng {
  lat: number
  lng: number
}

const EARTH_RADIUS_METERS = 6_371_008.8
const toRadians = (degrees: number) => (degrees * Math.PI) / 180
const toDegrees = (radians: number) => (radians * 180) / Math.PI

export function distanceMeters(from: LatLng, to: LatLng) {
  const dLat = toRadians(to.lat - from.lat)
  const dLng = toRadians(to.lng - from.lng)
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRadians(from.lat)) * Math.cos(toRadians(to.lat)) * Math.sin(dLng / 2) ** 2
  return 2 * EARTH_RADIUS_METERS * Math.asin(Math.min(1, Math.sqrt(a)))
}

export function bearingDegrees(from: LatLng, to: LatLng) {
  const fromLat = toRadians(from.lat)
  const toLat = toRadians(to.lat)
  const dLng = toRadians(to.lng - from.lng)
  const y = Math.sin(dLng) * Math.cos(toLat)
  const x =
    Math.cos(fromLat) * Math.sin(toLat) - Math.sin(fromLat) * Math.cos(toLat) * Math.cos(dLng)
  return (toDegrees(Math.atan2(y, x)) + 360) % 360
}

export function lineLength(line: readonly LatLng[]) {
  let total = 0
  for (let index = 1; index < line.length; index++) {
    total += distanceMeters(line[index - 1]!, line[index]!)
  }
  return total
}

export function pointAlong(line: readonly LatLng[], meters: number) {
  if (line.length === 0) throw new Error('Empty line')
  let remaining = Math.max(0, meters)
  for (let index = 1; index < line.length; index++) {
    const start = line[index - 1]!
    const end = line[index]!
    const segment = distanceMeters(start, end)
    if (remaining <= segment && segment > 0) {
      const ratio = remaining / segment
      return {
        position: {
          lat: start.lat + (end.lat - start.lat) * ratio,
          lng: start.lng + (end.lng - start.lng) * ratio,
        },
        heading: bearingDegrees(start, end),
        done: false,
      }
    }
    remaining -= segment
  }
  const last = line[line.length - 1]!
  const before = line[line.length - 2] ?? last
  return { position: last, heading: bearingDegrees(before, last), done: true }
}

export function metersAlong(line: readonly LatLng[], point: LatLng) {
  let closest = 0
  let closestDistance = Number.POSITIVE_INFINITY
  line.forEach((vertex, index) => {
    const distance = distanceMeters(vertex, point)
    if (distance < closestDistance) {
      closest = index
      closestDistance = distance
    }
  })
  return lineLength(line.slice(0, closest + 1))
}

export function blurPosition(point: LatLng, gridMeters = 250): LatLng {
  const latStep = gridMeters / 111_320
  const lat = Math.round(point.lat / latStep) * latStep
  const lngStep = gridMeters / (111_320 * Math.cos(toRadians(lat)))
  return { lat, lng: Math.round(point.lng / lngStep) * lngStep }
}

export function isInsidePolygon(point: LatLng, ring: readonly LatLng[]) {
  let inside = false
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const a = ring[i]!
    const b = ring[j]!
    const crosses =
      a.lat > point.lat !== b.lat > point.lat &&
      point.lng < ((b.lng - a.lng) * (point.lat - a.lat)) / (b.lat - a.lat) + a.lng
    if (crosses) inside = !inside
  }
  return inside
}
