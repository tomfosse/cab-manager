import 'maplibre-gl/dist/maplibre-gl.css'
import { palette } from '@cab/design-tokens'
import type { LatLng } from '@cab/utils'
import maplibregl, { type GeoJSONSource } from 'maplibre-gl'
import { useEffect, useRef, useState } from 'react'
import { foldAttribution } from './attribution.web'
import { lineOf, pinElement, taxiElement } from './markers.web'
import { boundsOf, type FleetMapProps, type FleetVehicle } from './types'

const PADDING = 64

function vehicleElement(busy: boolean, onPress: () => void) {
  const element = document.createElement('button')
  element.type = 'button'
  Object.assign(element.style, {
    display: 'grid',
    placeItems: 'center',
    width: '34px',
    height: '34px',
    padding: '0',
    border: busy ? '2px solid #FFFFFF' : '0',
    borderRadius: '50%',
    background: busy ? palette.anthracite : 'transparent',
    boxShadow: busy ? '0 1px 4px rgba(0, 0, 0, 0.3)' : 'none',
    cursor: 'pointer',
  })
  const taxi = taxiElement()
  if (busy) Object.assign(taxi.style, { width: '13px', height: '23px' })
  element.append(taxi)
  element.addEventListener('click', (event) => {
    event.stopPropagation()
    onPress()
  })
  return element
}

function outlineOf(area: readonly LatLng[]): GeoJSON.Feature<GeoJSON.LineString> {
  return lineOf(area.length > 2 ? [...area, area[0]!] : [])
}

function frameTo(map: maplibregl.Map, points: readonly LatLng[], center: LatLng) {
  const bounds = boundsOf(points)
  if (!bounds) {
    map.easeTo({ center: [center.lng, center.lat], zoom: 13, duration: 600 })
    return
  }
  map.fitBounds(
    [
      [bounds.southWest.lng, bounds.southWest.lat],
      [bounds.northEast.lng, bounds.northEast.lat],
    ],
    { padding: PADDING, maxZoom: 15.5, duration: 600 },
  )
}

export function FleetMap(props: FleetMapProps) {
  const container = useRef<HTMLDivElement>(null)
  const [map, setMap] = useState<maplibregl.Map | null>(null)
  const vehicles = useRef(new Map<string, { marker: maplibregl.Marker; busy: boolean }>())
  const waiting = useRef(new Map<string, maplibregl.Marker>())
  const focusPins = useRef<maplibregl.Marker[]>([])
  const select = useRef(props.onSelectVehicle)

  useEffect(() => {
    select.current = props.onSelectVehicle
  }, [props.onSelectVehicle])

  useEffect(() => {
    if (!container.current) return
    const created = new maplibregl.Map({
      container: container.current,
      style: props.styleUrl,
      center: [props.center.lng, props.center.lat],
      zoom: 13,
      attributionControl: { compact: true },
    })
    created.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right')
    created.on('load', () => {
      created.addSource('area', { type: 'geojson', data: outlineOf(props.area ?? []) })
      created.addLayer({
        id: 'area',
        type: 'line',
        source: 'area',
        paint: { 'line-color': palette.slate, 'line-width': 1.5, 'line-dasharray': [3, 2] },
      })
      created.addSource('route', { type: 'geojson', data: lineOf([]) })
      created.addLayer({
        id: 'route',
        type: 'line',
        source: 'route',
        layout: { 'line-join': 'round', 'line-cap': 'round' },
        paint: { 'line-color': palette.anthracite, 'line-width': 4 },
      })
      frameTo(created, props.area ?? [], props.center)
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
    if (!map) return
    const known = vehicles.current
    const present = new Set(props.vehicles.map((vehicle) => vehicle.id))
    for (const [id, entry] of known) {
      if (!present.has(id)) {
        entry.marker.remove()
        known.delete(id)
      }
    }
    props.vehicles.forEach((vehicle: FleetVehicle) => {
      let entry = known.get(vehicle.id)
      if (entry && entry.busy !== vehicle.busy) {
        entry.marker.remove()
        entry = undefined
      }
      if (!entry) {
        const element = vehicleElement(vehicle.busy, () => select.current?.(vehicle.id))
        entry = {
          busy: vehicle.busy,
          marker: new maplibregl.Marker({ element, rotationAlignment: 'map' })
            .setLngLat([vehicle.position.lng, vehicle.position.lat])
            .addTo(map),
        }
        known.set(vehicle.id, entry)
      }
      entry.marker
        .setLngLat([vehicle.position.lng, vehicle.position.lat])
        .setRotation(vehicle.heading)
    })
  }, [map, props.vehicles])

  useEffect(() => {
    if (!map) return
    const known = waiting.current
    const present = new Set((props.waiting ?? []).map((spot) => spot.id))
    for (const [id, marker] of known) {
      if (!present.has(id)) {
        marker.remove()
        known.delete(id)
      }
    }
    for (const spot of props.waiting ?? []) {
      const marker =
        known.get(spot.id) ??
        new maplibregl.Marker({ element: pinElement('pickup', palette.taxiDeep) })
          .setLngLat([spot.position.lng, spot.position.lat])
          .addTo(map)
      marker.setLngLat([spot.position.lng, spot.position.lat])
      known.set(spot.id, marker)
    }
  }, [map, props.waiting])

  const focusId = props.focus?.id ?? null
  useEffect(() => {
    if (!map) return
    const focus = props.focus
    for (const pin of focusPins.current) pin.remove()
    focusPins.current = []
    if (!focus) {
      frameTo(map, props.area ?? [], props.center)
      return
    }
    focusPins.current = [
      new maplibregl.Marker({ element: pinElement('pickup') })
        .setLngLat([focus.pickup.lng, focus.pickup.lat])
        .addTo(map),
      new maplibregl.Marker({ element: pinElement('dropoff') })
        .setLngLat([focus.dropoff.lng, focus.dropoff.lat])
        .addTo(map),
    ]
    frameTo(map, [focus.pickup, focus.dropoff, ...focus.route], props.center)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [map, focusId])

  const route = props.focus?.route
  useEffect(() => {
    map?.getSource<GeoJSONSource>('route')?.setData(lineOf(route ?? []))
  }, [map, route])

  useEffect(
    () => () => {
      for (const entry of vehicles.current.values()) entry.marker.remove()
      for (const marker of waiting.current.values()) marker.remove()
      for (const pin of focusPins.current) pin.remove()
    },
    [],
  )

  return <div ref={container} style={{ position: 'absolute', inset: 0 }} />
}
