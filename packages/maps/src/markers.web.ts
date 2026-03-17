import { palette } from '@cab/design-tokens'
import type { LatLng } from '@cab/utils'
import { taxiMapIcon } from '@cab/vehicle-assets'
import { Asset } from 'expo-asset'

const taxiUri = Asset.fromModule(taxiMapIcon).uri

export function pinElement(kind: 'pickup' | 'dropoff', color: string = palette.anthracite) {
  const element = document.createElement('div')
  Object.assign(element.style, {
    width: '18px',
    height: '18px',
    background: color,
    border: '5px solid #FFFFFF',
    borderRadius: kind === 'pickup' ? '50%' : '4px',
    boxShadow: '0 1px 4px rgba(0, 0, 0, 0.3)',
    boxSizing: 'border-box',
  })
  return element
}

export function taxiElement() {
  const element = document.createElement('img')
  element.src = taxiUri
  element.alt = ''
  Object.assign(element.style, { width: '18px', height: '32px' })
  return element
}

export function lineOf(route: readonly LatLng[]): GeoJSON.Feature<GeoJSON.LineString> {
  return {
    type: 'Feature',
    properties: {},
    geometry: { type: 'LineString', coordinates: route.map((point) => [point.lng, point.lat]) },
  }
}
