import 'maplibre-gl/dist/maplibre-gl.css'
import { palette } from '@cab/design-tokens'
import type { LatLng } from '@cab/utils'
import maplibregl, { type GeoJSONSource } from 'maplibre-gl'
import { useEffect, useRef, useState } from 'react'
import { foldAttribution, liftAttribution } from './attribution.web'
import { lineOf, pinElement, taxiElement } from './markers.web'
import { framing, framingKey, type RideMapProps } from './types'

function useMarker(
  map: maplibregl.Map | null,
  create: () => HTMLElement,
  at: LatLng | null | undefined,
  rotation = 0,
) {
  const marker = useRef<maplibregl.Marker | null>(null)
  useEffect(() => {
    if (!map || !at) {
      marker.current?.remove()
      marker.current = null
      return
    }
    if (!marker.current) {
      marker.current = new maplibregl.Marker({ element: create(), rotationAlignment: 'map' })
        .setLngLat([at.lng, at.lat])
        .addTo(map)
    }
    marker.current.setLngLat([at.lng, at.lat]).setRotation(rotation)
  }, [map, create, at, rotation])
  useEffect(
    () => () => {
      marker.current?.remove()
    },
    [],
  )
}

const pickupPin = () => pinElement('pickup')
const dropoffPin = () => pinElement('dropoff')

export function RideMap(props: RideMapProps) {
  const container = useRef<HTMLDivElement>(null)
  const [map, setMap] = useState<maplibregl.Map | null>(null)
  const taxiMarkers = useRef<maplibregl.Marker[]>([])
  const frame = framing(props)
  const frameKey = framingKey(frame)
  const top = props.inset?.top ?? 0
  const bottom = props.inset?.bottom ?? 0

  useEffect(() => {
    if (!container.current) return
    const created = new maplibregl.Map({
      container: container.current,
      style: props.styleUrl,
      center: [props.center.lng, props.center.lat],
      zoom: 14,
      attributionControl: { compact: true },
    })
    created.on('load', () => {
      created.addSource('route', { type: 'geojson', data: lineOf([]) })
      created.addLayer({
        id: 'route',
        type: 'line',
        source: 'route',
        layout: { 'line-join': 'round', 'line-cap': 'round' },
        paint: { 'line-color': palette.anthracite, 'line-width': 4 },
      })
      foldAttribution(created)
      setMap(created)
    })
    return () => {
      setMap(null)
      created.remove()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    if (map) liftAttribution(map, bottom)
  }, [map, bottom])

  useEffect(() => {
    const source = map?.getSource<GeoJSONSource>('route')
    source?.setData(lineOf(props.route ?? []))
  }, [map, props.route])

  useEffect(() => {
    if (!map) return
    const height = map.getContainer().clientHeight
    const room = Math.max(height - top - bottom - 96, 0)
    const squeeze = room < 120 ? 120 - room : 0
    const padding = {
      top: Math.max(top + 48 - squeeze / 2, 16),
      bottom: Math.max(bottom + 48 - squeeze / 2, 16),
      left: 48,
      right: 48,
    }
    if (frame.kind === 'center') {
      map.easeTo({
        center: [frame.center.lng, frame.center.lat],
        zoom: frame.zoom,
        padding,
        duration: 600,
      })
    } else {
      map.fitBounds(
        [
          [frame.southWest.lng, frame.southWest.lat],
          [frame.northEast.lng, frame.northEast.lat],
        ],
        { padding, maxZoom: 16, duration: 600 },
      )
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [map, frameKey, top, bottom])

  useMarker(map, pickupPin, props.pickup)
  useMarker(map, dropoffPin, props.dropoff)
  useMarker(map, taxiElement, props.driver?.position, props.driver?.heading)

  useEffect(() => {
    if (!map) return
    const taxis = props.taxis ?? []
    while (taxiMarkers.current.length > taxis.length) taxiMarkers.current.pop()?.remove()
    taxis.forEach((taxi, index) => {
      const marker = (taxiMarkers.current[index] ??= new maplibregl.Marker({
        element: taxiElement(),
        rotationAlignment: 'map',
      })
        .setLngLat([taxi.position.lng, taxi.position.lat])
        .addTo(map))
      marker.setLngLat([taxi.position.lng, taxi.position.lat]).setRotation(taxi.heading ?? 0)
    })
  }, [map, props.taxis])

  return <div ref={container} style={{ position: 'absolute', inset: 0 }} />
}
