import type { LatLng } from '@cab/utils'

export interface RideMapProps {
  styleUrl: string
  center: LatLng
  pickup?: LatLng | null
  dropoff?: LatLng | null
  route?: readonly LatLng[]
  taxis?: readonly { position: LatLng; heading: number | null }[]
  driver?: { position: LatLng; heading: number } | null
  inset?: { top: number; bottom: number }
}

export type Framing =
  | { kind: 'center'; center: LatLng; zoom: number }
  | { kind: 'bounds'; southWest: LatLng; northEast: LatLng }

export function framing({ center, pickup, dropoff, route, driver }: RideMapProps): Framing {
  const points = [pickup, dropoff, driver?.position, ...(route ?? [])].filter(
    (point): point is LatLng => !!point,
  )
  if (points.length < 2) return { kind: 'center', center: points[0] ?? center, zoom: 14.5 }
  const lats = points.map((point) => point.lat)
  const lngs = points.map((point) => point.lng)
  return {
    kind: 'bounds',
    southWest: { lat: Math.min(...lats), lng: Math.min(...lngs) },
    northEast: { lat: Math.max(...lats), lng: Math.max(...lngs) },
  }
}

export function framingKey(frame: Framing) {
  const round = (value: number) => value.toFixed(3)
  return frame.kind === 'center'
    ? `c:${round(frame.center.lat)}:${round(frame.center.lng)}`
    : `b:${round(frame.southWest.lat)}:${round(frame.southWest.lng)}:${round(frame.northEast.lat)}:${round(frame.northEast.lng)}`
}

export interface FleetVehicle {
  id: string
  position: LatLng
  heading: number
  busy: boolean
}

export interface FleetFocus {
  id: string
  pickup: LatLng
  dropoff: LatLng
  route: readonly LatLng[]
}

export interface FleetMapProps {
  styleUrl: string
  center: LatLng
  area?: readonly LatLng[]
  vehicles: readonly FleetVehicle[]
  waiting?: readonly { id: string; position: LatLng }[]
  focus?: FleetFocus | null
  onSelectVehicle?: (id: string) => void
}

export function boundsOf(points: readonly LatLng[]) {
  if (points.length < 2) return null
  const lats = points.map((point) => point.lat)
  const lngs = points.map((point) => point.lng)
  return {
    southWest: { lat: Math.min(...lats), lng: Math.min(...lngs) },
    northEast: { lat: Math.max(...lats), lng: Math.max(...lngs) },
  }
}
