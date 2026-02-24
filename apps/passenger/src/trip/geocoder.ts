import type { Place } from '@cab/schemas'
import type { LatLng } from '@cab/utils'

const GEOCODER = 'https://data.geopf.fr/geocodage'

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

function toPlace({ geometry, properties }: Feature): Place {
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

export function searchPlaces(query: string, near: LatLng | null, signal?: AbortSignal) {
  return features(
    'search',
    {
      q: query,
      limit: '6',
      autocomplete: '1',
      ...(near ? { lat: String(near.lat), lon: String(near.lng) } : {}),
    },
    signal,
  )
}

export async function placeAt(point: LatLng): Promise<Place> {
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
