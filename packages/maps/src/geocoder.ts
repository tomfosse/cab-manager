import { distanceMeters, isInsidePolygon, type LatLng } from '@cab/utils'

const GEOCODER = 'https://data.geopf.fr/geocodage'

export interface GeocodedPlace {
  label: string
  address: string
  position: LatLng
}

interface Feature {
  geometry: { coordinates: [number, number] }
  properties: {
    label: string
    name: string
    postcode?: string
    city?: string
    type: string
  }
}

function toPlace({ geometry, properties }: Feature): GeocodedPlace {
  const locality = [properties.postcode, properties.city].filter(Boolean).join(' ')
  const isTown = properties.type === 'municipality'
  return {
    label: isTown ? properties.label : properties.name,
    address: isTown || !locality ? properties.label : locality,
    position: { lat: geometry.coordinates[1], lng: geometry.coordinates[0] },
  }
}

async function features(path: string, params: Record<string, string>, signal?: AbortSignal) {
  const response = await fetch(`${GEOCODER}/${path}?${new URLSearchParams(params)}`, { signal })
  if (!response.ok) throw new Error(`Geocoder answered ${response.status}`)
  const body = (await response.json()) as { features: Feature[] }
  return body.features.map(toPlace)
}

const SHOWN_PLACES = 6

export async function searchPlaces(
  query: string,
  around: { near: LatLng; city: string; area: readonly LatLng[] },
  signal?: AbortSignal,
) {
  const { near, city, area } = around
  const search = (q: string) =>
    features(
      'search',
      { q, limit: '15', autocomplete: '1', lat: String(near.lat), lon: String(near.lng) },
      signal,
    )
  const mentionsCity = query.toLowerCase().includes(city.toLowerCase())
  const found = (
    await Promise.all([search(query), mentionsCity ? [] : search(`${query} ${city}`)])
  ).flat()
  const unique = new Map(found.map((place) => [`${place.label}|${place.address}`, place]))
  return [...unique.values()]
    .filter((place) => area.length < 3 || isInsidePolygon(place.position, area))
    .map((place) => ({ place, meters: distanceMeters(place.position, near) }))
    .sort((left, right) => left.meters - right.meters)
    .slice(0, SHOWN_PLACES)
    .map(({ place }) => place)
}

export async function placeAt(point: LatLng): Promise<GeocodedPlace> {
  const found = await features('reverse', {
    lat: String(point.lat),
    lon: String(point.lng),
    limit: '1',
  }).catch(() => [])
  return (
    found[0] ?? {
      label: 'Position sur la carte',
      address: `${point.lat.toFixed(5)}, ${point.lng.toFixed(5)}`,
      position: point,
    }
  )
}
